const stage = document.getElementById("stage");
const tilesLayer = document.getElementById("tiles");
const overlay = document.getElementById("overlay");
const demoTiles = document.getElementById("demoTiles");
const statusText = document.getElementById("statusText");
const hitCountEl = document.getElementById("hitCount");
const targetCountEl = document.getElementById("targetCount");
const timerEl = document.getElementById("timer");
const form = document.getElementById("settingsForm");
const customLength = document.getElementById("customLength");
const startButton = document.getElementById("startButton");
const resetButton = document.getElementById("resetButton");
const laneButtons = Array.from(document.querySelectorAll(".lane-buttons button"));

const keyToLane = new Map([
  ["a", 0],
  ["s", 1],
  ["d", 2],
  ["f", 3],
  ["j", 0],
  ["k", 1],
  ["l", 2],
  [";", 3],
]);

const notes = [261.63, 293.66, 329.63, 392.0];
const state = {
  phase: "idle",
  target: 25,
  hits: 0,
  tiles: [],
  nextTileId: 1,
  sequence: [],
  spawned: 0,
  lastTime: 0,
  startTime: 0,
  elapsed: 0,
  raf: 0,
  audio: null,
  flashTimer: 0,
  spawnInterval: 560,
};

function getStageMetrics() {
  const playHeight = tilesLayer.clientHeight;
  const tileHeight = playHeight / 3;
  return {
    playHeight,
    tileHeight,
    hitTop: playHeight - tileHeight,
    hitBottom: playHeight,
    fallSpeed: Math.max(350, Math.min(560, playHeight * 0.76)),
  };
}

function readTargetLength() {
  const selected = new FormData(form).get("length");
  if (selected !== "custom") {
    return Number(selected);
  }

  const value = Number(customLength.value);
  if (!Number.isFinite(value)) {
    return 30;
  }

  return Math.max(30, Math.min(200, Math.round(value)));
}

function updateStats() {
  hitCountEl.textContent = String(state.hits);
  targetCountEl.textContent = String(state.target);
  timerEl.textContent = (state.elapsed / 1000).toFixed(2);
}

function setOverlay(title, detail, hidden = false) {
  const heading = overlay.querySelector("strong");
  const sub = overlay.querySelector("span");
  heading.textContent = title;
  sub.textContent = detail;
  overlay.hidden = hidden;
}

function createSequence(total) {
  const sequence = [];
  let previous = Math.floor(Math.random() * 4);
  sequence.push(previous);

  for (let i = 1; i < total; i += 1) {
    let lane = Math.floor(Math.random() * 4);
    if (Math.random() < 0.58) {
      lane = (previous + 1 + Math.floor(Math.random() * 3)) % 4;
    }
    sequence.push(lane);
    previous = lane;
  }

  return sequence;
}

function ensureAudio() {
  if (!state.audio) {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (AudioContext) {
      state.audio = new AudioContext();
    }
  }

  if (state.audio?.state === "suspended") {
    state.audio.resume();
  }
}

function playNote(lane, failed = false) {
  ensureAudio();
  if (!state.audio) {
    return;
  }

  const now = state.audio.currentTime;
  const oscillator = state.audio.createOscillator();
  const gain = state.audio.createGain();
  oscillator.type = failed ? "sawtooth" : "triangle";
  oscillator.frequency.setValueAtTime(failed ? 92 : notes[lane], now);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(failed ? 0.22 : 0.16, now + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + (failed ? 0.34 : 0.16));
  oscillator.connect(gain);
  gain.connect(state.audio.destination);
  oscillator.start(now);
  oscillator.stop(now + (failed ? 0.36 : 0.18));
}

function clearTiles() {
  for (const tile of state.tiles) {
    tile.el.remove();
  }
  state.tiles = [];
  tilesLayer.replaceChildren();
  for (const marker of document.querySelectorAll(".miss-marker")) {
    marker.remove();
  }
}

function resetGame() {
  cancelAnimationFrame(state.raf);
  state.phase = "idle";
  state.target = readTargetLength();
  state.hits = 0;
  state.spawned = 0;
  state.elapsed = 0;
  state.sequence = createSequence(state.target);
  state.spawnInterval = Math.max(440, Math.min(600, getStageMetrics().playHeight * 0.76));
  state.lastTime = 0;
  stage.classList.remove("failed", "playing");
  clearTiles();
  updateStats();
  demoTiles.hidden = false;
  startButton.textContent = "Start";
  statusText.textContent = "Don't touch the white tiles!";
  setOverlay("", "", true);
}

function spawnTile() {
  if (state.spawned >= state.target) {
    return;
  }

  const lane = state.sequence[state.spawned];
  const metrics = getStageMetrics();
  const el = document.createElement("div");
  el.className = "tile";
  el.style.setProperty("--lane", lane);
  el.style.setProperty("--y", `${-metrics.tileHeight}px`);
  tilesLayer.append(el);

  state.tiles.push({
    id: state.nextTileId,
    index: state.spawned,
    lane,
    y: -metrics.tileHeight,
    hit: false,
    el,
  });
  state.nextTileId += 1;
  state.spawned += 1;
}

