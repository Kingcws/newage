import { memberTop5 } from "./lib/member-scores.js";
import { supabase } from "./lib/supabase.js";

const CATEGORY_LABELS = {
    all: "모든 게임",
    arcade: "아케이드",
    puzzle: "퍼즐",
    card: "카드",
};

const GAMES = ["rps", "tetris", "blackjack"];

function initArcadePortal() {
    const searchInput = document.querySelector("#search-input");
    const categoryBtns = document.querySelectorAll(".category-btn");
    const gameCards = document.querySelectorAll(".game-card");
    const sectionTitle = document.querySelector("#section-title");
    const emptyMessage = document.querySelector("#empty-message");
    const rankingSections = document.querySelectorAll(".card-ranking");

    let currentCategory = "all";
    let currentQuery = "";

    function applyFilter() {
        const keyword = currentQuery.trim().toLowerCase();
        let visibleCount = 0;

        gameCards.forEach((card) => {
            const category = card.dataset.category || "";
            const titleText = (card.dataset.title || "").toLowerCase();
            const matchesCategory = currentCategory === "all" || category === currentCategory;
            const matchesQuery = !keyword || titleText.includes(keyword);
            const isVisible = matchesCategory && matchesQuery;

            card.hidden = !isVisible;
            if (isVisible) {
                visibleCount += 1;
            }
        });

        sectionTitle.textContent = CATEGORY_LABELS[currentCategory] || "모든 게임";
        emptyMessage.hidden = visibleCount > 0;
    }

    async function loadGameRanking(section, showLoading = false) {
        const game = section.dataset.game;
        const statusEl = section.querySelector(".mini-status");
        const listEl = section.querySelector(".mini-ranking-list");
        if (!game || !statusEl || !listEl) {
            return;
        }

        if (showLoading) {
            statusEl.hidden = false;
            statusEl.dataset.state = "loading";
            statusEl.textContent = "불러오는 중...";
            listEl.hidden = true;
        }

        try {
            const rows = await memberTop5(game);
            listEl.replaceChildren();
            if (!rows || rows.length === 0) {
                listEl.hidden = true;
                statusEl.hidden = false;
                statusEl.dataset.state = "empty";
                statusEl.textContent = "아직 기록이 없습니다.";
                return;
            }

            for (const row of rows) {
                const li = document.createElement("li");
                const nameSpan = document.createElement("span");
                nameSpan.className = "mini-name";
                nameSpan.textContent = row.display_name ?? row.name ?? row.nickname ?? "익명";

                const scoreSpan = document.createElement("span");
                scoreSpan.className = "mini-score";
                scoreSpan.textContent = `${row.score}점`;

                li.append(nameSpan, scoreSpan);
                listEl.append(li);
            }

            statusEl.hidden = true;
            listEl.hidden = false;
        } catch (error) {
            listEl.hidden = true;
            statusEl.hidden = false;
            statusEl.dataset.state = "error";
            statusEl.textContent = "랭킹 조회 실패";
        }
    }

    function refreshAllRankings(showLoading = false) {
        rankingSections.forEach((section) => {
            loadGameRanking(section, showLoading);
        });
    }

    function subscribeRealtimeScores() {
        supabase
            .channel("arcade-live-scores")
            .on(
                "postgres_changes",
                { event: "*", schema: "public", table: "edu_member_scores" },
                (payload) => {
                    const changedGame = payload.new?.game || payload.old?.game;
                    if (changedGame && GAMES.includes(changedGame)) {
                        const target = document.querySelector(`.card-ranking[data-game="${changedGame}"]`);
                        if (target) {
                            loadGameRanking(target, false);
                            return;
                        }
                    }
                    refreshAllRankings(false);
                }
            )
            .subscribe();
    }

    categoryBtns.forEach((btn) => {
        btn.addEventListener("click", () => {
            currentCategory = btn.dataset.category || "all";
            categoryBtns.forEach((item) => {
                item.classList.toggle("active", item === btn);
            });
            applyFilter();
        });
    });

    searchInput.addEventListener("input", () => {
        currentQuery = searchInput.value;
        applyFilter();
    });

    document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible") {
            refreshAllRankings(false);
        }
    });

    setInterval(() => {
        if (document.visibilityState === "visible") {
            refreshAllRankings(false);
        }
    }, 15000);

    applyFilter();
    refreshAllRankings(true);
    subscribeRealtimeScores();
}

if (typeof document !== "undefined") {
    initArcadePortal();
}
