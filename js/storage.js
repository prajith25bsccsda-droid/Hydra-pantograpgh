const STORAGE_KEY = "hydra_pantograph_save_v1";

const DEFAULT_STATE = {
  settings: {
    sfx: true,
    ambience: false,
    particles: true,
    movementSensitivity: 100,
  },
  completedPhases: [], // array of "level-phase" e.g. "1-1"
  completedChallenges: [],
  unlockedCount: 1, // 1..20
  highScore: 0,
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
      },
      completedPhases: Array.isArray(parsed.completedPhases) ? parsed.completedPhases : [],
      completedChallenges: Array.isArray(parsed.completedChallenges) ? parsed.completedChallenges : [],
      unlockedCount: typeof parsed.unlockedCount === "number" ? Math.max(1, parsed.unlockedCount) : 1,
      highScore: typeof parsed.highScore === "number" ? Math.max(0, parsed.highScore) : 0,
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
  saveState(state);
}
