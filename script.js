const game = document.getElementById("game");
const basket = document.getElementById("basket");
const scoreEl = document.getElementById("score");
const timeEl = document.getElementById("time");
const startCountdownEl = document.getElementById("startCountdown");
const finalCountdownEl = document.getElementById("finalCountdown");
const finalCountdownImg = document.getElementById("finalCountdownImg");
const gameOverEl = document.getElementById("gameOver");
const finalScoreEl = document.getElementById("finalScore");
const restartBtn = document.getElementById("restartBtn");
const shareBtn = document.getElementById("shareBtn");
const confettiLayer = document.getElementById("confettiLayer");
const shareCard = document.getElementById("shareCard");
const touchZone = document.getElementById("touchZone");
const rushText = document.getElementById("rushText");
const startBtn = document.getElementById("startBtn");
const startScreen = document.getElementById("startScreen");

const fallingImages = [
  "https://assets.codepen.io/17136229/AHLING%20PORK%20LUNCHEON%20MEAT%20397-1.png?v=3",
  "https://assets.codepen.io/17136229/AHLING%20HAM%20LUNCHEON%20MEAT%20340G%20-1.png?v=3",
  "https://assets.codepen.io/17136229/Luncheon%20Meat%20Pcs.png?v=3"
];

const finalCountdownImages = {
  5: "https://assets.codepen.io/17136229/11377119_4737124-05.png",
  4: "https://assets.codepen.io/17136229/11377119_4737124-04.png",
  3: "https://assets.codepen.io/17136229/11377119_4737124-03.png",
  2: "https://assets.codepen.io/17136229/11377119_4737124-02.png",
  1: "https://assets.codepen.io/17136229/11377119_4737124-01.png"
};

const bgm = new Audio("https://assets.codepen.io/17136229/Normal%20Background%20BGM.mp3");
const sfxCatch = new Audio("https://assets.codepen.io/17136229/Pop%20Sound.mp3");

bgm.loop = true;
bgm.volume = 0.28;
bgm.preload = "auto";
bgm.setAttribute("playsinline", "");
bgm.setAttribute("webkit-playsinline", "");

sfxCatch.volume = 0.24;
sfxCatch.preload = "auto";

const IS_MOBILE = window.innerWidth <= 768;
const GAME_DURATION = 30;

const NORMAL_MAX_ITEMS = IS_MOBILE ? 3 : 6;
const NORMAL_SPAWN_MS = IS_MOBILE ? 720 : 520;
const NORMAL_ITEM_MIN_SPEED = IS_MOBILE ? 4.8 : 6.8;
const NORMAL_ITEM_MAX_SPEED = IS_MOBILE ? 6.6 : 9.2;

const RUSH_MAX_ITEMS = IS_MOBILE ? 5 : 14;
const RUSH_SPAWN_MS = IS_MOBILE ? 420 : 180;
const RUSH_ITEM_MIN_SPEED = IS_MOBILE ? 6.8 : 10.5;
const RUSH_ITEM_MAX_SPEED = IS_MOBILE ? 8.8 : 14.5;

const FINAL_MAX_ITEMS = IS_MOBILE ? 7 : 18;
const FINAL_SPAWN_MS = IS_MOBILE ? 300 : 110;
const FINAL_ITEM_MIN_SPEED = IS_MOBILE ? 8.5 : 12.5;
const FINAL_ITEM_MAX_SPEED = IS_MOBILE ? 10.8 : 17.5;

let score = 0;
let timeLeft = GAME_DURATION;
let gameRunning = false;
let hasStartedOnce = false;
let animationId = null;
let timerInterval = null;
let spawnTimeout = null;

let basketX = 0;
let targetBasketX = null;
let items = [];
let lastShownFinalSecond = null;
let audioUnlocked = false;
let rushTriggered = false;
let finalRushTriggered = false;
let lastCatchSoundAt = 0;

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function getBasketHalfWidth() {
  return basket.offsetWidth / 2;
}

function setBasketPosition(centerX) {
  const half = getBasketHalfWidth();
  basketX = clamp(centerX, half, window.innerWidth - half);
  basket.style.transform = `translate3d(${basketX - half}px, 0, 0)`;
}

function moveBasketFromPointer(clientX) {
  if (!gameRunning) return;
  targetBasketX = clientX;
}

async function unlockAudio() {
  if (audioUnlocked) return true;

  try {
    bgm.muted = true;
    bgm.currentTime = 0;
    await bgm.play();
    bgm.pause();
    bgm.currentTime = 0;
    bgm.muted = false;
    audioUnlocked = true;
    return true;
  } catch (e) {
    audioUnlocked = false;
    return false;
  }
}

function playCatchSound() {
  const now = performance.now();
  if (now - lastCatchSoundAt < 90) return;
  lastCatchSoundAt = now;

  try {
    sfxCatch.pause();
    sfxCatch.currentTime = 0;
    sfxCatch.play().catch(() => {});
  } catch (e) {}
}

