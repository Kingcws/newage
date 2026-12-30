import { supabase } from "./supabase.js";
import { currentUser, getProfile, logout } from "./auth.js";

function initMemberNav() {
    const signupLink = document.querySelector("#nav-signup");
    const loginLink = document.querySelector("#nav-login");
    const profileLink = document.querySelector("#nav-profile");
    const logoutBtn = document.querySelector("#nav-logout");
    const noticeEl = document.querySelector("#member-nav-notice");
    const protectedLinks = document.querySelectorAll('[data-protected="true"]');

    if (!signupLink || !loginLink || !profileLink || !logoutBtn) {
        return;
    }

    let currentSessionUser = null;

    function showNotice(message) {
        if (!noticeEl) return;
        if (!message) {
            noticeEl.hidden = true;
            noticeEl.textContent = "";
            return;
        }
        noticeEl.hidden = false;
        noticeEl.textContent = message;
    }

    function applyAuthState(user, profile = null) {
        currentSessionUser = user || null;
        const isLoggedIn = Boolean(currentSessionUser);
        signupLink.hidden = isLoggedIn;
        loginLink.hidden = isLoggedIn;
        profileLink.hidden = !isLoggedIn;
        logoutBtn.hidden = !isLoggedIn;

        if (isLoggedIn) {
            const label = profile?.name || profile?.login_id || "마이페이지";
            profileLink.textContent = profile ? `${label}님 · 마이페이지` : "마이페이지";
            showNotice("");
        } else {
            profileLink.textContent = "마이페이지";
        }
    }

    async function syncNav(userOverride = undefined) {
        const user = userOverride === undefined ? await currentUser() : userOverride;
        if (!user) {
            applyAuthState(null, null);
            return;
        }
        const profile = await getProfile(user.id);
        applyAuthState(user, profile);
    }

    protectedLinks.forEach((link) => {
        link.addEventListener("click", (event) => {
            if (!currentSessionUser) {
                event.preventDefault();
                showNotice("로그인이 필요한 메뉴입니다. 상단 '로그인' 버튼을 눌러 로그인하세요.");
                loginLink.focus();
            }
        });
    });

    logoutBtn.addEventListener("click", async () => {
        if (logoutBtn.disabled) {
            return;
        }
        logoutBtn.disabled = true;
        try {
            await logout();
            applyAuthState(null, null);
        } catch (error) {
            showNotice(error?.message || "로그아웃 실패. 다시 시도하세요.");
        } finally {
            logoutBtn.disabled = false;
        }
    });

    supabase.auth.onAuthStateChange((_event, session) => {
        syncNav(session?.user ?? null);
    });

    window.addEventListener("pageshow", () => {
        syncNav();
    });

    syncNav();
}

if (typeof document !== "undefined") {
    initMemberNav();
}
