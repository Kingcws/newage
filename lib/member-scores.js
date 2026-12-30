import { supabase } from "./supabase.js";
export async function saveMemberScore(game, score) {
    const { error } = await supabase.rpc("edu_save_member_score", {
        p_game: game, p_score: score
    });
    if (error) throw Error("로그인 및 점수 저장 상태를 확인하세요.");
}
export async function memberTop5(game) {
    const { data, error } = await supabase.rpc("edu_member_top5", {
        p_game: game
    });
    if (error) throw error;
    return data;
}
export async function myScores() {
    const { data, error } = await supabase.from("edu_member_scores")
        .select("game,score,created_at")
        .order("created_at", { ascending: false }).limit(50);
    if (error) throw error;
    return data;
}