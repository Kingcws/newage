import { supabase } from "../../lib/supabase.js";
import { reserve, directory } from "../../lib/rooms.js";
import { requireMember } from "../../lib/auth.js";

export function createDuelRoom({ onJoinReady, onPeerState, onAttack, onStatus, isLocked }) {
    let seat = null;
    let channel = null;
    let me = null;
    let peerId = "";
    let busy = false;

    const listing = directory("tetris", (code) => enter(false, code), () => busy || !!seat || isLocked());

    async function leave(message = "퇴장 완료") {
        const c = channel;
        const s = seat;
        channel = null;
        seat = null;
        peerId = "";
        me = null;
        try {
            if (c) await supabase.removeChannel(c);
        } finally {
            await s?.leave();
            onStatus(message, { inRoom: false, code: "-" });
            listing.refresh();
        }
    }

    async function enter(create, codeInput, titleInput, nameInput) {
        if (busy || seat) return;
        const auth = await requireMember();
        if (!auth.ok) {
            onStatus(auth.message, { inRoom: false, code: "-" });
            return;
        }
        const nickname = (nameInput || "").trim() || auth.profile.name;
        const code = (codeInput || "").trim().toLowerCase();
        const title = (titleInput || "").trim();

        if (create ? (!title || title.length > 30) : !/^[a-f0-9]{8}$/.test(code)) {
            onStatus(create ? "방 이름(1~30자)을 입력하세요." : "8자리 방 코드를 입력하세요.", { inRoom: false, code: "-" });
            return;
        }

        busy = true;
        try {
            seat = await reserve("tetris", { create, code, title, capacity: 2 });
            seat.keepAlive(() => leave("방 종료 또는 연결 만료"));
            me = { id: crypto.randomUUID(), name: nickname, role: create ? 1 : 2 };

            const c = supabase.channel("tetris:" + seat.code, {
                config: {
                    private: true,
                    presence: { key: me.id },
                    broadcast: { self: false, ack: false },
                },
            });
            channel = c;
            onStatus("실시간 연결 중...", { inRoom: true, code: seat.code });

            c.on("presence", { event: "sync" }, () => {
                if (channel !== c) return;
                const members = Object.values(c.presenceState()).flat();
                const other = members.find((m) => m?.id && m.id !== me.id);
                if (other && !peerId) {
                    peerId = other.id;
                    onJoinReady({ me, peer: other });
                } else if (!other && peerId) {
                    onStatus("상대가 퇴장했습니다.", { inRoom: true, code: seat.code });
                }
            }).on("broadcast", { event: "state" }, ({ payload }) => {
                if (channel === c && payload?.sender && payload.sender !== me.id) {
                    onPeerState(payload);
                }
            }).on("broadcast", { event: "attack" }, ({ payload }) => {
                if (channel === c && payload?.sender && payload.sender !== me.id && Number.isInteger(payload.lines)) {
                    onAttack(payload.lines);
                }
            }).subscribe(async (state) => {
                if (channel !== c) return;
                if (state !== "SUBSCRIBED") {
                    await leave("연결 실패: " + state);
                    return;
                }
                if ((await c.track(me)) !== "ok") {
                    await leave("접속자 등록 실패");
                    return;
                }
                onStatus("상대방을 기다립니다...", { inRoom: true, code: seat.code });
            });
        } catch (err) {
            await leave(err?.message || "입장 실패");
        } finally {
            busy = false;
        }
    }

    function broadcastState(snap) {
        if (!channel || !me) return;
        channel.send({
            type: "broadcast",
            event: "state",
            payload: { sender: me.id, ...snap },
        }).catch(() => {});
    }

    function broadcastAttack(lines) {
        if (!channel || !me || lines <= 0) return;
        channel.send({
            type: "broadcast",
            event: "attack",
            payload: { sender: me.id, lines },
        }).catch(() => {});
    }

    window.addEventListener("pagehide", () => {
        if (seat) seat.leave();
    });

    return { enter, leave, broadcastState, broadcastAttack };
}
