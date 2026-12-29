import { LEVEL_METADATA, PHASES } from "./levels.js";
import { loadState, saveState, resetProgress } from "./storage.js";
import { sound } from "./audio.js";
import { BackgroundRenderer } from "./bg.js";
import { HydraGame } from "./game.js";

const state = loadState();
state.unlockedLevelCount = Math.max(1, Math.min(5, state.unlockedLevelCount || 1));
state.completedLevels = Array.isArray(state.completedLevels) ? state.completedLevels : [];
let currentPhaseIndex = 0; // 0..19

// DOM Elements
const screens = {
  menu: document.getElementById("screen-menu"),
  levels: document.getElementById("screen-levels"),
  game: document.getElementById("screen-game"),
};

const modals = {
  instructions: document.getElementById("modal-instructions"),
  settings: document.getElementById("modal-settings"),
  complete: document.getElementById("modal-complete"),
};

const bgRenderer = new BackgroundRenderer(document.getElementById("bg-canvas"));
bgRenderer.start();

const game = new HydraGame(document.getElementById("game-canvas"), {
  onScoreChange: ({ score, failedAttempts, accuracy }) => {
    document.getElementById("hud-score").textContent = score;
  },
  onTimerChange: ({ remaining, total, running, expired }) => {
    updateTimerDisplay(remaining, total, running, expired);
  },
  onTimerExpired: () => {
    showTimeUp();
    sound.playFailure();
  },
  onObjectiveChange: ({ hydraulic, drawing, progress }) => {
    updateObjectiveDisplay(hydraulic, drawing, progress);
  },
  onObjectiveComplete: ({ type, shape }) => {
    if (type === "drawing") {
      showObjectiveSuccess(`Drawing complete: ${capitalize(shape)}`);
      game.triggerEffect("success");
      sound.playWin();
    } else if (type === "hydraulic") {
      showObjectiveSuccess("Hydraulic objective complete");
    } else if (type === "phase") {
      const phaseId = PHASES[currentPhaseIndex].id;
      if (!state.completedChallenges.includes(phaseId)) {
        state.completedChallenges.push(phaseId);
        saveState(state);
      }
      sound.playLevelComplete();
    }
  },
  onChallengeFailure: ({ reason }) => {
    showChallengeFailure(reason);
    game.triggerEffect("failure");
    sound.playFailure();
  },
  onStatsChange: ({ moves, filledBasins, totalBasins }) => {
    document.getElementById("hud-moves").textContent = moves;
    document.getElementById("hud-basins").textContent = `${filledBasins} / ${totalBasins}`;
  },
  onWin: ({ moves }) => {
    const phase = PHASES[currentPhaseIndex];
    if (!state.completedPhases.includes(phase.id)) {
      state.completedPhases.push(phase.id);
    }
    if (phase.globalIndex >= state.unlockedCount && state.unlockedCount < PHASES.length) {
      state.unlockedCount = phase.globalIndex + 1;
    }
    const levelPhases = PHASES.filter((p) => p.level === phase.level);
    const levelCompleted = levelPhases.every((p) => state.completedPhases.includes(p.id));
    if (levelCompleted && !state.completedLevels.includes(phase.level)) {
      state.completedLevels.push(phase.level);
    }
    if (levelCompleted && phase.level < 5 &&
        state.unlockedLevelCount <= phase.level) {
      state.unlockedLevelCount = phase.level + 1;
    }
    if (game.score > (state.highScore || 0)) {
      state.highScore = game.score;
    }
    saveState(state);
    updateProgressBadges();

    document.getElementById("complete-moves").textContent = moves;
    document.getElementById("complete-phase").textContent = `${phase.globalIndex} / ${PHASES.length}`;
    document.getElementById("complete-score").textContent = game.score;
    document.getElementById("complete-accuracy").textContent =
      `${Math.round(game.challengeAccuracy * 100)}%`;
    document.getElementById("complete-title").textContent =
      levelCompleted ? `Level ${phase.level} Complete!` : "Phase Complete!";
    document.getElementById("complete-subtitle").textContent =
      levelCompleted
        ? (phase.level < 5 ? `Level ${phase.level + 1} is now unlocked.` : "All five levels completed.")
        : "All hydraulic basins are powered.";
    document.getElementById("btn-game-start").textContent = "✓ Complete";
    game.triggerEffect("success");
    setGameStatus("complete");
    const nextBtn = document.getElementById("btn-complete-next");
    nextBtn.style.display = currentPhaseIndex < PHASES.length - 1 ? "inline-flex" : "none";
    nextBtn.textContent = levelCompleted && phase.level < 5
      ? `Continue to Level ${phase.level + 1} →`
      : "Continue →";
    openModal("complete");
  },
});

