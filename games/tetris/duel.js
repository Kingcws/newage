import { requireMember } from "../../lib/auth.js";
import { createEngine, drawSnapshot } from "./block-engine.js";
import { createDuelRoom } from "./room.js";

const $ = (id) => document.getElementById(id);
const myCtx = $("my-board").getContext("2d");
const peerCtx = $("peer-board").getContext("2d");
const touchBtns = [...document.querySelectorAll("[data-action]")];

let engine = null;
let playing = false;
let dropTimer = null;

function setPlayingControls(enabled) {
    touchBtns.forEach((b) => {
        b.disabled = !enabled;
    });
}

function stopMatch(message) {
    playing = false;
    clearInterval(dropTimer);
    dropTimer = null;
    setPlayingControls(false);
    $("status").textContent = message;
}

const duel = createDuelRoom({
    isLocked: () => playing,
    onStatus(message, { inRoom, code }) {
        $("status").textContent = message;
        $("code").textContent = "방 코드: " + code;
        $("leave").disabled = !inRoom;
        $("create").disabled = inRoom;
        $("join").disabled = inRoom;
        if (!inRoom) {
            stopMatch(message);
        }
    },
    onJoinReady({ me, peer }) {
        $("my-label").textContent = "나 · " + (me.name || "1P");
        $("peer-label").textContent = "상대 · " + (peer.name || "2P");
        engine = createEngine();
        playing = true;
        setPlayingControls(true);
        $("status").textContent = "대전 시작!";
        drawSnapshot(myCtx, engine.snapshot());

        clearInterval(dropTimer);
        dropTimer = setInterval(() => {
            if (!playing || !engine) return;
            const res = engine.action("down");
            if (res.attack > 0) duel.broadcastAttack(res.attack);
            const snap = engine.snapshot();
            drawSnapshot(myCtx, snap);
            $("my-score").textContent = `${snap.score}점`;
            duel.broadcastState(snap);
            if (snap.over) {
                stopMatch("패배! (내 보드 KO)");
            }
        }, 550);
    },
    onPeerState(snap) {
        drawSnapshot(peerCtx, snap);
        $("peer-score").textContent = `${snap.score ?? 0}점`;
        if (snap.over && playing) {
            stopMatch("승리! (상대 보드 KO)");
        }
    },
    onAttack(lines) {
        if (!playing || !engine) return;
        engine.addGarbage(lines);
        const snap = engine.snapshot();
        drawSnapshot(myCtx, snap);
        duel.broadcastState(snap);
    },
});

function handleAction(action) {
    if (!playing || !engine) return;
    const res = engine.action(action);
    if (res.attack > 0) duel.broadcastAttack(res.attack);
    const snap = engine.snapshot();
    drawSnapshot(myCtx, snap);
    $("my-score").textContent = `${snap.score}점`;
    duel.broadcastState(snap);
    if (snap.over) {
        stopMatch("패배! (내 보드 KO)");
    }
}

document.addEventListener("keydown", (e) => {
    if (!playing) return;
    const map = {
        ArrowLeft: "left",
        ArrowRight: "right",
        ArrowDown: "down",
        ArrowUp: "rotate",
        Space: "hardDrop",
    };
    if (map[e.code]) {
        e.preventDefault();
        handleAction(map[e.code]);
    }
});

touchBtns.forEach((b) => {
    b.addEventListener("click", () => handleAction(b.dataset.action));
});

$("create").addEventListener("click", () => {
    duel.enter(true, "", $("room-title").value, $("name").value);
});
$("join").addEventListener("click", () => {
    duel.enter(false, $("room").value, "", $("name").value);
});
$("leave").addEventListener("click", () => duel.leave("퇴장 완료"));

(async () => {
    const auth = await requireMember();
    if (!auth.ok) {
        $("status").textContent = auth.message;
    } else if (!$("name").value.trim()) {
        $("name").value = auth.profile.name;
    }
})();
