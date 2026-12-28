import { supabase } from "./lib/supabase.js";

let channel = null;
let isJoining = false;
const $ = (s) => document.querySelector(s);

function setStatus(text) {
    $("#status").textContent = text;
}

async function cleanupChannel(target) {
    if (!target) return;
    try {
        await supabase.removeChannel(target);
    } catch {
        // 채널 정리 실패는 무시하고 상태를 복구한다.
    }
}

async function leave(silent = false) {
    const old = channel;
    channel = null;
    if (!silent) {
        isJoining = false;
        $("#join").disabled = false;
    }
    $("#ready").disabled = true;
    $("#members").replaceChildren();

    await cleanupChannel(old);

    if (!silent) {
        setStatus("방에서 퇴장했습니다.");
    }
}

$("#leave").addEventListener("click", () => {
    leave(false);
});

$("#join").addEventListener("click", async () => {
    $("#join").disabled = true;
    try {
        await leave();
        const room = $("#room").value.trim(), nickname = $("#nickname").value.trim();
        if (!/^[a-zA-Z0-9_-]{1,30}$/.test(room) || !nickname || nickname.length > 20) { $("#status").textContent = "입력 확인"; return; }
        const c = supabase.channel("arcade:" + room, { config: { presence: { key: crypto.randomUUID() } } }); channel = c;
        c.on("presence", { event: "sync" }, () => {
            if (channel !== c) return;
            $("#members").replaceChildren();
            for (const member of Object.values(c.presenceState()).flat()) {
                const li = document.createElement("li"); li.textContent = String(member.nickname || "익명").slice(0, 20); $("#members").append(li);
            }
        }).on("broadcast", { event: "ready" }, ({ payload }) => {
            if (channel === c) $("#message").textContent = String(payload.nickname || "익명").slice(0, 20) + " 준비 완료";
        }).subscribe(async status => {
            if (channel !== c) return;
            $("#status").textContent = status;
            if (status === "SUBSCRIBED") { await c.track({ nickname }); if (channel === c) $("#ready").disabled = false; }
            else $("#ready").disabled = true;
        });
    } finally { $("#join").disabled = false; }
});
$("#ready").addEventListener("click", async () => {
    if (channel) await channel.send({ type: "broadcast", event: "ready", payload: { nickname: $("#nickname").value.trim().slice(0, 20) } });
});

window.addEventListener("beforeunload", () => {
    if (channel) {
        supabase.removeChannel(channel);
        channel = null;
    }
});