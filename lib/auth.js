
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