import {
    currentUser,
    currentProfile,
    normalizeId,
    saveProfile,
    updateDisplayName,
    logout
} from "../lib/auth.js";

const $ = id => document.getElementById(id);

let activeUser = null;

function extractLoginId(user) {
    const raw = typeof user?.email === "string" ? user.email.split("@")[0] : "";
    try {
        return normalizeId(raw);
    } catch {
        return "";
    }
}

function showProfile(profile) {
    $("view-id").textContent = profile.login_id || "-";
    $("view-birth").textContent = profile.birth_date || "-";
    $("edit-name").value = profile.display_name || "";
    $("profile-view").hidden = false;
    $("complete-view").hidden = true;
}

function showCompleteForm(user) {
    const derivedId = extractLoginId(user);
    $("complete-id").value = derivedId;
    $("complete-id").readOnly = !!derivedId;
    $("profile-view").hidden = true;
    $("complete-view").hidden = false;
}

async function initProfile() {
    activeUser = await currentUser();
    if (!activeUser) {
        location.replace("login.html");
        return;
    }

    const profile = await currentProfile();
    if (profile) {
        showProfile(profile);
        $("status").textContent = "내 프로필을 불러왔습니다. 이름만 수정할 수 있습니다.";
    } else {
        showCompleteForm(activeUser);
        $("status").textContent = "프로필 정보가 누락되어 있습니다. 기존 계정으로 프로필을 완료하세요.";
    }
}

$("name-form").addEventListener("submit", async event => {
    event.preventDefault();
    if (!activeUser) return;
    const btn = $("save-name-btn");
    btn.disabled = true;
    $("status").textContent = "이름을 저장하는 중...";
    try {
        const saved = await updateDisplayName(activeUser, $("edit-name").value);
        $("edit-name").value = saved;
        $("status").textContent = "이름이 저장되었습니다.";
    } catch (err) {
        $("status").textContent = err?.message || "이름 저장에 실패했습니다.";
    } finally {
        btn.disabled = false;
    }
});

$("complete-form").addEventListener("submit", async event => {
    event.preventDefault();
    if (!activeUser) return;
    const btn = $("complete-btn");
    btn.disabled = true;
    $("status").textContent = "프로필을 완료하는 중...";
    try {
        const loginId = normalizeId($("complete-id").value);
        const name = $("complete-name").value.trim();
        const birth = $("complete-birth").value;
        if (!name || name.length > 20 || !birth) {
            throw new Error("이름(1~20자)과 가상 생년월일을 입력하세요.");
        }
        await saveProfile(activeUser, loginId, name, birth);
        const profile = await currentProfile();
        if (profile) {
            showProfile(profile);
            $("status").textContent = "프로필이 완료되었습니다.";
        } else {
            $("status").textContent = "프로필을 저장했지만 다시 불러오지 못했습니다. 새로고침해 주세요.";
        }
    } catch (err) {
        $("status").textContent = err?.message || "프로필 저장에 실패했습니다.";
    } finally {
        btn.disabled = false;
    }
});

$("logout-btn").addEventListener("click", async () => {
    const btn = $("logout-btn");
    btn.disabled = true;
    $("status").textContent = "로그아웃 중...";
    try {
        await logout();
        location.replace("login.html");
    } catch (err) {
        $("status").textContent = err?.message || "로그아웃 실패. 다시 시도하세요.";
        btn.disabled = false;
    }
});

initProfile();
