const STORAGE_KEY = "hydra_pantograph_save_v1";

const DEFAULT_STATE = {
  settings: {
    sfx: true,
    ambience: false,
    particles: true,
    movementSensitivity: 100,
    difficulty: "Medium",
    music: false,
    volume: 70,
  },
  completedPhases: [], // array of "level-phase" e.g. "1-1"
  completedChallenges: [],
  unlockedCount: 1, // 1..25
  highScore: 0,
  unlockedLevelCount: 1,
  completedLevels: [],
};

export function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        settings: { ...DEFAULT_STATE.settings },
        completedPhases: [],
        completedChallenges: [],
        unlockedCount: DEFAULT_STATE.unlockedCount,
        highScore: 0,
        unlockedLevelCount: 1,
        completedLevels: [],
      };
    }
    const parsed = JSON.parse(raw);
    return {
      settings: {
        ...DEFAULT_STATE.settings,
        ...(parsed.settings || {}),
        movementSensitivity:
          typeof parsed.settings?.movementSensitivity === "number"
            ? Math.max(25, Math.min(150, parsed.settings.movementSensitivity))
            : DEFAULT_STATE.settings.movementSensitivity,
        difficulty: ["Easy", "Medium", "Hard"].includes(parsed.settings?.difficulty)
          ? parsed.settings.difficulty
          : "Medium",
        music: typeof parsed.settings?.music === "boolean"
          ? parsed.settings.music
          : DEFAULT_STATE.settings.music,
        volume: typeof parsed.settings?.volume === "number"
          ? Math.max(0, Math.min(100, parsed.settings.volume))
          : DEFAULT_STATE.settings.volume,
      },
      completedPhases: Array.isArray(parsed.completedPhases) ? parsed.completedPhases : [],
      completedChallenges: Array.isArray(parsed.completedChallenges) ? parsed.completedChallenges : [],
      unlockedCount: typeof parsed.unlockedCount === "number" ? Math.max(1, parsed.unlockedCount) : 1,
      highScore: typeof parsed.highScore === "number" ? Math.max(0, parsed.highScore) : 0,
      unlockedLevelCount: typeof parsed.unlockedLevelCount === "number"
        ? Math.max(1, Math.min(5, parsed.unlockedLevelCount))
        : 1,
      completedLevels: Array.isArray(parsed.completedLevels) ? parsed.completedLevels : [],
    };
  } catch {
    return {
      settings: { ...DEFAULT_STATE.settings },
      completedPhases: [],
      completedChallenges: [],
      unlockedCount: DEFAULT_STATE.unlockedCount,
      highScore: 0,
    };
  }
}

export function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export function resetProgress(state) {
  state.completedPhases = [];
  state.completedChallenges = [];
  state.unlockedCount = 1;
  state.unlockedLevelCount = 1;
  state.completedLevels = [];
  saveState(state);
}
