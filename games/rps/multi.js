import { supabase } from "../../lib/supabase.js";

const $ = id => document.getElementById(id);
const buttons = [...document.querySelectorAll("[data-choice]")];
const labels = { rock: "바위", paper: "보", scissors: "가위" };
const beats = { rock: "scissors", scissors: "paper", paper: "rock" };
const statusText = {
    CHANNEL_ERROR: "방 연결 오류가 발생했습니다",
    TIMED_OUT: "서버 응답 시간이 초과되었습니다",
    CLOSED: "방 연결이 종료되었습니다"
};
const MAX = 5;
let channel, room, me, hostId;
let active = false, registered = false, allowed = -1;
let queue = Promise.resolve();
const secrets = [];

function setAllowed(i = -1) {
    allowed = i;
    buttons.forEach(b => b.disabled = i < 0);
}
function say(s) { $("status").textContent = s; }
function stop(s) {
    active = false;
    setAllowed();
    say(s + " — 퇴장 후 새 방에서 시작하세요.");
}
function enqueue(fn) {
    queue = queue.then(async () => {
        if (active) await fn();
    }).catch(() => stop("연결 또는 데이터 오류"));
}
function validChoice(v) {
    return Object.hasOwn(labels, v);
}
async function hash(id, i, choice, nonce) {
    const text = [room, id, i, choice, nonce].join("|");
    const bytes = new TextEncoder().encode(text);
    const digest = await crypto.subtle.digest("SHA-256", bytes);
    return Array.from(new Uint8Array(digest),
        v => v.toString(16).padStart(2, "0")).join("");
}
async function publish() {
    if (!active) throw Error("disconnected");
    const result = await channel.track(me);
    if (result !== "ok") throw Error("track failed");
}
async function verified(player, i) {
    const move = player.moves?.[i];
    if (!move || !validChoice(move.choice) ||
        typeof move.nonce !== "string") return false;
    return move.commit === await hash(
        player.id, i, move.choice, move.nonce);
}
function name(p) {
    return typeof p?.name === "string" ? p.name.slice(0, 20) : "-";
}

async function reconcile() {
    if (!registered || !active) return;
    setAllowed();
    const all = Object.values(channel.presenceState()).flat()
        .filter(p => p && typeof p.id === "string" &&
            (p.role === 1 || p.role === 2));
    // 방장(1P)이 한 명의 2P를 지정한다.
    if (me.role === 1 && !me.opponent) {
        const candidate = all.filter(p => p.role === 2)
            .sort((a, b) => a.id.localeCompare(b.id))[0];
        if (candidate) {
            me.opponent = candidate.id;
            await publish();
        }
    }
    const host = me.role === 1 ? me :
        all.find(p => p.role === 1 && p.opponent === me.id);
    if (!host) {
        if (hostId) {
            stop("1P(방장) 연결이 끊겼습니다");
            return;
        }
        say(all.some(p => p.role === 1 && p.opponent)
            ? "이미 다른 2P가 입장했습니다."
            : "1P의 입장 승인을 기다립니다.");
        return;
    }
    if (hostId && hostId !== host.id) {
        stop("방장이 변경되었습니다."); return;
    }
    hostId = host.id;
    const guest = me.role === 2 ? me :
        all.find(p => p.role === 2 && p.id === host.opponent);
    $("p1").textContent = "1P · " + name(host);
    $("p2").textContent = "2P · " + name(guest);
    if (!guest) {
        say(host.opponent ? "2P 연결 끊김" : "2P를 기다립니다.");
        return;
    }
    const other = me.role === 1 ? guest : host;
    if (!other || !Array.isArray(other.moves)) return;

    // 양쪽의 공개 선택을 검증하여 점수와 기록을 다시 계산한다.
    let s1 = 0, s2 = 0, i = 0;
    const history = [];
    for (; i < MAX; i++) {
        const a = host.moves?.[i], b = guest.moves?.[i];
        if (!a?.choice || !b?.choice) break;
        if (!(await verified(host, i)) || !(await verified(guest, i))) {
            stop("선택 검증 실패"); return;
        }
        const w = a.choice === b.choice ? 0 :
            beats[a.choice] === b.choice ? 1 : 2;
        if (w === 1) s1++;
        if (w === 2) s2++;
        history.push((i + 1) + "라운드: " +
            labels[a.choice] + " / " + labels[b.choice] +
            " → " + (w ? w + "P 승리" : "무승부"));
    }
    $("s1").textContent = s1;
    $("s2").textContent = s2;
    $("history").replaceChildren(...history.map(t => {
        const li = document.createElement("li");
        li.textContent = t; return li;
    }));
    $("round").textContent = "라운드 " + Math.min(i + 1, MAX) + " / " + MAX;
    if (i === MAX) {
        say("5라운드 완료");
        $("result").textContent = s1 === s2 ? "최종 무승부" :
            (s1 > s2 ? "1P" : "2P") + " 최종 승리!";
        return;
    }
    $("result").textContent = history.at(-1) || "첫 라운드 시작";
    const mine = me.moves[i], theirs = other.moves[i];

    // 두 사람 모두 해시를 등록해야 실제 선택을 공개한다.
    if (mine?.commit && theirs?.commit && !mine.choice) {
        if (!secrets[i]) { stop("내 선택 정보가 없습니다."); return; }
        me.moves[i] = { ...mine, ...secrets[i] };
        await publish();
        // 다음 sync에서 결과를 다시 계산한다.
        say("두 선택 공개 중...");
        return;
    }
    if (mine?.commit) {
        say("내 선택 완료 — 상대방을 기다립니다.");
    } else {
        say(theirs?.commit ? "상대 선택 완료 — 내 선택을 고르세요."
            : "가위, 바위, 보 중 하나를 고르세요.");
        setAllowed(i);
    }
}

