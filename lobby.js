import { supabase } from "./lib/supabase.js";

const $ = id => document.getElementById(id);
let channel = null;
let nickname = "";
let connected = false;
let sending = false;
let leaving = false;
let lastSent = 0;

function status(text) { $("status").textContent = text; }
function controls() {
    const busy = !!channel || leaving;
    $("join").disabled = busy;
    $("nickname").disabled = busy;
    $("room").disabled = busy;
    $("leave").disabled = !channel || leaving;
    $("message").disabled = !connected;
    $("send").disabled = !connected || sending;
    $("ready").disabled = !connected || sending;
}
function line(text) {
    const li = document.createElement("li");
    li.textContent = text;
    $("messages").append(li);
    while ($("messages").children.length > 100)
        $("messages").firstElementChild.remove();
    $("messages").scrollTop = $("messages").scrollHeight;
}
function safeName(value) {
    if (typeof value !== "string") return "익명";
    const trimmed = value.trim().slice(0, 20);
    return trimmed || "익명";
}

$("join-form").addEventListener("submit", event => {
    event.preventDefault();
    if (channel || leaving) return;
    const room = $("room").value.trim();
    const name = $("nickname").value.trim();
    if (!name || name.length > 20 ||
        !/^[a-zA-Z0-9_-]{1,30}$/.test(room)) {
        status("별명 1~20자, 방 이름은 영문·숫자·_·- 1~30자");
        return;
    }
    nickname = name;
    const c = supabase.channel("arcade:" + room, {
        config: {
            broadcast: { self: true, ack: true },
            presence: { key: crypto.randomUUID() }
        }
    });
    channel = c;
    controls();
    status("연결 중...");
    c.on("presence", { event: "sync" }, () => {
        if (channel !== c) return;
        $("members").replaceChildren();
        for (const m of Object.values(c.presenceState()).flat()) {
            const li = document.createElement("li");
            li.textContent = safeName(m.nickname);
            $("members").append(li);
        }
    }).on("broadcast", { event: "chat" }, ({ payload }) => {
        if (channel !== c || typeof payload?.text !== "string") return;
        const text = payload.text.trim().slice(0, 200);
        if (!text) return;
        line(safeName(payload.nickname) + ": " + text);
    }).on("broadcast", { event: "ready" }, ({ payload }) => {
        if (channel === c)
            line("🎮 " + safeName(payload?.nickname) + " 준비 완료");
    }).subscribe(async state => {
        if (channel !== c) return;
        if (state !== "SUBSCRIBED") {
            connected = false;
            status("연결 상태: " + state + " (필요하면 퇴장 후 재입장)");
            controls();
            return;
        }
        status("접속자 등록 중...");
        try {
            const result = await c.track({ nickname: name });
            if (channel !== c) return;
            connected = result === "ok";
            status(connected ? room + " 방 연결 완료" : "등록 실패: " + result);
        } catch {
            if (channel !== c) return;
            connected = false;
            status("접속자 등록 실패");
        }
        controls();
    });
});

async function send(event, text = "") {
    if (!connected || !channel || sending) return;
    if (Date.now() - lastSent < 1000) {
        status("1초 후 다시 전송하세요.");
        return;
    }
    const c = channel;
    sending = true;
    controls();
    try {
        const result = await c.send({
            type: "broadcast",
            event,
            payload: { nickname, text }
        });
        if (channel !== c) return;
        if (result === "ok") {
            lastSent = Date.now();
            if (event === "chat" && $("message").value.trim() === text)
                $("message").value = "";
            status("전송 요청 확인 (상대 수신은 별도 확인)");
        } else {
            status("전송 결과: " + result + " — 상대 화면 확인");
        }
    } catch {
        if (channel === c) status("전송 오류 — 네트워크 확인");
    } finally {
        if (channel === c) { sending = false; controls(); }
    }
}

$("chat-form").addEventListener("submit", event => {
    event.preventDefault();
    const text = $("message").value.trim();
    if (!text) {
        status("메시지를 입력하세요.");
        return;
    }
    if (text.length <= 200) send("chat", text);
});
$("ready").addEventListener("click", () => send("ready"));

$("leave").addEventListener("click", async () => {
    if (!channel || leaving) return;
    const c = channel;
    channel = null;
    leaving = true;
    connected = false;
    sending = false;
    lastSent = 0;
    $("members").replaceChildren();
    $("messages").replaceChildren();
    $("message").value = "";
    controls();
    try {
        const result = await supabase.removeChannel(c);
        status(result === "ok" ? "퇴장 완료" :
            "채널 종료 확인 필요: " + result + " — 새로고침 권장");
    } catch {
        status("채널 종료 오류 — 새로고침 권장");
    } finally {
        leaving = false;
        controls();
    }
});

function cleanupOnExit() {
    if (!channel) return;
    const c = channel;
    channel = null;
    connected = false;
    supabase.removeChannel(c);
}

window.addEventListener("pagehide", cleanupOnExit);
window.addEventListener("beforeunload", cleanupOnExit);
controls();