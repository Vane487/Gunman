// ==========================================
// 1. КОНСТАНТИ ТА ЗВУКИ
// ==========================================
const MIN_ENEMY_TIME = 0.15;
const MAX_ROUNDS = 5;

const COLORS = {
    hats: ["#000000", "#702010", "#ffffff", "#4444ff", "#333333", "#552200"],
    bodies: ["#ffffff", "#ffcc00", "#cc6600", "#ff4444", "#800080", "#228B22"],
    legs: ["#101080", "#208030", "#cc6600", "#000000", "#222222"],
};

const sfx = {
    intro: new Audio("px/intro.m4a"),
    wait: new Audio("px/wait.m4a"),
    shoot: new Audio("px/shot.m4a"),
    fall: new Audio("px/shot-fall.m4a"),
    win: new Audio("px/win.m4a"),
    foul: new Audio("px/foul.m4a"),
    death: new Audio("px/death.m4a")
};
sfx.wait.loop = true;

// ==========================================
// 2. СТАН ГРИ ТА ЧИСТІ ФУНКЦІЇ
// ==========================================

const getInitialState = () => ({
    phase: "start",
    level: 1,
    score: 0,
    enemyTime: 0.8,
    reward: 1000,
    message: "Готові до дуелі?",
    colors: { hat: "#000", body: "#333", legs: "#111" },
    charScale: 1,
    charWidth: 55
});

const getRandomColor = (arr) => arr[Math.floor(Math.random() * arr.length)];

const nextRoundState = (state) => {
    const isReset = ["lost", "finished"].includes(state.phase);
    return {
        ...state,
        phase: "walking",
        level: isReset ? 1 : (state.phase === "won" ? state.level + 1 : state.level),
        score: isReset ? 0 : state.score,
        enemyTime: isReset ? 0.8 : Math.max(MIN_ENEMY_TIME, state.enemyTime - 0.08),
        reward: isReset ? 1000 : state.reward + 500,
        message: "",
        colors: {
            hat: getRandomColor(COLORS.hats),
            body: getRandomColor(COLORS.bodies),
            legs: getRandomColor(COLORS.legs),
        },
        charScale: 0.8 + Math.random() * 0.4,
        charWidth: 45 + Math.random() * 25
    };
};

const arriveState  = (state) => ({ ...state, phase: "standing", message: "Готуйся..." });
const fireState    = (state) => ({ ...state, phase: "duel", message: "" });
const winState     = (state) => {
    const newScore = state.score + state.reward;
    if (state.level >= MAX_ROUNDS) {
        return { ...state, phase: "finished", score: newScore };
    }
    return { ...state, phase: "won", score: newScore };
};
const loseState    = (state) => ({ ...state, phase: "lost" });

// ==========================================
// 3. СТАН / ТАЙМЕРИ
// ==========================================
let currentState = getInitialState();
let timers = [];
let timerInterval = null;
// Зберігаємо час реакції для overlay
let _fireStart = 0;
let _lastReaction = 0;

const clearAllTimers = () => {
    timers.forEach(clearTimeout);
    timers = [];
    clearInterval(timerInterval);
    const tbar = document.getElementById("tbar");
    if (tbar) tbar.classList.add("hidden");
};

const stopAllAudio = () => {
    Object.values(sfx).forEach((audio) => {
        audio.pause();
        audio.currentTime = 0;
    });
};

const startVisualTimer = (durationMs) => {
    const tbar = document.getElementById("tbar");
    const tfill = document.getElementById("tfill");
    if (!tbar || !tfill) return;
    tbar.classList.remove("hidden");
    let start = Date.now();
    clearInterval(timerInterval);
    timerInterval = setInterval(() => {
        let elapsed = Date.now() - start;
        let progress = Math.max(0, 100 - (elapsed / durationMs) * 100);
        tfill.style.width = progress + "%";
        if (progress <= 0) clearInterval(timerInterval);
    }, 20);
};

