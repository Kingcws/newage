import { supabase } from "./supabase.js";
import { requireMember } from "./auth.js";

const VALID_GAMES = new Set(["rps", "tetris", "blackjack"]);

export async function saveMemberScore(game, score, nicknameOverride = "") {
    if (!VALID_GAMES.has(game) || !Number.isInteger(score) || score < 0 || score > 1000000) {
        throw new Error("유효하지 않은 게임 또는 점수입니다.");
    }

    const auth = await requireMember();
    if (!auth.ok) {
        throw new Error(auth.message);
    }

    const displayName = (nicknameOverride || "").trim() || auth.profile.name;
    if (!displayName || displayName.length > 20) {
        throw new Error("별명은 1~20자로 입력하세요.");
    }

    // user_id는 서버(default auth.uid())가 결정하므로 클라이언트에서 보내지 않는다.
    const { error } = await supabase.from("edu_member_scores").insert({
        display_name: displayName,
        game,
        score,
    });
    if (error) {
        throw new Error(error.message);
    }
}

export async function myMemberScores(limit = 20) {
    const auth = await requireMember();
    if (!auth.ok) {
        return [];
    }
    const { data, error } = await supabase
        .from("edu_member_scores")
        .select("game, score, created_at")
        .eq("user_id", auth.user.id)
        .order("created_at", { ascending: false })
        .limit(limit);
    if (error) {
        throw new Error(error.message);
    }
    return data ?? [];
}

export async function topMemberScores(game) {
    if (!VALID_GAMES.has(game)) {
        return [];
    }
    const { data, error } = await supabase.rpc("edu_public_ranking", { p_game: game });
    if (error) {
        throw new Error(error.message);
    }
    return (data ?? []).map((row) => ({
        nickname: row.display_name,
        score: row.score,
    }));
}
