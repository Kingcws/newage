
import { supabase } from "./supabase.js";

export function normalizeId(id) {
    const v = id.trim().toLowerCase();
    if (!/^[a-z0-9_]{3,20}$/.test(v))
        throw new Error("ID는 영문·숫자·밑줄 3~20자");
    return v;
}
export const accountEmail = id =>
    normalizeId(id) + "@arcade.example.com";

export async function signUp(id, password) {
    if (typeof password !== "string" || password.length < 12)
        throw new Error("비밀번호는 12자 이상 입력하세요.");
    const { data, error } = await supabase.auth.signUp({
        email: accountEmail(id), password
    });
    if (error) throw new Error(error.message);
    if (!data.session || !data.user)
        throw new Error("실습 프로젝트 인증 설정 확인");
    return data.user;
}
export async function saveProfile(user, id, name, birth) {
    const { error } = await supabase
        .from("edu_member_profiles").insert({
            user_id: user.id,
            login_id: normalizeId(id),
            name: name.trim(),
            birth: String(birth).trim()
        });
    if (error) throw new Error(error.message);
}
export async function login(id, password) {
    const { data, error } =
        await supabase.auth.signInWithPassword({
            email: accountEmail(id), password
        });
    if (error || !data.session)
        throw Error("ID 또는 비밀번호를 확인하세요.");
    return data.user;
}
export async function logout() {
    const { error } = await supabase.auth.signOut({ scope: "local" });
    if (error) throw Error("로그아웃 실패. 다시 시도하세요.");
}
export async function currentUser() {
    const { data, error } = await supabase.auth.getUser();
    return error ? null : data.user;
}
export async function getProfile(userId) {
    if (!userId) return null;
    const { data, error } = await supabase
        .from("edu_member_profiles")
        .select("user_id, login_id, name, birth")
        .eq("user_id", userId)
        .maybeSingle();
    return error ? null : data;
}
export async function requireMember() {
    const user = await currentUser();
    if (!user) {
        return { ok: false, reason: "login", message: "회원 로그인 후 입장할 수 있습니다.", user: null, profile: null };
    }
    const profile = await getProfile(user.id);
    if (!profile) {
        return { ok: false, reason: "profile", message: "마이페이지에서 프로필을 먼저 완료하세요.", user, profile: null };
    }
    return { ok: true, reason: "", message: "", user, profile };
}