function getCurrentPlaybackRate() {
  return timeLeft <= 10 ? 1.5 : 1;
}

function startBgm() {
  if (!audioUnlocked) return;

  bgm.currentTime = 0;
  bgm.playbackRate = getCurrentPlaybackRate();
  bgm.play().catch(() => {});
}

function resumeBgmIfNeeded() {
  if (!audioUnlocked || !gameRunning) return;
  bgm.playbackRate = getCurrentPlaybackRate();

  if (bgm.paused) {
    bgm.play().catch(() => {});
  }
}

function stopBgm() {
  bgm.pause();
  bgm.currentTime = 0;
  bgm.playbackRate = 1;
}

function getDifficultyConfig() {
  if (timeLeft <= 5) {
    return {
      maxItems: FINAL_MAX_ITEMS,
      spawnMs: FINAL_SPAWN_MS,
      minSpeed: FINAL_ITEM_MIN_SPEED,
      maxSpeed: FINAL_ITEM_MAX_SPEED
    };
  }

  if (timeLeft <= 10) {
    return {
      maxItems: RUSH_MAX_ITEMS,
      spawnMs: RUSH_SPAWN_MS,
      minSpeed: RUSH_ITEM_MIN_SPEED,
      maxSpeed: RUSH_ITEM_MAX_SPEED
    };
  }

  return {
    maxItems: NORMAL_MAX_ITEMS,
    spawnMs: NORMAL_SPAWN_MS,
    minSpeed: NORMAL_ITEM_MIN_SPEED,
    maxSpeed: NORMAL_ITEM_MAX_SPEED
  };
}

document.addEventListener("mousemove", (e) => {
  moveBasketFromPointer(e.clientX);
});

touchZone.addEventListener(
  "touchstart",
  (e) => {
    if (!gameRunning) return;
    if (e.touches && e.touches[0]) {
      moveBasketFromPointer(e.touches[0].clientX);
    }
  },
  { passive: true }
);

touchZone.addEventListener(
  "touchmove",
  (e) => {
    if (!gameRunning) return;
    if (e.touches && e.touches[0]) {
      moveBasketFromPointer(e.touches[0].clientX);
    }
  },
  { passive: true }
);

document.addEventListener("keydown", (e) => {
  if (!gameRunning) return;
  const step = 54;
  if (e.key === "ArrowLeft") targetBasketX = basketX - step;
  if (e.key === "ArrowRight") targetBasketX = basketX + step;
});

function createItem() {
  const config = getDifficultyConfig();
  if (items.length >= config.maxItems) return;

  const item = document.createElement("img");
  item.className = "falling-item";
  item.src = fallingImages[Math.floor(Math.random() * fallingImages.length)];
  item.alt = "Luncheon Meat";

  const size = IS_MOBILE ? 72 + Math.random() * 18 : 96 + Math.random() * 34;
  const x = Math.random() * Math.max(1, window.innerWidth - size);
  const y = -size - Math.random() * 40;

  item.style.width = `${size}px`;
  item.style.height = `${size}px`;
  item.style.transform = `translate3d(${x}px, ${y}px, 0)`;

  game.appendChild(item);

  items.push({
    el: item,
    x,
    y,
    size,
    speed: config.minSpeed + Math.random() * (config.maxSpeed - config.minSpeed),
    drift: IS_MOBILE ? (Math.random() - 0.5) * 0.06 : (Math.random() - 0.5) * 0.12,
    rotation: (Math.random() - 0.5) * 4,
    rotateSpeed: IS_MOBILE ? (Math.random() - 0.5) * 0.12 : (Math.random() - 0.5) * 0.25,
    caught: false
  });
}

function maybeSpawn() {
  if (!gameRunning) return;
  createItem();
}

function scheduleSpawn() {
  if (!gameRunning) return;

  maybeSpawn();

  const config = getDifficultyConfig();

  if (timeLeft <= 5) {
    if (!IS_MOBILE) {
      maybeSpawn();
      if (Math.random() < 0.7) maybeSpawn();
    } else {
      if (Math.random() < 0.35) maybeSpawn();
    }
  } else if (timeLeft <= 10) {
    if (!IS_MOBILE) {
      if (Math.random() < 0.55) maybeSpawn();
    } else {
      if (Math.random() < 0.2) maybeSpawn();
    }
  }

  spawnTimeout = setTimeout(scheduleSpawn, config.spawnMs);
}

function basketBounds() {
  const width = basket.offsetWidth;
  const height = basket.offsetHeight;
  const left = basketX - width / 2;
  const right = basketX + width / 2;
  const top = window.innerHeight - parseFloat(getComputedStyle(basket).bottom) - height;
  const bottom = window.innerHeight - parseFloat(getComputedStyle(basket).bottom);

  return {
    left: left + width * 0.14,
    right: right - width * 0.14,
    top: top + height * 0.24,
    bottom: bottom - height * 0.06
  };
}