function beginGame() {
  resetGame();
  ensureAudio();
  state.phase = "running";
  stage.classList.add("playing");
  demoTiles.hidden = true;
  state.spawnInterval = Math.max(440, Math.min(600, getStageMetrics().playHeight * 0.76));
  state.startTime = performance.now();
  state.lastTime = state.startTime;
  startButton.textContent = "Again";
  statusText.textContent = "Don't touch the white tiles!";
  setOverlay("", "", true);
  spawnTile();
  state.raf = requestAnimationFrame(tick);
  stage.focus({ preventScroll: true });
}

function finishGame() {
  state.phase = "finished";
  cancelAnimationFrame(state.raf);
  stage.classList.remove("playing");
  statusText.textContent = `Finished in ${(state.elapsed / 1000).toFixed(2)} seconds`;
  setOverlay("CLEAR", `${state.target} tiles / ${(state.elapsed / 1000).toFixed(2)}s`);
  startButton.textContent = "Again";
}

function failGame(reason, tile = null, lane = 0) {
  if (state.phase !== "running") {
    return;
  }

  state.phase = "failed";
  cancelAnimationFrame(state.raf);
  stage.classList.remove("playing");
  stage.classList.add("failed");
  if (tile) {
    tile.el.classList.add("bad");
  } else {
    showMissMarker(lane);
  }
  playNote(lane, true);
  statusText.textContent = reason;
  setOverlay("STOP", `${reason} / ${(state.elapsed / 1000).toFixed(2)}s`);
  startButton.textContent = "Again";
}

function showMissMarker(lane) {
  const marker = document.createElement("div");
  marker.className = "miss-marker";
  marker.style.setProperty("--lane", lane);
  tilesLayer.append(marker);
}

function hitTile(tile) {
  tile.hit = true;
  tile.el.classList.add("hit");
  state.hits += 1;
  playNote(tile.lane);
  updateStats();

  window.setTimeout(() => {
    tile.el.remove();
    state.tiles = state.tiles.filter((item) => item.id !== tile.id);
  }, 150);

  if (state.hits >= state.target) {
    finishGame();
  }
}

function getHittableTile(lane) {
  const metrics = getStageMetrics();
  return state.tiles
    .filter((tile) => !tile.hit && tile.lane === lane)
    .sort((a, b) => b.y - a.y)
    .find((tile) => {
      const top = tile.y;
      const bottom = tile.y + metrics.tileHeight;
      return bottom > 0 && top < metrics.playHeight;
    });
}

function handleLaneInput(lane) {
  if (state.phase !== "running") {
    return;
  }

  laneButtons[lane]?.classList.add("active");
  window.clearTimeout(state.flashTimer);
  state.flashTimer = window.setTimeout(() => {
    for (const button of laneButtons) {
      button.classList.remove("active");
    }
  }, 90);

  const tile = getHittableTile(lane);
  if (!tile) {
    failGame("Don't touch the white tiles!", null, lane);
    return;
  }

  hitTile(tile);
}

function tick(now) {
  if (state.phase !== "running") {
    return;
  }

  const metrics = getStageMetrics();
  const delta = Math.min(50, now - state.lastTime);
  state.lastTime = now;
  state.elapsed = now - state.startTime;

  if (state.spawned < state.target && state.elapsed >= state.spawned * state.spawnInterval) {
    spawnTile();
  }

  for (const tile of state.tiles) {
    if (tile.hit) {
      continue;
    }

    tile.y += (metrics.fallSpeed * delta) / 1000;
    tile.el.style.setProperty("--y", `${tile.y}px`);

    if (tile.y > metrics.playHeight + 4) {
      failGame("Missed a black tile!", tile, tile.lane);
      return;
    }
  }

  updateStats();
  state.raf = requestAnimationFrame(tick);
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  beginGame();
});

resetButton.addEventListener("click", resetGame);

customLength.addEventListener("change", () => {
  customLength.value = String(Math.max(30, Math.min(200, Math.round(Number(customLength.value) || 30))));
  if (state.phase !== "running") {
    resetGame();
  }
});

form.addEventListener("change", () => {
  if (state.phase !== "running") {
    resetGame();
  }
});

for (const button of laneButtons) {
  button.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    event.stopPropagation();
    handleLaneInput(Number(button.dataset.lane));
  });
}

stage.addEventListener("pointerdown", (event) => {
  if (event.target.closest(".info-panel") || event.target.closest(".controls") || event.target.closest(".lane-buttons")) {
    return;
  }

  const rect = stage.getBoundingClientRect();
  const lane = Math.max(0, Math.min(3, Math.floor(((event.clientX - rect.left) / rect.width) * 4)));
  handleLaneInput(lane);
});

window.addEventListener("keydown", (event) => {
  if (event.repeat) {
    return;
  }

  if (event.code === "Space") {
    event.preventDefault();
    if (state.phase !== "running") {
      beginGame();
    }
    return;
  }

  const lane = keyToLane.get(event.key.toLowerCase());
  if (lane === undefined) {
    return;
  }

  event.preventDefault();
  handleLaneInput(lane);
});

window.addEventListener("resize", () => {
  if (state.phase === "idle" || state.phase === "finished" || state.phase === "failed") {
    updateStats();
  }
});

resetGame();
