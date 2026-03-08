(() => {
  const CONFIG = {
    timeBaseMs: 2200,
    timeMinMs: 1150,
    timeDecayPerClearMs: 18,
    nextDelayMs: 130,
    normalRoundsMin: 3,
    normalRoundsMax: 5,
    reverseRoundsMin: 2,
    reverseRoundsMax: 3,
    holdMs: 420,
    releaseMinMs: 160,
    tapMaxMs: 260,
    doubleTapWindowMs: 550,
    baseScore: 10,
    reverseBonus: 15,
    maxComboBonus: 40,
  };

  const RULE = {
    TAP_RED: "tap_red",
    TAP_BLUE: "tap_blue",
    TAP_ANY: "tap_any",
    NO_TAP: "no_tap",
    TAP_ONCE_ANY: "tap_once_any",
    DOUBLE_TAP_ANY: "double_tap_any",
    HOLD_ANY: "hold_any",
    RELEASE_ANY: "release_any",
  };

  const COMMAND_POOL = [
    { text: "点红", rule: RULE.TAP_RED, opposite: RULE.TAP_BLUE },
    { text: "点蓝", rule: RULE.TAP_BLUE, opposite: RULE.TAP_RED },
    { text: "别点", rule: RULE.NO_TAP, opposite: RULE.TAP_ANY },
    { text: "只点一次", rule: RULE.TAP_ONCE_ANY, opposite: RULE.DOUBLE_TAP_ANY },
    { text: "连点两下", rule: RULE.DOUBLE_TAP_ANY, opposite: RULE.TAP_ONCE_ANY },
    { text: "按住", rule: RULE.HOLD_ANY, opposite: RULE.RELEASE_ANY },
    { text: "松手", rule: RULE.RELEASE_ANY, opposite: RULE.HOLD_ANY },
  ];

  const SHARE_TEMPLATES = [
    "我在《老板说反着来》里撑了{count}条指令，称号「{title}」，得分{score}。你敢挑战吗？",
    "刚被老板一句“反着来”整破防，我只打到{count}条（{title}）。群里谁来救场？",
    "自称反应王？我在《老板说反着来》得了{score}分，连击{streak}。来，打我脸。",
    "我以为自己脑子快，结果只活了{count}条，拿到「{title}」。你来别嘴硬。",
    "今天工位战绩：{score}分 / {count}条 / 称号{title}。谁能让我闭嘴？",
  ];

  const el = {
    startScreen: document.getElementById("startScreen"),
    gameScreen: document.getElementById("gameScreen"),
    resultScreen: document.getElementById("resultScreen"),
    startBtn: document.getElementById("startBtn"),
    retryBtn: document.getElementById("retryBtn"),
    copyBtn: document.getElementById("copyBtn"),
    scoreValue: document.getElementById("scoreValue"),
    streakValue: document.getElementById("streakValue"),
    countValue: document.getElementById("countValue"),
    modeBadge: document.getElementById("modeBadge"),
    modeHint: document.getElementById("modeHint"),
    timerBar: document.getElementById("timerBar"),
    instructionText: document.getElementById("instructionText"),
    toast: document.getElementById("toast"),
    finalScore: document.getElementById("finalScore"),
    finalCount: document.getElementById("finalCount"),
    finalStreak: document.getElementById("finalStreak"),
    finalTitle: document.getElementById("finalTitle"),
    failReason: document.getElementById("failReason"),
    shareText: document.getElementById("shareText"),
    flipFlash: document.getElementById("flipFlash"),
    actionButtons: Array.from(document.querySelectorAll(".action-btn")),
  };

  const state = {
    phase: "idle",
    score: 0,
    streak: 0,
    maxStreak: 0,
    solved: 0,
    mode: "normal",
    modeRoundsLeft: 0,
    current: null,
    lastCommandText: "",
    lastShareText: "",
    down: false,
    downColor: "",
    downAt: 0,
    downPointerId: null,
    holdTriggered: false,
    ignoreNextUp: false,
    timers: {
      deadline: null,
      hold: null,
      next: null,
      toast: null,
      flash: null,
    },
  };

  function randInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  function pickRandom(list) {
    return list[Math.floor(Math.random() * list.length)];
  }

  function isPlaying() {
    return state.phase === "playing";
  }

  function clearTimer(name) {
    if (state.timers[name]) {
      clearTimeout(state.timers[name]);
      state.timers[name] = null;
    }
  }

  function clearAllTimers() {
    clearTimer("deadline");
    clearTimer("hold");
    clearTimer("next");
    clearTimer("toast");
    clearTimer("flash");
  }

  function resetStats() {
    state.score = 0;
    state.streak = 0;
    state.maxStreak = 0;
    state.solved = 0;
    state.current = null;
    state.lastCommandText = "";
    state.down = false;
    state.downColor = "";
    state.downAt = 0;
    state.downPointerId = null;
    state.holdTriggered = false;
    state.ignoreNextUp = false;
    enterNormalMode();
    renderStats();
    setToast("");
    el.instructionText.textContent = "准备开工";
  }

  function enterNormalMode() {
    state.mode = "normal";
    state.modeRoundsLeft = randInt(CONFIG.normalRoundsMin, CONFIG.normalRoundsMax);
    renderMode();
  }

  function flipMode() {
    if (state.mode === "normal") {
      state.mode = "reverse";
      state.modeRoundsLeft = randInt(CONFIG.reverseRoundsMin, CONFIG.reverseRoundsMax);
      showFlipFlash("反着来！", false);
      vibrate([16, 40, 18]);
    } else {
      state.mode = "normal";
      state.modeRoundsLeft = randInt(CONFIG.normalRoundsMin, CONFIG.normalRoundsMax);
      showFlipFlash("恢复正常", true);
    }
    renderMode();
  }

  function consumeRoundAndMaybeFlip() {
    state.modeRoundsLeft -= 1;
    if (state.modeRoundsLeft <= 0) {
      flipMode();
      return;
    }
    renderMode();
  }

  function renderMode() {
    const isReverse = state.mode === "reverse";
    el.modeBadge.textContent = isReverse ? "反着来模式" : "正常模式";
    el.modeBadge.classList.toggle("reverse", isReverse);
    el.modeBadge.classList.toggle("normal", !isReverse);

    const suffix = isReverse ? "距离恢复" : "距离改口";
    el.modeHint.textContent = `${suffix} ${state.modeRoundsLeft} 条`;
  }

  function renderStats() {
    el.scoreValue.textContent = String(state.score);
    el.streakValue.textContent = String(state.streak);
    el.countValue.textContent = String(state.solved);
  }

  function setToast(text, isError = false, timeoutMs = 0) {
    clearTimer("toast");
    el.toast.textContent = text;
    el.toast.classList.toggle("error", isError);
    if (timeoutMs > 0) {
      state.timers.toast = setTimeout(() => {
        el.toast.textContent = "";
        el.toast.classList.remove("error");
      }, timeoutMs);
    }
  }

  function showFlipFlash(text, isRecover) {
    clearTimer("flash");
    el.flipFlash.textContent = text;
    el.flipFlash.classList.remove("hidden", "recover");
    if (isRecover) {
      el.flipFlash.classList.add("recover");
    }
    state.timers.flash = setTimeout(() => {
      el.flipFlash.classList.add("hidden");
      el.flipFlash.classList.remove("recover");
    }, 420);
  }

  function vibrate(pattern) {
    if (navigator.vibrate) {
      navigator.vibrate(pattern);
    }
  }

  function calcDeadlineMs() {
    const decayed = CONFIG.timeBaseMs - state.solved * CONFIG.timeDecayPerClearMs;
    return Math.max(CONFIG.timeMinMs, decayed);
  }

  function pickCommand() {
    if (COMMAND_POOL.length < 2) {
      return COMMAND_POOL[0];
    }
    let picked = pickRandom(COMMAND_POOL);
    let guard = 0;
    while (picked.text === state.lastCommandText && guard < 6) {
      picked = pickRandom(COMMAND_POOL);
      guard += 1;
    }
    state.lastCommandText = picked.text;
    return picked;
  }

  function resetPointerState() {
    state.down = false;
    state.downColor = "";
    state.downAt = 0;
    state.downPointerId = null;
    state.holdTriggered = false;
    clearTimer("hold");
    el.actionButtons.forEach((btn) => btn.classList.remove("pressed"));
  }

  function startInstruction() {
    if (!isPlaying()) {
      return;
    }

    resetPointerState();

    const command = pickCommand();
    const deadlineMs = calcDeadlineMs();
    const expectedRule = state.mode === "reverse" ? command.opposite : command.rule;

    state.current = {
      command,
      expectedRule,
      startedAt: performance.now(),
      deadlineMs,
      tapCount: 0,
      firstTapAt: 0,
      resolved: false,
    };

    el.instructionText.textContent = command.text;
    el.instructionText.style.animation = "none";
    void el.instructionText.offsetHeight;
    el.instructionText.style.animation = "pop 160ms ease";

    setToast(state.mode === "reverse" ? "老板改口了：反着来" : "", false, state.mode === "reverse" ? 350 : 0);

    el.timerBar.style.transition = "none";
    el.timerBar.style.width = "100%";
    void el.timerBar.offsetWidth;
    el.timerBar.style.transition = `width ${deadlineMs}ms linear`;
    el.timerBar.style.width = "0%";

    clearTimer("deadline");
    state.timers.deadline = setTimeout(onDeadline, deadlineMs);
  }

  function scheduleNextInstruction() {
    clearTimer("next");
    state.timers.next = setTimeout(startInstruction, CONFIG.nextDelayMs);
  }

  function onDeadline() {
    if (!isPlaying() || !state.current || state.current.resolved) {
      return;
    }

    const expected = state.current.expectedRule;
    if (expected === RULE.NO_TAP) {
      resolveSuccess(performance.now());
      return;
    }

    if (expected === RULE.DOUBLE_TAP_ANY && state.current.tapCount === 1) {
      failRound("连点两下，第二下去哪了？");
      return;
    }

    failRound("超时了，老板翻脸了");
  }

  function resolveSuccess(atTime) {
    if (!isPlaying() || !state.current || state.current.resolved) {
      return;
    }

    state.current.resolved = true;
    clearTimer("deadline");

    const reaction = Math.max(0, atTime - state.current.startedAt);
    const speedBonus = Math.max(0, Math.round((state.current.deadlineMs - reaction) / 40));
    const comboBonus = Math.min(CONFIG.maxComboBonus, state.streak * 2);
    const reverseBonus = state.mode === "reverse" ? CONFIG.reverseBonus : 0;
    const gained = CONFIG.baseScore + speedBonus + comboBonus + reverseBonus;

    state.score += gained;
    state.streak += 1;
    state.maxStreak = Math.max(state.maxStreak, state.streak);
    state.solved += 1;
    renderStats();

    setToast(`+${gained}，继续！`, false, 220);

    consumeRoundAndMaybeFlip();
    scheduleNextInstruction();
  }

  function failRound(reason) {
    if (!isPlaying()) {
      return;
    }

    state.phase = "result";
    clearAllTimers();
    resetPointerState();
    state.streak = 0;

    vibrate([24, 30, 24]);

    const title = calcTitle(state.solved, state.score);
    const shareText = makeShareText(title);
    state.lastShareText = shareText;

    el.finalScore.textContent = String(state.score);
    el.finalCount.textContent = String(state.solved);
    el.finalStreak.textContent = String(state.maxStreak);
    el.finalTitle.textContent = title;
    el.failReason.textContent = `翻车原因：${reason}`;
    el.shareText.textContent = shareText;

    showScreen("result");
    setToast(reason, true, 900);
  }

  function calcTitle(count, score) {
    if (count <= 3) return "实习生";
    if (count <= 7) return "背锅侠";
    if (count <= 12) return "读心怪";
    if (count <= 18) return "反骨王";
    if (score >= 800) return "老板克星";
    return "会议室暴君";
  }

  function makeShareText(title) {
    const tpl = pickRandom(SHARE_TEMPLATES);
    return tpl
      .replaceAll("{score}", String(state.score))
      .replaceAll("{count}", String(state.solved))
      .replaceAll("{streak}", String(state.maxStreak))
      .replaceAll("{title}", title);
  }

  function registerTap(color, atTime) {
    if (!isPlaying() || !state.current || state.current.resolved) {
      return;
    }

    const expected = state.current.expectedRule;

    if (expected === RULE.TAP_RED) {
      if (color === "red") {
        resolveSuccess(atTime);
      } else {
        failRound("老板说点红，你点蓝了");
      }
      return;
    }

    if (expected === RULE.TAP_BLUE) {
      if (color === "blue") {
        resolveSuccess(atTime);
      } else {
        failRound("老板说点蓝，你点红了");
      }
      return;
    }

    if (expected === RULE.TAP_ANY) {
      resolveSuccess(atTime);
      return;
    }

    if (expected === RULE.NO_TAP) {
      failRound("老板让你别点，你非要摸按钮");
      return;
    }

    if (expected === RULE.TAP_ONCE_ANY) {
      state.current.tapCount += 1;
      if (state.current.tapCount === 1) {
        resolveSuccess(atTime);
      } else {
        failRound("说了只点一次");
      }
      return;
    }

    if (expected === RULE.DOUBLE_TAP_ANY) {
      if (state.current.tapCount === 0) {
        state.current.tapCount = 1;
        state.current.firstTapAt = atTime;
        setToast("再点一下！", false, 220);
      } else if (state.current.tapCount === 1) {
        const gap = atTime - state.current.firstTapAt;
        if (gap <= CONFIG.doubleTapWindowMs) {
          state.current.tapCount = 2;
          resolveSuccess(atTime);
        } else {
          failRound("连点太慢了");
        }
      } else {
        failRound("点太多次，手上头了");
      }
      return;
    }

    if (expected === RULE.HOLD_ANY) {
      failRound("要按住，不是轻点");
      return;
    }

    if (expected === RULE.RELEASE_ANY) {
      failRound("要先按住再松手");
    }
  }

  function onPressDown(event) {
    if (!isPlaying() || !state.current) {
      return;
    }

    if (state.down) {
      return;
    }

    const button = event.currentTarget;
    const color = button.dataset.color;

    state.down = true;
    state.downColor = color;
    state.downAt = performance.now();
    state.downPointerId = event.pointerId;
    state.holdTriggered = false;

    button.classList.add("pressed");

    if (button.setPointerCapture) {
      button.setPointerCapture(event.pointerId);
    }

    if (state.current.expectedRule === RULE.NO_TAP) {
      failRound("老板让你别点，你手太快了");
      return;
    }

    clearTimer("hold");
    state.timers.hold = setTimeout(() => {
      onHoldThreshold(color);
    }, CONFIG.holdMs);
  }

  function onHoldThreshold(color) {
    if (!isPlaying() || !state.current || !state.down) {
      return;
    }

    state.holdTriggered = true;

    const expected = state.current.expectedRule;

    if (expected === RULE.HOLD_ANY) {
      state.ignoreNextUp = true;
      resolveSuccess(performance.now());
      return;
    }

    if (expected === RULE.RELEASE_ANY) {
      setToast("松开！", false, 260);
      return;
    }

    if (expected === RULE.NO_TAP) {
      failRound("老板让你别点，你还按住了");
      return;
    }

    if (expected === RULE.TAP_RED || expected === RULE.TAP_BLUE || expected === RULE.TAP_ANY || expected === RULE.TAP_ONCE_ANY || expected === RULE.DOUBLE_TAP_ANY) {
      failRound("要点按，你却按住了");
      return;
    }

    if (!color) {
      failRound("操作无效");
    }
  }

  function onPressUp(event) {
    const button = event.currentTarget;
    button.classList.remove("pressed");

    if (!state.down) {
      return;
    }

    if (state.downPointerId !== null && event.pointerId !== state.downPointerId) {
      return;
    }

    const atTime = performance.now();
    const duration = atTime - state.downAt;
    const color = state.downColor;

    clearTimer("hold");

    state.down = false;
    state.downColor = "";
    state.downAt = 0;
    state.downPointerId = null;

    if (state.ignoreNextUp) {
      state.ignoreNextUp = false;
      return;
    }

    if (!isPlaying() || !state.current || state.current.resolved) {
      return;
    }

    const expected = state.current.expectedRule;

    if (expected === RULE.RELEASE_ANY) {
      if (duration >= CONFIG.releaseMinMs) {
        resolveSuccess(atTime);
      } else {
        failRound("松手太急，先按住再放");
      }
      return;
    }

    if (expected === RULE.HOLD_ANY) {
      if (!state.holdTriggered) {
        failRound("老板让你按住，不是轻触");
      }
      return;
    }

    if (state.holdTriggered) {
      failRound("按太久了，节奏不对");
      return;
    }

    if (duration <= CONFIG.tapMaxMs) {
      registerTap(color, atTime);
    } else {
      failRound("操作太拖沓，手速掉线");
    }
  }

  function onPressCancel(event) {
    event.currentTarget.classList.remove("pressed");
    clearTimer("hold");
    state.down = false;
    state.downColor = "";
    state.downAt = 0;
    state.downPointerId = null;
    state.holdTriggered = false;
  }

  function showScreen(which) {
    el.startScreen.classList.add("hidden");
    el.gameScreen.classList.add("hidden");
    el.resultScreen.classList.add("hidden");

    if (which === "start") {
      el.startScreen.classList.remove("hidden");
    } else if (which === "game") {
      el.gameScreen.classList.remove("hidden");
    } else if (which === "result") {
      el.resultScreen.classList.remove("hidden");
    }
  }

  function startGame() {
    clearAllTimers();
    resetStats();
    state.phase = "playing";
    showScreen("game");
    setToast("3、2、1，开工", false, 300);
    scheduleNextInstruction();
  }

  async function copyShareText() {
    if (!state.lastShareText) {
      return;
    }

    const text = state.lastShareText;
    let copied = false;

    if (navigator.clipboard && navigator.clipboard.writeText) {
      try {
        await navigator.clipboard.writeText(text);
        copied = true;
      } catch (error) {
        copied = false;
      }
    }

    if (!copied) {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.left = "-9999px";
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      try {
        copied = document.execCommand("copy");
      } catch (error) {
        copied = false;
      }
      document.body.removeChild(ta);
    }

    if (copied) {
      el.copyBtn.textContent = "已复制，去群里发！";
      setTimeout(() => {
        el.copyBtn.textContent = "复制挑战文案";
      }, 1200);
    } else {
      el.copyBtn.textContent = "复制失败，请长按文案";
      setTimeout(() => {
        el.copyBtn.textContent = "复制挑战文案";
      }, 1200);
    }
  }

  function bindEvents() {
    el.startBtn.addEventListener("click", startGame);
    el.retryBtn.addEventListener("click", startGame);
    el.copyBtn.addEventListener("click", copyShareText);

    el.actionButtons.forEach((button) => {
      button.addEventListener("pointerdown", onPressDown);
      button.addEventListener("pointerup", onPressUp);
      button.addEventListener("pointercancel", onPressCancel);
      button.addEventListener("pointerleave", onPressCancel);
    });
  }

  bindEvents();
  showScreen("start");
})();
