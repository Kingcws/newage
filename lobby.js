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
    if (isJoining) return;

    const room = $("#room").value.trim();
    if (!/^[a-zA-Z0-9_-]{1,30}$/.test(room)) {
        setStatus("방 이름은 영문·숫자·밑줄(_)·하이픈(-) 1~30자로 입력하세요.");
        return;
    }

    isJoining = true;
    $("#join").disabled = true;
    $("#ready").disabled = true;
    setStatus(`"${room}" 방에 연결하는 중...`);

    try {
        await leave(true);
        isJoining = true;
        $("#join").disabled = true;
        setStatus(`"${room}" 방에 연결하는 중...`);

        const c = supabase.channel("arcade:" + room);
        channel = c;

        c.subscribe((status) => {
            if (channel !== c) return;

            if (status === "SUBSCRIBED") {
                isJoining = false;
                $("#join").disabled = false;
                $("#ready").disabled = false;
                setStatus(`"${room}" 방에 입장했습니다. (연결 성공)`);
                return;
            }

            if (status === "CHANNEL_ERROR") {
                channel = null;
                isJoining = false;
                $("#join").disabled = false;
                $("#ready").disabled = true;
                setStatus("방 연결 중 오류가 발생했습니다. 잠시 후 다시 입장해 주세요.");
                cleanupChannel(c);
                return;
            }

            if (status === "TIMED_OUT") {
                channel = null;
                isJoining = false;
                $("#join").disabled = false;
                $("#ready").disabled = true;
                setStatus("서버 응답 시간이 초과되었습니다. 네트워크를 확인하고 다시 시도하세요.");
                cleanupChannel(c);
                return;
            }

            if (status === "CLOSED") {
                isJoining = false;
                $("#join").disabled = false;
                $("#ready").disabled = true;
                setStatus("방 연결이 종료되었습니다.");
                return;
            }

            setStatus(`연결 상태 확인 중... (${status})`);
        });
    } catch {
        channel = null;
        isJoining = false;
        $("#join").disabled = false;
        $("#ready").disabled = true;
        setStatus("연결 중 문제가 발생했습니다. 다시 시도해 주세요.");
    }
});

window.addEventListener("beforeunload", () => {
    if (channel) {
        supabase.removeChannel(channel);
        channel = null;
    }
});