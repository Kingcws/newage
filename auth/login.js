import { login, logout, currentUser } from "../lib/auth.js";

const $ = id => document.getElementById(id);
const loginForm = $("login");
const signedInBox = $("signed-in-box");
const logoutBtn = $("logout-btn");

async function syncLoginView() {
    const user = await currentUser();
    const isSignedIn = !!user;
    loginForm.hidden = isSignedIn;
    signedInBox.hidden = !isSignedIn;
    if (isSignedIn) {
        $("status").textContent = "이미 로그인된 상태입니다.";
    }
}

loginForm.onsubmit = async e => {
    e.preventDefault();
    const button = e.target.querySelector("button");
    button.disabled = true;
    $("status").textContent = "로그인 중...";
    try {
        await login($("id").value, $("password").value);
        $("password").value = "";
        location.replace("../index.html");
    } catch {
        $("password").value = "";
        $("status").textContent = "ID 또는 비밀번호를 확인하세요.";
        button.disabled = false;
    }
};

logoutBtn.addEventListener("click", async () => {
    logoutBtn.disabled = true;
    $("status").textContent = "로그아웃 중...";
    try {
        await logout();
        loginForm.hidden = false;
        signedInBox.hidden = true;
        $("status").textContent = "로그아웃되었습니다. 다시 로그인할 수 있습니다.";
    } catch (err) {
        $("status").textContent = err?.message || "로그아웃 실패. 다시 시도하세요.";
    } finally {
        logoutBtn.disabled = false;
    }
});

syncLoginView();