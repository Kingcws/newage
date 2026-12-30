import { supabase } from "./supabase.js";
import { currentUser, currentProfile, logout } from "./auth.js";

const navEl = document.getElementById("member-nav");
const noticeEl = document.getElementById("member-notice");
const protectedLinks = [...document.querySelectorAll("[data-auth-required='true']")];

let signedIn = false;

function createLink(className, href, label) {
    const a = document.createElement("a");
    a.className = className;
    a.href = href;
    a.textContent = label;
    return a;
}

function hideNotice() {
    if (!noticeEl) return;
    noticeEl.hidden = true;
    noticeEl.replaceChildren();
}

function showLoginNotice(menuLabel) {
    if (!noticeEl) return;
    const text = document.createTextNode(
        `"${menuLabel}" 메뉴는 회원 전용입니다. 먼저 로그인해 주세요.`
    );
    const link = createLink("", "auth/login.html", "로그인으로 이동 →");
    noticeEl.replaceChildren(text, link);
    noticeEl.hidden = false;
}

function renderLoggedOut() {
    signedIn = false;
    if (!navEl) return;
    navEl.replaceChildren(
        createLink("auth-link", "auth/signup.html", "📝 회원가입"),
        createLink("login-link", "auth/login.html", "🔑 로그인")
    );
}

function renderLoggedIn(displayName) {
    signedIn = true;
    hideNotice();
    if (!navEl) return;
    const safeName = typeof displayName === "string" && displayName.trim()
        ? displayName.trim().slice(0, 20)
        : "마이페이지";

    const profileLink = createLink("auth-link", "auth/profile.html", "👤 " + safeName);

    const logoutBtn = document.createElement("button");
    logoutBtn.type = "button";
    logoutBtn.className = "logout-btn";
    logoutBtn.textContent = "로그아웃";
    logoutBtn.addEventListener("click", async () => {
        logoutBtn.disabled = true;
        logoutBtn.textContent = "로그아웃 중...";
        try {
            await logout();
            renderLoggedOut();
        } catch {
            logoutBtn.disabled = false;
            logoutBtn.textContent = "로그아웃";
        }
    });

    navEl.replaceChildren(profileLink, logoutBtn);
}

async function syncMemberNav() {
    if (!navEl) return;
    const user = await currentUser();
    if (!user) {
        renderLoggedOut();
        return;
    }
    const profile = await currentProfile();
    renderLoggedIn(profile?.display_name || "");
}

protectedLinks.forEach((link) => {
    link.addEventListener("click", (event) => {
        if (signedIn) return;
        event.preventDefault();
        const label = link.textContent.trim();
        showLoginNotice(label);
    });
});

if (navEl) {
    syncMemberNav();
    supabase.auth.onAuthStateChange(() => {
        setTimeout(syncMemberNav, 0);
    });
}
