import { saveMemberScore } from "../../lib/member-scores.js";
import { requireMember } from "../../lib/auth.js";

const CHOICES = ["가위", "바위", "보"];
const VALID_CHOICES = new Set(CHOICES);
const MAX_ROUNDS = 5;

const WIN_RULES = {
    가위: "보",
    바위: "가위",
    보: "바위",
};

const RESULT_CLASS_MAP = {
    승리: "win",
    패배: "lose",
    무승부: "draw",
};

const CHOICE_ICON_MAP = {
    가위: "✌️",
    바위: "✊",
    보: "✋",
};

/**
 * 선택 값이 유효한 가위·바위·보 중 하나인지 확인한다.
 * @param {unknown} choice
 * @returns {boolean}
 */
function isValidChoice(choice) {
    return typeof choice === "string" && VALID_CHOICES.has(choice);
}

/**
 * 컴퓨터의 선택을 무작위로 반환한다.
 * @returns {"가위" | "바위" | "보"}
 */
function getComputerChoice() {
    const index = Math.floor(Math.random() * CHOICES.length);
    return CHOICES[index];
}

/**
 * 사용자와 컴퓨터의 선택을 비교해 라운드 승패를 판정한다.
 * 잘못된 입력이 들어오면 null을 반환해 판정을 무시한다.
 * @param {string} playerChoice
 * @param {string} computerChoice
 * @returns {"승리" | "패배" | "무승부" | null}
 */
function judgeRound(playerChoice, computerChoice) {
    if (!isValidChoice(playerChoice) || !isValidChoice(computerChoice)) {
        return null;
    }
    if (playerChoice === computerChoice) {
        return "무승부";
    }
    return WIN_RULES[playerChoice] === computerChoice ? "승리" : "패배";
}

/**
 * 5라운드 종료 후 승수와 패수를 비교해 최종 결과를 판정한다.
 * @param {number} wins
 * @param {number} losses
 * @returns {"승리" | "패배" | "무승부" | null}
 */
function judgeFinal(wins, losses) {
    if (!Number.isInteger(wins) || !Number.isInteger(losses) || wins < 0 || losses < 0) {
        return null;
    }
    if (wins > losses) {
        return "승리";
    }
    if (wins < losses) {
        return "패배";
    }
    return "무승부";
}

const gameState = {
    state: "ready",
    round: 1,
    wins: 0,
    losses: 0,
    draws: 0,
    playerChoice: null,
    computerChoice: null,
    result: "",
    finalResult: "",
};

function resetRoundValues() {
    gameState.playerChoice = null;
    gameState.computerChoice = null;
    gameState.result = "";
}

function resetAllValues() {
    gameState.round = 1;
    gameState.wins = 0;
    gameState.losses = 0;
    gameState.draws = 0;
    gameState.finalResult = "";
    resetRoundValues();
}

function applyResultClass(element, resultText) {
    element.classList.remove("win", "lose", "draw");
    const cls = RESULT_CLASS_MAP[resultText];
    if (cls) {
        element.classList.add(cls);
    }
}

