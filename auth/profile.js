import { supabase } from "../lib/supabase.js";
import { currentUser, saveProfile, logout } from "../lib/auth.js";

const $ = (id) => document.getElementById(id);

function setStatus(message, type = "") {
    const el = $("status");
    el.textContent = message;
    el.classList.remove("error", "success");
    if (type) {
        el.classList.add(type);
    }
}

async function init() {
    const user = await currentUser();
    if (!user) {
        location.replace("login.html");
        return;
    }

    const { data: profile, error } = await supabase
        .from("edu_member_profiles")
        .select("login_id, name, birth")
        .eq("user_id", user.id)
        .maybeSingle();

    if (error) {
        setStatus("프로필 조회 실패. 잠시 후 다시 시도하세요.", "error");
        return;
    }

    const loginId = profile?.login_id ?? user.email?.split("@")[0] ?? "";
    $("id").value = loginId;
    $("name").value = profile?.name ?? "";
    $("birth").value = profile?.birth ?? "";
    $("birth").readOnly = Boolean(profile);
    $("profile").hidden = false;

    if (profile) {
        setStatus("내 프로필", "success");
    } else {
        setStatus("누락된 가입 정보를 입력해 완료하세요.");
    }

    $("profile").addEventListener("submit", async (e) => {
        e.preventDefault();
        const button = $("save-btn");
        if (button.disabled) {
            return;
        }
        button.disabled = true;
        setStatus("저장 중...");

        try {
            const name = $("name").value.trim();
            const birth = $("birth").value.trim();
            if (!name || name.length > 30) {
                throw new Error("이름을 1~30자로 입력하세요.");
            }

            if (!profile) {
                if (!birth || birth.length > 30) {
                    throw new Error("생년월일을 1~30자로 입력하세요.");
                }
                await saveProfile(user, loginId, name, birth);
                location.reload();
                return;
            }

            const { error: updateError } = await supabase
                .from("edu_member_profiles")
                .update({ name })
                .eq("user_id", user.id);

            if (updateError) {
                throw updateError;
            }
            setStatus("이름이 저장되었습니다.", "success");
        } catch (err) {
            setStatus(err?.message || "저장 실패. 다시 확인하세요.", "error");
        } finally {
            button.disabled = false;
        }
    });

    $("logout-btn").addEventListener("click", async () => {
        const btn = $("logout-btn");
        if (btn.disabled) {
            return;
        }
        btn.disabled = true;
        try {
            await logout();
            location.replace("../index.html");
        } catch (err) {
            setStatus(err?.message || "로그아웃 실패. 다시 시도하세요.", "error");
            btn.disabled = false;
        }
    });
}

init();