function checkCatch(itemObj, basketBox) {
  const itemLeft = itemObj.x;
  const itemRight = itemObj.x + itemObj.size;
  const itemTop = itemObj.y;
  const itemBottom = itemObj.y + itemObj.size;
  const extra = IS_MOBILE ? 12 : 8;

  const hit =
    itemBottom >= basketBox.top - extra &&
    itemTop <= basketBox.bottom &&
    itemRight >= basketBox.left - extra &&
    itemLeft <= basketBox.right + extra;

  if (hit) {
    itemObj.caught = true;
    score += 1;
    scoreEl.textContent = score;
    itemObj.el.remove();
    playCatchSound();
    return true;
  }

  return false;
}

function updateItems() {
  const basketBox = basketBounds();

  items = items.filter((itemObj) => {
    if (itemObj.caught) return false;

    itemObj.y += itemObj.speed;
    itemObj.x += itemObj.drift;
    itemObj.rotation += itemObj.rotateSpeed;

    itemObj.el.style.transform =
      `translate3d(${itemObj.x}px, ${itemObj.y}px, 0) rotate(${itemObj.rotation}deg)`;

    if (checkCatch(itemObj, basketBox)) return false;

    if (itemObj.y > window.innerHeight + itemObj.size) {
      itemObj.el.remove();
      return false;
    }

    return true;
  });
}

function gameLoop() {
  if (!gameRunning) return;

  if (targetBasketX !== null) {
    const easing = IS_MOBILE ? 0.34 : 0.22;
    basketX += (targetBasketX - basketX) * easing;
    setBasketPosition(basketX);
  }

  updateItems();
  animationId = requestAnimationFrame(gameLoop);
}

function showFinalCountdown(second) {
  const imgSrc = finalCountdownImages[second];
  if (!imgSrc) return;

  finalCountdownImg.src = imgSrc;
  finalCountdownEl.classList.remove("hidden");

  const burst = finalCountdownEl.querySelector(".countdown-burst");

  finalCountdownImg.style.animation = "none";
  burst.style.animation = "none";
  void finalCountdownImg.offsetWidth;

  finalCountdownImg.style.animation = "finalShow 0.9s cubic-bezier(.2,.8,.2,1) both";
  burst.style.animation = "burstPulse 0.9s ease both";
}

function hideFinalCountdown() {
  finalCountdownEl.classList.add("hidden");
}

function launchConfetti() {
  confettiLayer.innerHTML = "";
  confettiLayer.classList.remove("hidden");

  const colors = ["#ff5252", "#ffd54f", "#66bb6a", "#42a5f5", "#ab47bc", "#ff8a65"];
  const pieces = IS_MOBILE ? 12 : 45;

  for (let i = 0; i < pieces; i++) {
    const c = document.createElement("span");
    c.className = "confetti";
    c.style.left = `${Math.random() * 100}%`;
    c.style.background = colors[Math.floor(Math.random() * colors.length)];
    c.style.width = `${8 + Math.random() * 5}px`;
    c.style.height = `${12 + Math.random() * 8}px`;
    c.style.animationDuration = `${2.4 + Math.random() * 1.2}s`;
    c.style.animationDelay = `${Math.random() * 0.25}s`;
    c.style.setProperty("--drift", `${-90 + Math.random() * 180}px`);
    c.style.setProperty("--rot", `${180 + Math.random() * 560}deg`);
    confettiLayer.appendChild(c);
  }

  setTimeout(() => {
    confettiLayer.classList.add("hidden");
    confettiLayer.innerHTML = "";
  }, 4200);
}

function endGame() {
  gameRunning = false;
  cancelAnimationFrame(animationId);
  clearInterval(timerInterval);
  clearTimeout(spawnTimeout);

  hideFinalCountdown();
  rushText.classList.add("hidden");

  items.forEach((item) => item.el.remove());
  items = [];

  finalScoreEl.textContent = score;
  gameOverEl.classList.remove("hidden");
  launchConfetti();
  stopBgm();
}

