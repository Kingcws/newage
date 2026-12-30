import { login, currentUser } from "../lib/auth.js";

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

async function checkSession() {
    const user = await currentUser();
    if (user) {
        $("login").hidden = true;
        $("already-logged-in").hidden = false;
        setStatus("이미 로그인되어 있습니다.", "success");
    }
}

$("login").addEventListener("submit", async (e) => {
    e.preventDefault();
    const button = $("submit-btn");
    if (button.disabled) {
        return;
    }
    button.disabled = true;
    setStatus("로그인 중...");

    try {
        await login($("id").value, $("password").value);
        $("password").value = "";
        location.replace("../index.html");
    } catch {
        $("password").value = "";
        setStatus("ID 또는 비밀번호를 확인하세요.", "error");
        button.disabled = false;
    }
});

checkSession();