function start(role) {
    if (channel) return;
    if (!window.isSecureContext || !crypto.subtle) {
        say("localhost 또는 HTTPS에서 실행하세요."); return;
    }
    const nickname = $("name").value.trim();
    if (!nickname || nickname.length > 20) {
        say("별명을 1~20자로 입력하세요."); return;
    }
    room = role === 1 ? crypto.randomUUID().replaceAll("-", "")
        .slice(0, 8) : $("room").value.trim().toLowerCase();
    if (!/^[a-f0-9]{8}$/.test(room)) {
        say("1P의 방 코드 8자리를 입력하세요."); return;
    }
    me = { id: crypto.randomUUID(), role, name: nickname, moves: [] };
    $("code").textContent = "방 코드: " + room;
    $("room").value = room;
    $("copy-code").disabled = false;
    for (const id of ["create", "join", "name", "room"])
        $(id).disabled = true;
    $("leave").disabled = false;
    active = true;
    say("연결 중...");
    channel = supabase.channel("rps:" + room, {
        config: { presence: { key: me.id } }
    });
    channel.on("presence", { event: "sync" }, () => {
        enqueue(reconcile);
    }).subscribe(status => {
        if (!active) return;
        if (status === "SUBSCRIBED" && !registered) {
            enqueue(async () => {
                if (registered) return;
                await publish();
                registered = true;
                await reconcile();
            });
        } else if (status !== "SUBSCRIBED") {
            stop(statusText[status] || ("연결 상태: " + status));
        }
    });
}

buttons.forEach(button => button.addEventListener("click", () => {
    const i = allowed, choice = button.dataset.choice;
    if (i < 0 || !active || !validChoice(choice)) return;
    setAllowed();
    enqueue(async () => {
        if (me.moves[i]) return;
        const nonce = crypto.randomUUID();
        secrets[i] = { choice, nonce };
        me.moves[i] = { commit: await hash(me.id, i, choice, nonce) };
        await publish();
        await reconcile();
    });
}));
$("create").onclick = () => start(1);
$("join").onclick = () => start(2);
$("copy-code").onclick = async () => {
    if (!room) return;
    try {
        await navigator.clipboard.writeText(room);
        say("방 코드(" + room + ")를 복사했습니다.");
    } catch {
        say("방 코드: " + room + " (직접 복사해 주세요)");
    }
};
$("leave").onclick = async () => {
    active = false;
    setAllowed();
    $("leave").disabled = true;
    $("copy-code").disabled = true;
    try { if (channel) await supabase.removeChannel(channel); }
    finally { location.reload(); }
};

function cleanupOnExit() {
    if (!channel) return;
    const c = channel;
    channel = null;
    active = false;
    supabase.removeChannel(c);
}

window.addEventListener("pagehide", cleanupOnExit);
window.addEventListener("beforeunload", cleanupOnExit);