// ==========================================
// 4. OVERLAY (результат раунду)
// ==========================================
const showOverlay = (won, pts, ms, finished) => {
    const ov         = document.getElementById("overlay");
    const ovTitle    = document.getElementById("ov-title");
    const ovMsg      = document.getElementById("ov-msg");
    const ovEarned   = document.getElementById("ov-earned");
    const btnNext    = document.getElementById("btn-next");
    const btnRestart = document.getElementById("btn-restart");

    if (finished) {
        ovTitle.textContent = "🏆 ЛЕГЕНДАРНО!";
        ovTitle.className   = "win";
        ovMsg.textContent   = "Ви пройшли всі раунди!";
        ovEarned.textContent = `Фінальний рахунок: $${currentState.score}`;
        btnNext.style.display    = "none";
        btnRestart.style.display = "inline-block";
    } else if (won) {
        ovTitle.textContent = "🏆 ВИ ВИГРАЛИ!";
        ovTitle.className   = "win";
        ovMsg.textContent   = `Реакція: ${ms}ms`;
        ovEarned.textContent = `+ $${pts}`;
        btnNext.style.display    = "inline-block";
        btnRestart.style.display = "none";
    } else {
        ovTitle.textContent = "💀 ВИ ПРОГРАЛИ!";
        ovTitle.className   = "lose";
        ovMsg.textContent   = currentState._loseReason || "";
        ovEarned.textContent = `Ваш заробіток: $${currentState.score}`;
        btnNext.style.display    = "none";
        btnRestart.style.display = "inline-block";
    }

    ov.classList.add("on");
};

const hideOverlay = () => {
    document.getElementById("overlay").classList.remove("on");
};

// ==========================================
// 5. РЕНДЕР
// ==========================================
const render = (state) => {
    document.getElementById("ui-score").textContent      = `$${state.score}`;
    document.getElementById("ui-level").textContent      = state.level;
    document.getElementById("ui-enemy-time").textContent = state.enemyTime.toFixed(2) + "с";

    const charEl = document.getElementById("character");
    const bodyEl = document.getElementById("char-body");
    const headEl = document.querySelector(".char-head");

    charEl.style.transform = `scale(${state.charScale})`;
    if (bodyEl) bodyEl.style.width = state.charWidth + "px";
    if (headEl) headEl.style.width = (state.charWidth - 10) + "px";

    document.getElementById("char-hat").style.backgroundColor  = state.colors.hat;
    document.getElementById("char-body").style.backgroundColor = state.colors.body;
    document.getElementById("char-legs").style.backgroundColor = state.colors.legs;

    const msgEl = document.getElementById("ui-message");
    if (state.message && state.phase !== "duel") {
        msgEl.innerHTML = state.message;
        msgEl.classList.remove("hidden");
    } else {
        msgEl.classList.add("hidden");
    }

    const btnEl    = document.getElementById("btn-action");
    const eyesEl   = document.getElementById("char-eyes");
    const gunEl    = document.getElementById("char-gun");
    const speechEl = document.getElementById("char-speech");

    charEl.className = "";
    eyesEl.classList.add("hidden");
    gunEl.classList.add("hidden");
    if (speechEl) speechEl.classList.add("hidden");

    switch (state.phase) {
        case "start":
            charEl.classList.add("hidden");
            btnEl.classList.add("hidden");
            break;
        case "walking":
            charEl.classList.remove("hidden");
            charEl.classList.add("walking");
            btnEl.classList.add("hidden");
            break;
        case "standing":
            charEl.classList.remove("hidden");
            charEl.classList.add("standing");
            btnEl.classList.add("hidden");
            break;
        case "duel":
            charEl.classList.remove("hidden");
            charEl.classList.add("standing");
            eyesEl.classList.remove("hidden");
            if (speechEl) speechEl.classList.remove("hidden");
            btnEl.classList.add("hidden");
            break;
        case "won":
        case "finished":
            charEl.classList.remove("hidden");
            charEl.classList.add("dead");
            btnEl.classList.add("hidden");
            break;
        case "lost":
            charEl.classList.remove("hidden");
            charEl.classList.add("firing");
            gunEl.classList.remove("hidden");
            btnEl.classList.add("hidden");
            break;
    }
};

const dispatch = (actionFn, ...args) => {
    currentState = actionFn(currentState, ...args);
    render(currentState);
};

