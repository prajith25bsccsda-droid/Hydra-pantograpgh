const STORAGE_KEY = "hydra_pantograph_save_v1";

const DEFAULT_STATE = {
  settings: {
    sfx: true,
    ambience: false,
    particles: true,
  },
  completedPhases: [], // array of "level-phase" e.g. "1-1"
  unlockedCount: 1, // 1..20
};

export function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_STATE);
    const parsed = JSON.parse(raw);
    return {
      settings: { ...DEFAULT_STATE.settings, ...(parsed.settings || {}) },
      completedPhases: Array.isArray(parsed.completedPhases) ? parsed.completedPhases : [],
      unlockedCount: typeof parsed.unlockedCount === "number" ? Math.max(1, parsed.unlockedCount) : 1,
    };
  } catch {
    return structuredClone(DEFAULT_STATE);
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
  state.unlockedCount = 1;
  saveState(state);
}