function startMainGame() {
  score = 0;
  timeLeft = GAME_DURATION;
  lastShownFinalSecond = null;
  rushTriggered = false;
  finalRushTriggered = false;
  items = [];
  gameRunning = true;

  scoreEl.textContent = score;
  timeEl.textContent = timeLeft;
  hideFinalCountdown();
  rushText.classList.add("hidden");
  gameOverEl.classList.add("hidden");

  setBasketPosition(window.innerWidth / 2);
  targetBasketX = window.innerWidth / 2;

  startBgm();
  scheduleSpawn();

  timerInterval = setInterval(() => {
    timeLeft--;
    timeEl.textContent = timeLeft;

    if (timeLeft <= 5 && timeLeft >= 1 && lastShownFinalSecond !== timeLeft) {
      lastShownFinalSecond = timeLeft;
      showFinalCountdown(timeLeft);
    }

    if (timeLeft === 10 && !rushTriggered) {
      rushTriggered = true;
      rushText.textContent = "RUSH MODE!";
      rushText.classList.remove("hidden");
      bgm.playbackRate = 1.5;
      resumeBgmIfNeeded();
    }

    if (timeLeft === 5 && !finalRushTriggered) {
      finalRushTriggered = true;
      rushText.textContent = "FINAL BLAST!";
      rushText.classList.remove("hidden");
      bgm.playbackRate = 1.5;
      resumeBgmIfNeeded();
    }

    if (timeLeft <= 1) {
      rushText.classList.add("hidden");
    }

    if (timeLeft <= 0) {
      endGame();
    }
  }, 1000);

  gameLoop();
}

function startIntroCountdown() {
  let count = 3;
  startCountdownEl.classList.remove("hidden");
  startCountdownEl.textContent = count;

  const intro = setInterval(() => {
    count--;

    if (count > 0) {
      startCountdownEl.textContent = count;
      startCountdownEl.style.animation = "none";
      void startCountdownEl.offsetWidth;
      startCountdownEl.style.animation = "popIn 0.8s ease";
    } else if (count === 0) {
      startCountdownEl.textContent = "GO!";
      startCountdownEl.style.animation = "none";
      void startCountdownEl.offsetWidth;
      startCountdownEl.style.animation = "popIn 0.8s ease";
    } else {
      clearInterval(intro);
      startCountdownEl.classList.add("hidden");
      startMainGame();
    }
  }, 1000);
}

function clearGameState() {
  clearInterval(timerInterval);
  clearTimeout(spawnTimeout);
  cancelAnimationFrame(animationId);

  items.forEach((item) => item.el.remove());
  items = [];

  hideFinalCountdown();
  rushText.classList.add("hidden");
  confettiLayer.classList.add("hidden");
  confettiLayer.innerHTML = "";
  stopBgm();
}

async function handleStart() {
  startBtn.disabled = true;
  startBtn.textContent = "LOADING...";

  const unlocked = await unlockAudio();

  startScreen.classList.add("hidden");
  hasStartedOnce = true;

  if (!unlocked) {
    console.warn("Audio unlock failed on this device/browser.");
  }

  score = 0;
  timeLeft = GAME_DURATION;
  scoreEl.textContent = "0";
  timeEl.textContent = String(GAME_DURATION);
  gameOverEl.classList.add("hidden");

  startIntroCountdown();
}

async function resetGame() {
  clearGameState();

  score = 0;
  timeLeft = GAME_DURATION;
  scoreEl.textContent = "0";
  timeEl.textContent = String(GAME_DURATION);
  gameOverEl.classList.add("hidden");

  const unlocked = await unlockAudio();
  if (!unlocked) {
    console.warn("Audio unlock failed on restart.");
  }

  startIntroCountdown();
}

async function shareStory() {
  if (typeof html2canvas === "undefined") {
    alert("html2canvas is not loaded. Please add the external script in CodePen Settings > JS.");
    return;
  }

  shareBtn.disabled = true;
  shareBtn.textContent = "PREPARING...";

  try {
    const canvas = await html2canvas(shareCard, {
      backgroundColor: null,
      scale: Math.min(window.devicePixelRatio || 2, 2),
      useCORS: true
    });

    const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
    if (!blob) throw new Error("Image export failed.");

    const file = new File([blob], "ahling-score.png", { type: "image/png" });

    if (navigator.canShare && navigator.canShare({ files: [file] }) && navigator.share) {
      await navigator.share({
        files: [file],
        title: "Ah Ling Luncheon Meat Game",
        text: `I scored ${score} points! Share your score and tag @ahlingofficial!`
      });
      return;
    }

    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "ahling-score.png";
    a.click();
    URL.revokeObjectURL(url);

    alert("Image downloaded. Please upload it to Instagram Story and tag @ahlingofficial.");
  } catch (err) {
    console.error(err);
    alert("Share failed on this browser. Please try on mobile Chrome/Safari.");
  } finally {
    shareBtn.disabled = false;
    shareBtn.textContent = "SHARE STORY";
  }
}

startBtn.addEventListener("click", handleStart);
restartBtn.addEventListener("click", resetGame);
shareBtn.addEventListener("click", shareStory);

window.addEventListener("resize", () => {
  const target = targetBasketX ?? basketX ?? window.innerWidth / 2;
  setBasketPosition(target);
});

document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    bgm.pause();
  } else {
    resumeBgmIfNeeded();
  }
});

setBasketPosition(window.innerWidth / 2);