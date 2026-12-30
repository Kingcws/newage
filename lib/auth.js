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
            id: user.id, login_id: normalizeId(id),
            display_name: name.trim(), birth_date: birth
        });
    if (error) throw new Error(error.message);
}
export async function login(id, password) {
    if (typeof password !== "string" || !password)
        throw new Error("ID 또는 비밀번호를 확인하세요.");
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
export async function currentProfile() {
    const user = await currentUser();
    if (!user) return null;
    const { data, error } = await supabase
        .from("edu_member_profiles")
        .select("id, login_id, display_name, birth_date")
        .eq("id", user.id)
        .maybeSingle();
    return error ? null : data;
}
export async function updateDisplayName(user, name) {
    const clean = typeof name === "string" ? name.trim() : "";
    if (!clean || clean.length > 20)
        throw new Error("이름은 1~20자로 입력하세요.");
    const { error } = await supabase
        .from("edu_member_profiles")
        .update({ display_name: clean })
        .eq("id", user.id);
    if (error) throw new Error("이름 저장에 실패했습니다.");
    return clean;
}