function showScreen(name) {
  Object.entries(screens).forEach(([key, el]) => {
    el.classList.toggle("active", key === name);
  });
  if (name === "game") {
    bgRenderer.stop();
    game.resize();
    game.start();
  } else {
    game.stop();
    bgRenderer.start();
  }
  if (name === "levels") {
    renderLevelsGrid();
  }
}

function openModal(name) {
  sound.playClick();
  modals[name].classList.add("open");
}

function closeModal(name) {
  modals[name].classList.remove("open");
}

function closeAllModals() {
  Object.keys(modals).forEach(closeModal);
}

function updateProgressBadges() {
  const completed = state.completedPhases.length;
  document.getElementById("menu-progress-badge").textContent = `${completed} / ${PHASES.length} Completed`;
  document.getElementById("levels-progress-pill").textContent = `${completed} / ${PHASES.length}`;
  const highScore = document.getElementById("hud-high-score");
  if (highScore) highScore.textContent = state.highScore || 0;
}

function capitalize(value) {
  if (!value) return "Shape";
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function updateDifficultyBadge(difficulty) {
  const badge = document.getElementById("hud-difficulty");
  if (!badge) return;
  badge.textContent = difficulty;
  badge.className = "stat-value";
  badge.classList.add(`difficulty-${difficulty.toLowerCase()}`);
}

function updateObjectiveDisplay(hydraulic, drawing, drawingProgress = 0) {
  const hydraulicLabel = document.getElementById("objective-hydraulic");
  const drawingLabel = document.getElementById("objective-drawing");
  const progressBar = document.getElementById("objective-progress-bar");
  hydraulicLabel.textContent = `${hydraulic ? "●" : "○"} Hydraulic: ${hydraulic ? "Completed" : "Not completed"}`;
  hydraulicLabel.classList.toggle("complete", Boolean(hydraulic));
  drawingLabel.textContent = `${drawing ? "●" : "○"} Drawing: ${drawing ? "Completed" : `${Math.round(drawingProgress * 100)}% traced`}`;
  drawingLabel.classList.toggle("complete", Boolean(drawing));
  const progress = (hydraulic ? 0.5 : 0) + (drawing ? 0.5 : drawingProgress * 0.5);
  progressBar.style.width = `${Math.round(progress * 100)}%`;
}

function showObjectiveSuccess(message) {
  const toast = document.getElementById("objective-success");
  toast.querySelector("strong").textContent = message;
  toast.classList.add("visible");
  if (window.objectiveToastTimer) {
    clearTimeout(window.objectiveToastTimer);
  }
  window.objectiveToastTimer = setTimeout(() => {
    toast.classList.remove("visible");
  }, 2200);
}

function showChallengeFailure(reason) {
  const toast = document.getElementById("objective-failure");
  toast.querySelector("strong").textContent = reason;
  toast.classList.add("visible");
  if (window.challengeFailureTimer) {
    clearTimeout(window.challengeFailureTimer);
  }
  window.challengeFailureTimer = setTimeout(() => {
    toast.classList.remove("visible");
  }, 2600);
}

function renderLevelsGrid() {
  const grid = document.getElementById("levels-grid");
  grid.innerHTML = "";

  LEVEL_METADATA.forEach((lvl) => {
    const card = document.createElement("div");
    const levelUnlocked = lvl.id <= state.unlockedLevelCount;
    const levelPhases = PHASES.filter((p) => p.level === lvl.id);
    const levelCompletedCount = levelPhases.filter((p) =>
      state.completedPhases.includes(p.id)
    ).length;
    const levelCompleted = levelCompletedCount === levelPhases.length;
    card.className = `level-card ${levelUnlocked ? "" : "locked"} ${levelCompleted ? "completed" : ""}`;

    const header = document.createElement("div");
    header.className = "level-card-header";
    header.innerHTML = `
      <span class="level-card-title">${lvl.name}</span>
      <span class="level-card-sub">${lvl.subtitle}</span>
      <span class="level-card-status">${levelCompleted ? "✓ Completed" : levelUnlocked ? `${levelCompletedCount} / ${levelPhases.length} Complete` : "🔒 Locked"}</span>
    `;
    card.appendChild(header);

    const row = document.createElement("div");
    row.className = "phases-row";

    levelPhases.forEach((phase) => {
      const btn = document.createElement("button");
      const isCompleted = state.completedPhases.includes(phase.id);
      const isUnlocked = levelUnlocked && phase.globalIndex <= state.unlockedCount;

      btn.className = `phase-btn ${isCompleted ? "completed" : ""} ${!isUnlocked ? "locked" : ""}`;
      btn.disabled = !isUnlocked;
      btn.title = isUnlocked ? `${phase.title}` : "Complete previous phase to unlock";
      btn.innerHTML = `
        <span>${phase.phase}</span>
        <span class="phase-status">${isCompleted ? "✓" : isUnlocked ? "▶" : "🔒"}</span>
      `;
      btn.addEventListener("click", () => {
        sound.playClick();
        startPhase(phase.globalIndex - 1);
      });
      row.appendChild(btn);
    });

    card.appendChild(row);
    grid.appendChild(card);
  });
}

function startPhase(index) {
  currentPhaseIndex = index;
  const phase = PHASES[index];
  const lvl = LEVEL_METADATA.find((l) => l.id === phase.level);

  document.getElementById("hud-level-name").textContent = lvl.name;
  document.getElementById("hud-phase-name").textContent = `Phase ${phase.phase}: ${phase.title}`;
  document.getElementById("start-phase-title").textContent = `Phase ${phase.phase}: ${phase.title}`;
  document.getElementById("start-phase-description").textContent =
    `Level ${lvl.id} · Fill ${phase.basins.length} ${phase.basins.length === 1 ? "basin" : "basins"} to complete the phase.`;
  document.getElementById("game-start-overlay").classList.remove("hidden");
  document.getElementById("game-pause-overlay").classList.add("hidden");
  document.getElementById("time-up-overlay").classList.add("hidden");
  document.getElementById("btn-game-start").textContent = "▶ Start";
  document.getElementById("objective-title").textContent = phase.objective.title;
  document.getElementById("objective-description").textContent =
    `${state.settings.difficulty} mode · ${phase.objective.hydraulic}. ${phase.objective.description}`;
  const baseAccuracy = phase.objective.accuracy;
  const effectiveAccuracy =
    state.settings.difficulty === "Easy"
      ? Math.max(0.58, baseAccuracy - 0.10)
      : state.settings.difficulty === "Hard"
        ? Math.min(0.96, baseAccuracy + 0.08)
        : baseAccuracy;
  document.getElementById("challenge-difficulty").textContent =
    `Difficulty: ${state.settings.difficulty}`;
  document.getElementById("challenge-accuracy").textContent =
    `Accuracy: ${Math.round(effectiveAccuracy * 100)}%`;
  updateObjectiveDisplay(false, false, 0);
  drawingToggle.setAttribute("aria-pressed", "true");
  drawingToggle.textContent = "✎ On";
  game.setDrawingEnabled(true);
  shapeTemplate.value = phase.objective.shape;
  game.setShapeTemplate(phase.objective.shape);
  game.setDifficulty(state.settings.difficulty);
  updateDifficultyBadge(state.settings.difficulty);
  setGameStatus("ready");

  showScreen("game");
  game.loadPhase(phase);
}

function beginPhase() {
  document.getElementById("game-start-overlay").classList.add("hidden");
  document.getElementById("game-pause-overlay").classList.add("hidden");
  document.getElementById("btn-game-start").textContent = "Ⅱ Pause";
  game.begin();
  setGameStatus("running");
}

function formatTimer(seconds) {
  const safe = Math.max(0, Math.ceil(seconds));
  const minutes = Math.floor(safe / 60);
  const remainder = safe % 60;
  return `${minutes}:${String(remainder).padStart(2, "0")}`;
}

function updateTimerDisplay(remaining, total, running, expired) {
  const timer = document.getElementById("hud-timer");
  timer.textContent = formatTimer(remaining);
  timer.className = "stat-value";
  if (expired) {
    timer.classList.add("timer-danger");
  } else if (remaining <= Math.min(15, total * 0.25)) {
    timer.classList.add("timer-danger");
  } else if (remaining <= total * 0.5) {
    timer.classList.add("timer-warning");
  } else if (running) {
    timer.classList.add("timer-running");
  } else {
    timer.classList.add("timer-ready");
  }
}

function showTimeUp() {
  document.getElementById("time-up-overlay").classList.remove("hidden");
  document.getElementById("hud-status").textContent = "Time Up";
  document.getElementById("hud-status").className = "stat-value timer-danger";
  document.getElementById("btn-game-start").textContent = "↺ Restart";
  sound.playGateToggle(false);
}

function setGameStatus(status) {
  const statusElement = document.getElementById("hud-status");
  statusElement.className = "stat-value";
  if (status === "running") {
    statusElement.textContent = "Running";
    statusElement.classList.add("status-running");
  } else if (status === "paused") {
    statusElement.textContent = "Paused";
    statusElement.classList.add("status-paused");
  } else if (status === "complete") {
    statusElement.textContent = "Complete";
    statusElement.classList.add("status-running");
  } else {
    statusElement.textContent = "Ready";
    statusElement.classList.add("status-ready");
  }
}

function pausePhase() {
  if (!game.pause()) return;
  document.getElementById("game-pause-overlay").classList.remove("hidden");
  document.getElementById("btn-game-start").textContent = "▶ Resume";
  setGameStatus("paused");
  sound.playClick();
}

function resumePhase() {
  if (!game.resume()) return;
  document.getElementById("game-pause-overlay").classList.add("hidden");
  document.getElementById("btn-game-start").textContent = "Ⅱ Pause";
  setGameStatus("running");
  sound.playClick();
}

function restartPhase() {
  document.getElementById("game-pause-overlay").classList.add("hidden");
  document.getElementById("time-up-overlay").classList.add("hidden");
  document.getElementById("game-start-overlay").classList.add("hidden");
  document.getElementById("btn-game-start").textContent = "Ⅱ Pause";
  game.restart();
  const objectiveShape = PHASES[currentPhaseIndex].objective.shape;
  shapeTemplate.value = objectiveShape;
  game.setShapeTemplate(objectiveShape);
  game.setDifficulty(state.settings.difficulty);
  updateDifficultyBadge(state.settings.difficulty);
  setGameStatus("running");
  sound.playGateToggle(false);
}

// Navigation Listeners
document.getElementById("btn-play").addEventListener("click", () => {
  sound.playClick();
  showScreen("levels");
});

document.getElementById("btn-instructions").addEventListener("click", () => openModal("instructions"));
document.getElementById("btn-settings").addEventListener("click", () => openModal("settings"));
document.getElementById("btn-levels-back").addEventListener("click", () => {
  sound.playClick();
  showScreen("menu");
});

document.getElementById("btn-game-home").addEventListener("click", () => {
  sound.playClick();
  showScreen("menu");
});

document.getElementById("btn-game-reset").addEventListener("click", () => {
  restartPhase();
});

document.getElementById("btn-start-phase").addEventListener("click", () => {
  sound.playClick();
  beginPhase();
});

document.getElementById("btn-game-start").addEventListener("click", () => {
  if (game.timerExpired) {
    restartPhase();
  } else if (!game.started) {
    beginPhase();
  } else if (game.paused) {
    resumePhase();
  } else {
    pausePhase();
  }
});

document.getElementById("btn-resume-phase").addEventListener("click", resumePhase);
document.getElementById("btn-pause-restart").addEventListener("click", restartPhase);
document.getElementById("btn-pause-home").addEventListener("click", () => {
  sound.playClick();
  showScreen("menu");
});

document.getElementById("btn-time-restart").addEventListener("click", restartPhase);
document.getElementById("btn-time-home").addEventListener("click", () => {
  sound.playClick();
  showScreen("menu");
});

const drawingToggle = document.getElementById("btn-drawing-toggle");
drawingToggle.addEventListener("click", () => {
  const enabled = drawingToggle.getAttribute("aria-pressed") !== "true";
  drawingToggle.setAttribute("aria-pressed", String(enabled));
  drawingToggle.textContent = enabled ? "✎ On" : "⊘ Off";
  game.setDrawingEnabled(enabled);
  sound.playClick();
});

const shapeTemplate = document.getElementById("shape-template");
shapeTemplate.addEventListener("change", () => {
  game.setShapeTemplate(shapeTemplate.value);
  sound.playClick();
});

document.getElementById("btn-drawing-undo").addEventListener("click", () => {
  game.undoDrawing();
  sound.playGateToggle(false);
});

document.getElementById("btn-drawing-clear").addEventListener("click", () => {
  game.clearDrawing();
  sound.playGateToggle(false);
});

document.getElementById("btn-game-help").addEventListener("click", () => openModal("instructions"));
document.getElementById("btn-game-settings").addEventListener("click", () => openModal("settings"));

// Complete Modal Listeners
document.getElementById("btn-complete-replay").addEventListener("click", () => {
  sound.playClick();
  closeModal("complete");
  game.loadPhase(PHASES[currentPhaseIndex]);
  beginPhase();
});

document.getElementById("btn-complete-levels").addEventListener("click", () => {
  sound.playClick();
  closeModal("complete");
  showScreen("levels");
});

document.getElementById("btn-complete-next").addEventListener("click", () => {
  sound.playClick();
  closeModal("complete");
  if (currentPhaseIndex < PHASES.length - 1) {
    startPhase(currentPhaseIndex + 1);
  }
});

// Modal Close Buttons & Backdrops
document.querySelectorAll("[data-close-modal]").forEach((btn) => {
  btn.addEventListener("click", () => {
    sound.playClick();
    closeModal(btn.getAttribute("data-close-modal").replace("modal-", ""));
  });
});

document.querySelectorAll(".modal-backdrop").forEach((backdrop) => {
  backdrop.addEventListener("click", () => {
    closeAllModals();
  });
});

// Settings Controls
const sfxCheckbox = document.getElementById("setting-sfx");
const ambienceCheckbox = document.getElementById("setting-ambience");
const particlesCheckbox = document.getElementById("setting-particles");
const sensitivityRange = document.getElementById("setting-sensitivity");
const sensitivityValue = document.getElementById("setting-sensitivity-value");
const difficultySelect = document.getElementById("setting-difficulty");
const musicCheckbox = document.getElementById("setting-music");
const volumeRange = document.getElementById("setting-volume");
const volumeValue = document.getElementById("setting-volume-value");

sfxCheckbox.checked = state.settings.sfx;
ambienceCheckbox.checked = state.settings.ambience;
particlesCheckbox.checked = state.settings.particles;
sensitivityRange.value = state.settings.movementSensitivity;
sensitivityValue.textContent = `${state.settings.movementSensitivity}%`;
difficultySelect.value = state.settings.difficulty;
musicCheckbox.checked = state.settings.music;
volumeRange.value = state.settings.volume;
volumeValue.textContent = `${state.settings.volume}%`;

sound.setSfx(state.settings.sfx);
sound.setAmbience(state.settings.ambience);
sound.setMusic(state.settings.music);
sound.setVolume(state.settings.volume / 100);
game.setParticlesEnabled(state.settings.particles);
game.setMovementSensitivity(state.settings.movementSensitivity);
game.setDifficulty(state.settings.difficulty);
updateDifficultyBadge(state.settings.difficulty);

sfxCheckbox.addEventListener("change", (e) => {
  state.settings.sfx = e.target.checked;
  sound.setSfx(state.settings.sfx);
  saveState(state);
});

ambienceCheckbox.addEventListener("change", (e) => {
  state.settings.ambience = e.target.checked;
  sound.setAmbience(state.settings.ambience);
  saveState(state);
});

particlesCheckbox.addEventListener("change", (e) => {
  state.settings.particles = e.target.checked;
  game.setParticlesEnabled(state.settings.particles);
  saveState(state);
});

musicCheckbox.addEventListener("change", (e) => {
  state.settings.music = e.target.checked;
  sound.setMusic(e.target.checked);
  saveState(state);
});

volumeRange.addEventListener("input", (e) => {
  const value = Number(e.target.value);
  state.settings.volume = value;
  volumeValue.textContent = `${value}%`;
  sound.setVolume(value / 100);
  saveState(state);
});

sensitivityRange.addEventListener("input", (e) => {
  const value = Number(e.target.value);
  sensitivityValue.textContent = `${value}%`;
  state.settings.movementSensitivity = value;
  game.setMovementSensitivity(value);
  saveState(state);
});

difficultySelect.addEventListener("change", (e) => {
  const difficulty = e.target.value;
  state.settings.difficulty = difficulty;
  game.setDifficulty(difficulty);
  updateDifficultyBadge(difficulty);
  if (game.phase) {
    game.setChallengeTimer(game._getChallengeTimeLimit());
  }
  saveState(state);
});

document.getElementById("btn-reset-progress").addEventListener("click", () => {
  if (confirm("Reset all completed phases and lock levels?")) {
    resetProgress(state);
    updateProgressBadges();
    renderLevelsGrid();
    closeModal("settings");
  }
});

// Keyboard Shortcuts
window.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    const openModalEl = document.querySelector(".modal.open");
    if (openModalEl) {
      closeAllModals();
    } else if (screens.game.classList.contains("active")) {
      if (game.started && !game.paused) {
        pausePhase();
      } else if (game.paused) {
        resumePhase();
      } else {
        showScreen("levels");
      }
    }
  } else if (e.key.toLowerCase() === "p" && screens.game.classList.contains("active")) {
    if (!document.querySelector(".modal.open")) {
      if (game.started && !game.paused) {
        pausePhase();
      } else if (game.paused) {
        resumePhase();
      }
    }
  } else if ((e.key === "r" || e.key === "R") && screens.game.classList.contains("active")) {
    if (!document.querySelector(".modal.open")) {
      restartPhase();
    }
  }
});

window.addEventListener("resize", () => {
  bgRenderer.resize();
  if (screens.game.classList.contains("active")) {
    game.resize();
  }
});

// Init
updateProgressBadges();
