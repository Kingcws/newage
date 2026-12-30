import { supabase } from "../lib/supabase.js";
import { normalizeId, signUp, saveProfile } from "../lib/auth.js";

const $ = (id) => document.getElementById(id);

function setStatus(message, type = "") {
    const el = $("status");
    el.textContent = message;
    el.classList.remove("error", "success");
    if (type) {
        el.classList.add(type);
    }
}

$("toggle-pw").addEventListener("click", () => {
    const pw = $("password");
    const isHidden = pw.type === "password";
    pw.type = isHidden ? "text" : "password";
    $("toggle-pw").textContent = isHidden ? "숨기기" : "보기";
});

$("signup").addEventListener("submit", async (e) => {
    e.preventDefault();
    const button = $("submit-btn");
    if (button.disabled) {
        return;
    }
    button.disabled = true;
    setStatus("가입 처리 중...");

    let created = false;
    try {
        const { data: { session }, error } = await supabase.auth.getSession();
        if (error) {
            setStatus("인증 상태를 확인할 수 없습니다.", "error");
            return;
        }
        if (session) {
            setStatus("이미 로그인되어 있습니다. 기존 계정에서 먼저 로그아웃하세요.", "error");
            return;
        }

        const id = normalizeId($("id").value);
        const name = $("name").value.trim();
        const birth = $("birth").value.trim();
        const password = $("password").value;

        if (!name || name.length > 30) {
            throw new Error("이름을 1~30자로 입력하세요.");
        }
        if (!birth || birth.length > 30) {
            throw new Error("생년월일을 1~30자로 입력하세요.");
        }
        if (password.length < 12) {
            throw new Error("비밀번호는 12자 이상 입력하세요.");
        }

        const user = await signUp(id, password);
        created = true;
        $("password").value = "";
        $("signup").hidden = true;
        $("receipt").hidden = false;

        await saveProfile(user, id, name, birth);
        setStatus("회원가입 및 자동 로그인 완료! 오락실 홈이나 마이페이지로 이동하세요.", "success");
    } catch (err) {
        if (created) {
            setStatus(
                "계정은 생성되었으나 프로필 저장에 실패했습니다. 마이페이지(프로필 확인/완료)에서 다시 저장하세요.",
                "error"
            );
            return;
        }
        const msg = err?.message || "";
        if (/already registered|already exists|duplicate/i.test(msg)) {
            setStatus("이미 사용 중인 ID입니다. 다른 ID를 입력하세요.", "error");
        } else if (msg) {
            setStatus("가입 실패: " + msg, "error");
        } else {
            setStatus("가입 실패: ID·비밀번호·네트워크·인증 설정을 확인하세요.", "error");
        }
    } finally {
        $("password").value = "";
        if (!created) {
            button.disabled = false;
        }
    }
});