function initGame() {
    const startScreen = document.querySelector("#start-screen");
    const gameScreen = document.querySelector("#game-screen");
    const roundDisplay = document.querySelector("#round-display");
    const winsEl = document.querySelector("#wins");
    const lossesEl = document.querySelector("#losses");
    const drawsEl = document.querySelector("#draws");
    const playerChoiceEl = document.querySelector("#player-choice");
    const computerChoiceEl = document.querySelector("#computer-choice");
    const resultMessageEl = document.querySelector("#result-message");
    const finalMessageEl = document.querySelector("#final-message");
    const startBtn = document.querySelector("#start-btn");
    const nextBtn = document.querySelector("#next-btn");
    const quitBtn = document.querySelector("#quit-btn");
    const restartBtn = document.querySelector("#restart-btn");
    const choiceBtns = document.querySelectorAll(".choice-btn");
    const scoreSaveAreaEl = document.querySelector("#score-save-area");
    const nicknameInputEl = document.querySelector("#nickname-input");
    const saveScoreBtnEl = document.querySelector("#save-score-btn");
    const saveStatusEl = document.querySelector("#save-status");

    let isSavingScore = false;
    let hasSavedScore = false;
    let canSaveMember = false;

    async function syncMemberSaveAccess() {
        const auth = await requireMember();
        canSaveMember = auth.ok;
        if (auth.ok && !nicknameInputEl.value.trim()) {
            nicknameInputEl.value = auth.profile.name;
        }
        if (gameState.state === "finished" && !auth.ok && !hasSavedScore) {
            saveStatusEl.textContent = auth.message;
            saveStatusEl.classList.remove("win");
            saveStatusEl.classList.add("lose");
        }
        render();
    }

    function render() {
        const isReady = gameState.state === "ready";
        startScreen.hidden = !isReady;
        gameScreen.hidden = isReady;
        roundDisplay.hidden = isReady;

        roundDisplay.textContent = `${gameState.round} / ${MAX_ROUNDS}`;
        winsEl.textContent = String(gameState.wins);
        lossesEl.textContent = String(gameState.losses);
        drawsEl.textContent = String(gameState.draws);

        playerChoiceEl.textContent = CHOICE_ICON_MAP[gameState.playerChoice] ?? "?";
        playerChoiceEl.setAttribute("aria-label", gameState.playerChoice ?? "선택 대기");
        computerChoiceEl.textContent = CHOICE_ICON_MAP[gameState.computerChoice] ?? "?";
        computerChoiceEl.setAttribute("aria-label", gameState.computerChoice ?? "선택 대기");

        if (gameState.result) {
            resultMessageEl.textContent = `라운드 결과: ${gameState.result}`;
            applyResultClass(resultMessageEl, gameState.result);
        } else {
            resultMessageEl.textContent = "가위, 바위, 보를 선택!";
            applyResultClass(resultMessageEl, "");
        }

        if (gameState.state === "finished" && gameState.finalResult) {
            finalMessageEl.hidden = false;
            finalMessageEl.textContent = `최종 결과: ${gameState.finalResult}!`;
            applyResultClass(finalMessageEl, gameState.finalResult);
        } else {
            finalMessageEl.hidden = true;
            finalMessageEl.textContent = "";
            applyResultClass(finalMessageEl, "");
        }

        const canChoose = gameState.state === "choosing";
        choiceBtns.forEach((btn) => {
            btn.disabled = !canChoose;
        });
        nextBtn.disabled = gameState.state !== "review";
        quitBtn.disabled = gameState.state !== "choosing" && gameState.state !== "review";
        restartBtn.disabled = gameState.state !== "finished";

        const isFinished = gameState.state === "finished";
        scoreSaveAreaEl.hidden = !isFinished;
        nicknameInputEl.disabled = !isFinished || !canSaveMember || isSavingScore || hasSavedScore;
        saveScoreBtnEl.disabled = !isFinished || !canSaveMember || isSavingScore || hasSavedScore;
    }

    function resetSaveState() {
        isSavingScore = false;
        hasSavedScore = false;
        saveScoreBtnEl.textContent = "점수 저장";
        saveStatusEl.textContent = "";
        saveStatusEl.classList.remove("win", "lose");
    }

    function startGame() {
        if (gameState.state !== "ready") {
            return;
        }
        resetAllValues();
        resetSaveState();
        gameState.state = "choosing";
        render();
    }

    function playRound(choice) {
        if (gameState.state !== "choosing" || !isValidChoice(choice)) {
            return;
        }
        gameState.state = "judging";
        render();

        const computerChoice = getComputerChoice();
        const roundResult = judgeRound(choice, computerChoice);
        if (!roundResult) {
            gameState.state = "choosing";
            render();
            return;
        }

        gameState.playerChoice = choice;
        gameState.computerChoice = computerChoice;
        gameState.result = roundResult;

        if (roundResult === "승리") {
            gameState.wins += 1;
        } else if (roundResult === "패배") {
            gameState.losses += 1;
        } else {
            gameState.draws += 1;
        }

        if (gameState.round >= MAX_ROUNDS) {
            gameState.finalResult = judgeFinal(gameState.wins, gameState.losses) ?? "무승부";
            gameState.state = "finished";
            void syncMemberSaveAccess();
        } else {
            gameState.state = "review";
        }
        render();
    }

    function nextRound() {
        if (gameState.state !== "review" || gameState.round >= MAX_ROUNDS) {
            return;
        }
        gameState.round += 1;
        resetRoundValues();
        gameState.state = "choosing";
        render();
    }

    function restartGame() {
        if (gameState.state !== "finished") {
            return;
        }
        resetAllValues();
        resetSaveState();
        gameState.state = "choosing";
        render();
    }

    function quitGame() {
        if (gameState.state !== "choosing" && gameState.state !== "review") {
            return;
        }
        resetAllValues();
        resetSaveState();
        gameState.state = "ready";
        render();
    }

    async function handleSaveScore() {
        if (gameState.state !== "finished" || !canSaveMember || isSavingScore || hasSavedScore) {
            return;
        }
        isSavingScore = true;
        saveScoreBtnEl.textContent = "저장 중...";
        saveStatusEl.textContent = "";
        saveStatusEl.classList.remove("win", "lose");
        render();

        try {
            await saveMemberScore("rps", gameState.wins, nicknameInputEl.value);
            hasSavedScore = true;
            saveStatusEl.textContent = "점수가 저장되었습니다!";
            saveStatusEl.classList.add("win");
        } catch (error) {
            saveStatusEl.textContent = error?.message || "점수 저장에 실패했습니다.";
            saveStatusEl.classList.add("lose");
        } finally {
            isSavingScore = false;
            saveScoreBtnEl.textContent = hasSavedScore ? "저장 완료" : "점수 저장";
            render();
        }
    }

    startBtn.addEventListener("click", startGame);
    nextBtn.addEventListener("click", nextRound);
    quitBtn.addEventListener("click", quitGame);
    restartBtn.addEventListener("click", restartGame);
    saveScoreBtnEl.addEventListener("click", handleSaveScore);
    choiceBtns.forEach((btn) => {
        btn.addEventListener("click", () => {
            playRound(btn.dataset.choice);
        });
    });

    render();
}

if (typeof document !== "undefined") {
    initGame();
}