// ==========================================
// 6. ЛОГІКА ГРИ
// ==========================================
const handleStartRound = () => {
    clearAllTimers();
    stopAllAudio();
    hideOverlay();

    if (["lost", "finished"].includes(currentState.phase)) {
        currentState = getInitialState();
    }

    dispatch(nextRoundState);
    sfx.intro.play().catch(() => {});

    timers.push(setTimeout(() => {
        dispatch(arriveState);
        sfx.intro.pause();
        sfx.intro.currentTime = 0;
        sfx.wait.play().catch(() => {});

        const waitTime = Math.random() * 2000 + 1500;
        timers.push(setTimeout(handleDuelStart, waitTime));
    }, 3000));
};

const handleRestart = () => {
    clearAllTimers();
    stopAllAudio();
    hideOverlay();
    crosshair.style.display = 'none';
    currentState = getInitialState();
    render(currentState);
    document.getElementById("intro-overlay").classList.remove("hidden");
};

const handleDuelStart = () => {
    sfx.wait.pause();
    sfx.wait.currentTime = 0;
    dispatch(fireState);
    startVisualTimer(currentState.enemyTime * 1000);
    _fireStart = Date.now();

    timers.push(setTimeout(() => {
        if (currentState.phase === "duel") {
            sfx.fall.play();
            setTimeout(() => sfx.death.play(), 500);
            currentState = { ...currentState, _loseReason: "Занадто повільно..." };
            dispatch(loseState);
            clearAllTimers();
            setTimeout(() => showOverlay(false, 0, 0, false), 600);
        }
    }, currentState.enemyTime * 1000));
};

const handleCharacterClick = () => {
    if (currentState.phase === "standing") {
        clearAllTimers();
        stopAllAudio();
        sfx.foul.play();
        currentState = { ...currentState, _loseReason: "Фальстарт!" };
        dispatch(loseState);
        setTimeout(() => showOverlay(false, 0, 0, false), 600);
        return;
    }

    if (currentState.phase === "duel") {
        const reaction = Date.now() - _fireStart;
        clearAllTimers();
        stopAllAudio();
        sfx.shoot.play();
        const prevReward = currentState.reward;
        dispatch(winState);
        setTimeout(() => sfx.win.play(), 600);

        if (currentState.phase === "finished") {
            setTimeout(() => showOverlay(true, prevReward, reaction, true), 700);
        } else {
            setTimeout(() => showOverlay(true, prevReward, reaction, false), 700);
        }
    }
};

// ==========================================
// 7. ПОДІЇ
// ==========================================
document.getElementById("btn-action").addEventListener("click", handleStartRound);
document.getElementById("character").addEventListener("mousedown", handleCharacterClick);
document.getElementById("btn-next").addEventListener("click", handleStartRound);
document.getElementById("btn-restart").addEventListener("click", handleRestart);

// Intro overlay
document.getElementById("btn-intro-start").addEventListener("click", () => {
    document.getElementById("intro-overlay").classList.add("hidden");
    crosshair.style.display = 'none';
    handleStartRound();
});

// Ховаємо стандартну кнопку — старт тепер через intro overlay
document.getElementById("btn-action").classList.add("hidden");

render(currentState);

// ==========================================
// CROSSHAIR
// ==========================================
const crosshair = document.getElementById('crosshair');
const arenaWrap = document.getElementById('arena-wrap');

const isCrosshairActive = () => !['start', 'won', 'lost', 'finished'].includes(currentState.phase);

arenaWrap.addEventListener('mouseenter', () => {
    if (isCrosshairActive()) crosshair.style.display = 'block';
});
arenaWrap.addEventListener('mouseleave', () => {
    crosshair.style.display = 'none';
});
arenaWrap.addEventListener('mousemove', (e) => {
    if (!isCrosshairActive()) { crosshair.style.display = 'none'; return; }
    const rect = arenaWrap.getBoundingClientRect();
    crosshair.style.left = (e.clientX - rect.left) + 'px';
    crosshair.style.top  = (e.clientY - rect.top)  + 'px';
    crosshair.style.display = 'block';
});