export const COLS = 10;
export const ROWS = 20;

const TYPES = ["I", "O", "T", "S", "Z", "J", "L"];
const SHAPES = {
    I: [[0, 0, 0, 0], [1, 1, 1, 1], [0, 0, 0, 0], [0, 0, 0, 0]],
    O: [[1, 1], [1, 1]],
    T: [[0, 1, 0], [1, 1, 1], [0, 0, 0]],
    S: [[0, 1, 1], [1, 1, 0], [0, 0, 0]],
    Z: [[1, 1, 0], [0, 1, 1], [0, 0, 0]],
    J: [[1, 0, 0], [1, 1, 1], [0, 0, 0]],
    L: [[0, 0, 1], [1, 1, 1], [0, 0, 0]],
};

export const COLORS = {
    I: "#22D3EE",
    O: "#FACC15",
    T: "#C084FC",
    S: "#4ADE80",
    Z: "#FB7185",
    J: "#60A5FA",
    L: "#FB923C",
    G: "#64748B",
};

export function createBoard() {
    return Array.from({ length: ROWS }, () => Array(COLS).fill(null));
}

function rotateCW(matrix) {
    const n = matrix.length;
    return Array.from({ length: n }, (_, r) =>
        Array.from({ length: n }, (_, c) => matrix[n - 1 - c][r])
    );
}

export function createEngine() {
    const board = createBoard();
    let bag = [];
    let current = null;
    let score = 0;
    let over = false;

    function nextType() {
        if (bag.length === 0) {
            bag = [...TYPES];
            for (let i = bag.length - 1; i > 0; i -= 1) {
                const j = Math.floor(Math.random() * (i + 1));
                [bag[i], bag[j]] = [bag[j], bag[i]];
            }
        }
        return bag.pop();
    }

    function collides(matrix, ox, oy) {
        for (let r = 0; r < matrix.length; r += 1) {
            for (let c = 0; c < matrix[r].length; c += 1) {
                if (!matrix[r][c]) continue;
                const nx = ox + c;
                const ny = oy + r;
                if (nx < 0 || nx >= COLS || ny >= ROWS) return true;
                if (ny >= 0 && board[ny][nx] !== null) return true;
            }
        }
        return false;
    }

    function spawn() {
        const type = nextType();
        const matrix = SHAPES[type].map((row) => [...row]);
        const x = Math.floor((COLS - matrix[0].length) / 2);
        current = { type, matrix, x, y: 0 };
        if (collides(current.matrix, current.x, current.y)) {
            over = true;
            return false;
        }
        return true;
    }

    function lock() {
        for (let r = 0; r < current.matrix.length; r += 1) {
            for (let c = 0; c < current.matrix[r].length; c += 1) {
                if (!current.matrix[r][c]) continue;
                const by = current.y + r;
                if (by < 0) {
                    over = true;
                    return 0;
                }
                board[by][current.x + c] = current.type;
            }
        }
        let cleared = 0;
        for (let r = ROWS - 1; r >= 0; r -= 1) {
            if (board[r].every((cell) => cell !== null)) {
                board.splice(r, 1);
                board.unshift(Array(COLS).fill(null));
                cleared += 1;
                r += 1;
            }
        }
        if (cleared > 0) {
            score += cleared * 100;
        }
        spawn();
        return cleared >= 2 ? cleared - 1 : 0;
    }

    function addGarbage(lines) {
        for (let i = 0; i < lines; i += 1) {
            const hole = Math.floor(Math.random() * COLS);
            const row = Array.from({ length: COLS }, (_, idx) => (idx === hole ? null : "G"));
            board.shift();
            board.push(row);
        }
    }

    function action(type) {
        if (over || !current) return { attack: 0 };
        if (type === "left" && !collides(current.matrix, current.x - 1, current.y)) {
            current.x -= 1;
        } else if (type === "right" && !collides(current.matrix, current.x + 1, current.y)) {
            current.x += 1;
        } else if (type === "rotate") {
            const rotated = rotateCW(current.matrix);
            for (const kick of [0, -1, 1]) {
                if (!collides(rotated, current.x + kick, current.y)) {
                    current.matrix = rotated;
                    current.x += kick;
                    break;
                }
            }
        } else if (type === "down") {
            if (!collides(current.matrix, current.x, current.y + 1)) {
                current.y += 1;
            } else {
                return { attack: lock() };
            }
        } else if (type === "hardDrop") {
            while (!collides(current.matrix, current.x, current.y + 1)) {
                current.y += 1;
                score += 2;
            }
            return { attack: lock() };
        }
        return { attack: 0 };
    }

    function snapshot() {
        const view = board.map((row) => [...row]);
        if (current) {
            for (let r = 0; r < current.matrix.length; r += 1) {
                for (let c = 0; c < current.matrix[r].length; c += 1) {
                    if (current.matrix[r][c] && current.y + r >= 0 && current.y + r < ROWS) {
                        view[current.y + r][current.x + c] = current.type;
                    }
                }
            }
        }
        return { board: view, score, over };
    }

    spawn();
    return { action, addGarbage, snapshot };
}

export function drawSnapshot(ctx, snap) {
    const cell = 20;
    ctx.fillStyle = "#070b1a";
    ctx.fillRect(0, 0, COLS * cell, ROWS * cell);
    for (let r = 0; r < ROWS; r += 1) {
        for (let c = 0; c < COLS; c += 1) {
            const val = snap.board?.[r]?.[c];
            if (val && COLORS[val]) {
                ctx.fillStyle = COLORS[val];
                ctx.fillRect(c * cell + 1, r * cell + 1, cell - 2, cell - 2);
            }
        }
    }
}
