import { memberTop5 } from "./lib/member-scores.js";

const game = document.querySelector("#game");
const list = document.querySelector("#list");
const status = document.querySelector("#status");
const refreshBtn = document.querySelector("#refresh");

let request = 0;

function setStatus(state, message) {
    if (!message) {
        status.hidden = true;
        status.textContent = "";
        delete status.dataset.state;
        return;
    }
    status.hidden = false;
    status.dataset.state = state;
    status.textContent = message;
}

async function load() {
    const id = ++request;
    list.replaceChildren();
    list.hidden = true;
    list.setAttribute("aria-busy", "true");
    refreshBtn.disabled = true;
    setStatus("loading", "불러오는 중...");

    try {
        const rows = await memberTop5(game.value);
        if (id !== request) {
            return;
        }
        if (!rows || rows.length === 0) {
            setStatus("empty", "아직 등록된 기록이 없습니다.");
            return;
        }
        for (const row of rows) {
            const li = document.createElement("li");
            const nameSpan = document.createElement("span");
            nameSpan.className = "rank-name";
            nameSpan.textContent = row.display_name ?? row.name ?? row.nickname ?? "익명";

            const scoreSpan = document.createElement("span");
            scoreSpan.className = "rank-score";
            scoreSpan.textContent = `${row.score}점`;

            li.append(nameSpan, scoreSpan);
            list.append(li);
        }
        list.hidden = false;
        setStatus("", "");
    } catch (e) {
        if (id === request) {
            setStatus("error", "조회 실패: " + e.message);
        }
    } finally {
        if (id === request) {
            list.removeAttribute("aria-busy");
            refreshBtn.disabled = false;
        }
    }
}

game.addEventListener("change", load);
refreshBtn.addEventListener("click", load);
load();
