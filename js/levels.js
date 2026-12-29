export const LEVEL_METADATA = [
  { id: 1, name: "I. Brass Aqueducts", subtitle: "Foundations of Sluice & Flow" },
  { id: 2, name: "II. Twin Sluiceworks", subtitle: "Pantograph Linkages" },
  { id: 3, name: "III. Pressure Locks", subtitle: "Multi-Basin Routing" },
  { id: 4, name: "IV. Grand Pantograph", subtitle: "Master Hydraulic Networks" },
  { id: 5, name: "V. Hydra Masterworks", subtitle: "Advanced Tracing Trials" },
];

function createPhase(level, phase, title, config) {
  const globalIndex = (level - 1) * 5 + phase;
  const challenges = [
    { shape: "circle", difficulty: "Easy", title: "Perfect the Circle", instruction: "Move smoothly around the complete circular guide." },
    { shape: "square", difficulty: "Easy", title: "Corner Control", instruction: "Trace each square edge and stop cleanly at every corner." },
    { shape: "triangle", difficulty: "Medium", title: "Three-Point Precision", instruction: "Connect all three triangle points without leaving gaps." },
    { shape: "rectangle", difficulty: "Medium", title: "Balanced Rectangle", instruction: "Trace both long and short edges evenly." },
    { shape: "diamond", difficulty: "Medium", title: "Diamond Alignment", instruction: "Follow the diamond guide through four exact corners." },
    { shape: "zigzag", difficulty: "Medium", title: "Zigzag Control", instruction: "Alternate smoothly across every zigzag point." },
    { shape: "cross", difficulty: "Hard", title: "Hydraulic Cross", instruction: "Trace the horizontal and vertical bars precisely." },
    { shape: "spiral", difficulty: "Hard", title: "Inward Spiral", instruction: "Follow the spiral from the outside toward the center." },
    { shape: "step", difficulty: "Hard", title: "Pressure Steps", instruction: "Trace each step in one continuous mechanical path." },
    { shape: "star", difficulty: "Hard", title: "Five-Point Star", instruction: "Trace the star continuously in one direction." },
    { shape: "circle", difficulty: "Medium", title: "Wide Arc Circuit", instruction: "Complete the circle while staying near the outer guide." },
    { shape: "square", difficulty: "Hard", title: "Square Micro-Corners", instruction: "Trace the square with precise changes at all corners." },
    { shape: "zigzag", difficulty: "Hard", title: "Dual-Zigzag Relay", instruction: "Maintain accurate spacing across alternating zigzag rows." },
    { shape: "triangle", difficulty: "Easy", title: "Triangle Basics", instruction: "Complete all three sides of the triangle guide." },
    { shape: "rectangle", difficulty: "Hard", title: "Narrow Rectangle", instruction: "Trace the narrow rectangle without crossing its edges." },
    { shape: "spiral", difficulty: "Medium", title: "Outer Spiral Sweep", instruction: "Trace a full clockwise spiral path." },
    { shape: "cross", difficulty: "Medium", title: "Cross Junction", instruction: "Pass through the center and complete both bars." },
    { shape: "step", difficulty: "Medium", title: "Ascending Locks", instruction: "Follow every rising step in the correct direction." },
    { shape: "diamond", difficulty: "Hard", title: "Rotated Diamond", instruction: "Complete the diamond with high corner accuracy." },
    { shape: "star", difficulty: "Hard", title: "Master Star Trace", instruction: "Complete the star with no missed points or breaks." },
  ];
  const challenge = config.objective?.challenge ||
    challenges[(globalIndex - 1) % challenges.length];
  const requiredShape = config.objective?.requiredShape || challenge.shape;
  const difficulty = config.objective?.difficulty || challenge.difficulty;
  const requiredAccuracy = difficulty === "Easy" ? 0.72 : difficulty === "Medium" ? 0.82 : 0.90;
  return {
    id: `${level}-${phase}`,
    globalIndex,
    level,
    phase,
    title,
    ...config,
    objective: {
      hydraulic: "Fill every hydraulic basin",
      shape: requiredShape,
      difficulty,
      accuracy: requiredAccuracy,
      title: config.objective?.title || challenge.title,
      description: config.objective?.description ||
        challenge.instruction,
    },
  };
}

export const PHASES = [
  // ================= LEVEL 1: BRASS AQUEDUCTS =================
  createPhase(1, 1, "First Sluice", {
    nodes: [
      { id: "S", x: 0.18, y: 0.5 },
      { id: "A", x: 0.5, y: 0.5 },
      { id: "B", x: 0.82, y: 0.5 },
    ],
    sources: ["S"],
    basins: ["B"],
    edges: [
      { id: "e1", from: "S", to: "A", gate: { open: false } },
      { id: "e2", from: "A", to: "B" },
    ],
  }),

  createPhase(1, 2, "The Fork", {
    nodes: [
      { id: "S", x: 0.18, y: 0.5 },
      { id: "J", x: 0.44, y: 0.5 },
      { id: "D", x: 0.76, y: 0.28 },
      { id: "B", x: 0.76, y: 0.72 },
    ],
    sources: ["S"],
    basins: ["B"],
    edges: [
      { id: "e1", from: "S", to: "J" },
      { id: "e2", from: "J", to: "D", gate: { open: true } },
      { id: "e3", from: "J", to: "B", gate: { open: false } },
    ],
  }),

  createPhase(1, 3, "Double Lock", {
    nodes: [
      { id: "S", x: 0.15, y: 0.5 },
      { id: "A", x: 0.38, y: 0.5 },
      { id: "C", x: 0.62, y: 0.5 },
      { id: "B", x: 0.85, y: 0.5 },
    ],
    sources: ["S"],
    basins: ["B"],
    edges: [
      { id: "e1", from: "S", to: "A", gate: { open: false } },
      { id: "e2", from: "A", to: "C", gate: { open: true } },
      { id: "e3", from: "C", to: "B", gate: { open: false } },
    ],
  }),

  createPhase(1, 4, "Twin Basins", {
    nodes: [
      { id: "S", x: 0.18, y: 0.5 },
      { id: "J", x: 0.45, y: 0.5 },
      { id: "B1", x: 0.78, y: 0.28 },
      { id: "B2", x: 0.78, y: 0.72 },
    ],
    sources: ["S"],
    basins: ["B1", "B2"],
    edges: [
      { id: "e1", from: "S", to: "J", gate: { open: false } },
      { id: "e2", from: "J", to: "B1", gate: { open: false } },
      { id: "e3", from: "J", to: "B2", gate: { open: true } },
    ],
  }),

  createPhase(1, 5, "Aqueduct Bridge", {
    nodes: [
      { id: "S", x: 0.16, y: 0.28 },
      { id: "A", x: 0.45, y: 0.28 },
      { id: "C", x: 0.45, y: 0.72 },
      { id: "D", x: 0.72, y: 0.5 },
      { id: "B1", x: 0.86, y: 0.28 },
      { id: "B2", x: 0.86, y: 0.72 },
    ],
    sources: ["S"],
    basins: ["B1", "B2"],
    edges: [
      { id: "e1", from: "S", to: "A" },
      { id: "e2", from: "A", to: "C", gate: { open: false } },
      { id: "e3", from: "A", to: "D", gate: { open: false } },
      { id: "e4", from: "C", to: "D" },
      { id: "e5", from: "D", to: "B1" },
      { id: "e6", from: "D", to: "B2", gate: { open: false } },
    ],
  }),

  // ================= LEVEL 2: TWIN SLUICEWORKS =================
  createPhase(2, 1, "The Pantograph Arm", {
    nodes: [
      { id: "S", x: 0.18, y: 0.35 },
      { id: "A", x: 0.5, y: 0.35 },
      { id: "B", x: 0.82, y: 0.35 },
    ],
    sources: ["S"],
    basins: ["B"],
    edges: [
      { id: "e1", from: "S", to: "A", gate: { open: false, linkedToPanto: true } },
      { id: "e2", from: "A", to: "B" },
    ],
    pantograph: {
      anchor: { x: 0.32, y: 0.78 },
      positions: [
        { x: 0.5, y: 0.78 },
        { x: 0.68, y: 0.64 },
      ],
      activeIndex: 0,
    },
  }),

  createPhase(2, 2, "Synchronized Gates", {
    nodes: [
      { id: "S", x: 0.16, y: 0.32 },
      { id: "J", x: 0.44, y: 0.32 },
      { id: "B1", x: 0.82, y: 0.22 },
      { id: "B2", x: 0.82, y: 0.48 },
    ],
    sources: ["S"],
    basins: ["B1", "B2"],
    edges: [
      { id: "e1", from: "S", to: "J" },
      { id: "e2", from: "J", to: "B1", gate: { open: false, linkedToPanto: true } },
      { id: "e3", from: "J", to: "B2", gate: { open: false, linkedToPanto: true } },
    ],
    pantograph: {
      anchor: { x: 0.25, y: 0.78 },
      positions: [
        { x: 0.44, y: 0.8 },
        { x: 0.62, y: 0.66 },
      ],
      activeIndex: 0,
    },
  }),

  createPhase(2, 3, "Counter-Linkage", {
    nodes: [
      { id: "S", x: 0.16, y: 0.34 },
      { id: "A", x: 0.42, y: 0.34 },
      { id: "C", x: 0.64, y: 0.22 },
      { id: "B", x: 0.84, y: 0.34 },
    ],
    sources: ["S"],
    basins: ["B"],
    edges: [
      { id: "e1", from: "S", to: "A", gate: { open: false, linkedToPanto: true } },
      { id: "e2", from: "A", to: "C", gate: { open: true, linkedToPanto: true, invert: true } },
      { id: "e3", from: "A", to: "B", gate: { open: false } },
    ],
    pantograph: {
      anchor: { x: 0.26, y: 0.78 },
      positions: [
        { x: 0.46, y: 0.78 },
        { x: 0.65, y: 0.65 },
      ],
      activeIndex: 0,
    },
  }),

  createPhase(2, 4, "Split Channel", {
    nodes: [
      { id: "S", x: 0.15, y: 0.32 },
      { id: "A", x: 0.38, y: 0.32 },
      { id: "C", x: 0.6, y: 0.2 },
      { id: "D", x: 0.6, y: 0.46 },
      { id: "B1", x: 0.84, y: 0.2 },
      { id: "B2", x: 0.84, y: 0.46 },
    ],
    sources: ["S"],
    basins: ["B1", "B2"],
    edges: [
      { id: "e1", from: "S", to: "A" },
      { id: "e2", from: "A", to: "C", gate: { open: false, linkedToPanto: true } },
      { id: "e3", from: "A", to: "D", gate: { open: false } },
      { id: "e4", from: "C", to: "B1" },
      { id: "e5", from: "D", to: "B2", gate: { open: false, linkedToPanto: true } },
    ],
    pantograph: {
      anchor: { x: 0.25, y: 0.8 },
      positions: [
        { x: 0.44, y: 0.8 },
        { x: 0.64, y: 0.68 },
      ],
      activeIndex: 0,
    },
  }),

  createPhase(2, 5, "Bypass Valve", {
    nodes: [
      { id: "S", x: 0.14, y: 0.34 },
      { id: "A", x: 0.36, y: 0.2 },
      { id: "C", x: 0.36, y: 0.48 },
      { id: "D", x: 0.62, y: 0.34 },
      { id: "B", x: 0.85, y: 0.34 },
    ],
    sources: ["S"],
    basins: ["B"],
    edges: [
      { id: "e1", from: "S", to: "A", gate: { open: false } },
      { id: "e2", from: "S", to: "C" },
      { id: "e3", from: "A", to: "D", gate: { open: false, linkedToPanto: true } },
      { id: "e4", from: "C", to: "D", gate: { open: true, linkedToPanto: true, invert: true } },
      { id: "e5", from: "D", to: "B", gate: { open: false, linkedToPanto: true } },
    ],
    pantograph: {
      anchor: { x: 0.28, y: 0.8 },
      positions: [
        { x: 0.48, y: 0.8 },
        { x: 0.68, y: 0.68 },
      ],
      activeIndex: 0,
    },
  }),

  // ================= LEVEL 3: PRESSURE LOCKS =================
  createPhase(3, 1, "Dual Reservoirs", {
    nodes: [
      { id: "S1", x: 0.16, y: 0.22 },
      { id: "S2", x: 0.16, y: 0.52 },
      { id: "M", x: 0.5, y: 0.37 },
      { id: "B1", x: 0.84, y: 0.22 },
      { id: "B2", x: 0.84, y: 0.52 },
    ],
    sources: ["S1", "S2"],
    basins: ["B1", "B2"],
    edges: [
      { id: "e1", from: "S1", to: "M", gate: { open: false } },
      { id: "e2", from: "S2", to: "M", gate: { open: false, linkedToPanto: true } },
      { id: "e3", from: "M", to: "B1", gate: { open: false, linkedToPanto: true } },
      { id: "e4", from: "M", to: "B2", gate: { open: false } },
    ],
    pantograph: {
      anchor: { x: 0.3, y: 0.8 },
      positions: [
        { x: 0.5, y: 0.8 },
        { x: 0.7, y: 0.68 },
      ],
      activeIndex: 0,
    },
  }),

  createPhase(3, 2, "Crossed Canals", {
    nodes: [
      { id: "S", x: 0.15, y: 0.36 },
      { id: "A", x: 0.38, y: 0.2 },
      { id: "C", x: 0.38, y: 0.52 },
      { id: "D", x: 0.62, y: 0.2 },
      { id: "E", x: 0.62, y: 0.52 },
      { id: "B1", x: 0.85, y: 0.2 },
      { id: "B2", x: 0.85, y: 0.52 },
    ],
    sources: ["S"],
    basins: ["B1", "B2"],
    edges: [
      { id: "e1", from: "S", to: "A" },
      { id: "e2", from: "S", to: "C", gate: { open: false } },
      { id: "e3", from: "A", to: "D", gate: { open: false, linkedToPanto: true } },
      { id: "e4", from: "C", to: "E", gate: { open: false, linkedToPanto: true } },
      { id: "e5", from: "D", to: "B1" },
      { id: "e6", from: "E", to: "B2" },
    ],
    pantograph: {
      anchor: { x: 0.28, y: 0.8 },
      positions: [
        { x: 0.48, y: 0.8 },
        { x: 0.68, y: 0.68 },
      ],
      activeIndex: 0,
    },
  }),

  createPhase(3, 3, "Three-Way Cascade", {
    nodes: [
      { id: "S", x: 0.15, y: 0.36 },
      { id: "J", x: 0.4, y: 0.36 },
      { id: "B1", x: 0.82, y: 0.16 },
      { id: "B2", x: 0.82, y: 0.36 },
      { id: "B3", x: 0.82, y: 0.56 },
    ],
    sources: ["S"],
    basins: ["B1", "B2", "B3"],
    edges: [
      { id: "e1", from: "S", to: "J", gate: { open: false } },
      { id: "e2", from: "J", to: "B1", gate: { open: false, linkedToPanto: true } },
      { id: "e3", from: "J", to: "B2", gate: { open: false } },
      { id: "e4", from: "J", to: "B3", gate: { open: false, linkedToPanto: true } },
    ],
    pantograph: {
      anchor: { x: 0.26, y: 0.8 },
      positions: [
        { x: 0.46, y: 0.8 },
        { x: 0.66, y: 0.68 },
      ],
      activeIndex: 0,
    },
  }),

  createPhase(3, 4, "The Weir", {
    nodes: [
      { id: "S", x: 0.14, y: 0.34 },
      { id: "A", x: 0.36, y: 0.34 },
      { id: "C", x: 0.56, y: 0.18 },
      { id: "D", x: 0.56, y: 0.5 },
      { id: "B1", x: 0.84, y: 0.24 },
      { id: "B2", x: 0.84, y: 0.48 },
    ],
    sources: ["S"],
    basins: ["B1", "B2"],
    edges: [
      { id: "e1", from: "S", to: "A", gate: { open: false } },
      { id: "e2", from: "A", to: "C" },
      { id: "e3", from: "A", to: "D", gate: { open: false, linkedToPanto: true } },
      { id: "e4", from: "C", to: "B1", gate: { open: false, linkedToPanto: true } },
      { id: "e5", from: "D", to: "B2" },
    ],
    pantograph: {
      anchor: { x: 0.28, y: 0.8 },
      positions: [
        { x: 0.48, y: 0.8 },
        { x: 0.68, y: 0.68 },
      ],
      activeIndex: 0,
    },
  }),

  createPhase(3, 5, "Pressure Manifold", {
    nodes: [
      { id: "S1", x: 0.14, y: 0.2 },
      { id: "S2", x: 0.14, y: 0.52 },
      { id: "A", x: 0.4, y: 0.2 },
      { id: "C", x: 0.4, y: 0.52 },
      { id: "M", x: 0.64, y: 0.36 },
      { id: "B1", x: 0.86, y: 0.22 },
      { id: "B2", x: 0.86, y: 0.5 },
    ],
    sources: ["S1", "S2"],
    basins: ["B1", "B2"],
    edges: [
      { id: "e1", from: "S1", to: "A", gate: { open: false } },
      { id: "e2", from: "S2", to: "C", gate: { open: false, linkedToPanto: true } },
      { id: "e3", from: "A", to: "M" },
      { id: "e4", from: "C", to: "M" },
      { id: "e5", from: "M", to: "B1", gate: { open: false, linkedToPanto: true } },
      { id: "e6", from: "M", to: "B2", gate: { open: false } },
    ],
    pantograph: {
      anchor: { x: 0.28, y: 0.8 },
      positions: [
        { x: 0.48, y: 0.8 },
        { x: 0.68, y: 0.68 },
      ],
      activeIndex: 0,
    },
  }),

  // ================= LEVEL 4: GRAND PANTOGRAPH =================
  createPhase(4, 1, "Harmonic Grid", {
    nodes: [
      { id: "S", x: 0.14, y: 0.36 },
      { id: "A", x: 0.36, y: 0.2 },
      { id: "C", x: 0.36, y: 0.52 },
      { id: "D", x: 0.6, y: 0.36 },
      { id: "B1", x: 0.84, y: 0.18 },
      { id: "B2", x: 0.84, y: 0.36 },
      { id: "B3", x: 0.84, y: 0.54 },
    ],
    sources: ["S"],
    basins: ["B1", "B2", "B3"],
    edges: [
      { id: "e1", from: "S", to: "A", gate: { open: false } },
      { id: "e2", from: "S", to: "C", gate: { open: false, linkedToPanto: true } },
      { id: "e3", from: "A", to: "D" },
      { id: "e4", from: "C", to: "D" },
      { id: "e5", from: "D", to: "B1", gate: { open: false, linkedToPanto: true } },
      { id: "e6", from: "D", to: "B2", gate: { open: false } },
      { id: "e7", from: "D", to: "B3", gate: { open: false, linkedToPanto: true } },
    ],
    pantograph: {
      anchor: { x: 0.28, y: 0.82 },
      positions: [
        { x: 0.48, y: 0.82 },
        { x: 0.68, y: 0.7 },
      ],
      activeIndex: 0,
    },
  }),

  createPhase(4, 2, "Clockwork Lock", {
    nodes: [
      { id: "S", x: 0.14, y: 0.34 },
      { id: "A", x: 0.34, y: 0.34 },
      { id: "C", x: 0.56, y: 0.18 },
      { id: "D", x: 0.56, y: 0.5 },
      { id: "B1", x: 0.84, y: 0.18 },
      { id: "B2", x: 0.84, y: 0.5 },
    ],
    sources: ["S"],
    basins: ["B1", "B2"],
    edges: [
      { id: "e1", from: "S", to: "A", gate: { open: false, linkedToPanto: true } },
      { id: "e2", from: "A", to: "C", gate: { open: false } },
      { id: "e3", from: "A", to: "D", gate: { open: false, linkedToPanto: true } },
      { id: "e4", from: "C", to: "B1", gate: { open: false, linkedToPanto: true } },
      { id: "e5", from: "D", to: "B2", gate: { open: false } },
    ],
    pantograph: {
      anchor: { x: 0.28, y: 0.82 },
      positions: [
        { x: 0.48, y: 0.82 },
        { x: 0.68, y: 0.7 },
      ],
      activeIndex: 0,
    },
  }),

  createPhase(4, 3, "Triple Confluence", {
    nodes: [
      { id: "S1", x: 0.14, y: 0.18 },
      { id: "S2", x: 0.14, y: 0.52 },
      { id: "A", x: 0.38, y: 0.35 },
      { id: "C", x: 0.6, y: 0.35 },
      { id: "B1", x: 0.84, y: 0.18 },
      { id: "B2", x: 0.84, y: 0.35 },
      { id: "B3", x: 0.84, y: 0.52 },
    ],
    sources: ["S1", "S2"],
    basins: ["B1", "B2", "B3"],
    edges: [
      { id: "e1", from: "S1", to: "A", gate: { open: false } },
      { id: "e2", from: "S2", to: "A", gate: { open: false, linkedToPanto: true } },
      { id: "e3", from: "A", to: "C", gate: { open: false, linkedToPanto: true } },
      { id: "e4", from: "C", to: "B1", gate: { open: false } },
      { id: "e5", from: "C", to: "B2", gate: { open: false, linkedToPanto: true } },
      { id: "e6", from: "C", to: "B3", gate: { open: false } },
    ],
    pantograph: {
      anchor: { x: 0.28, y: 0.82 },
      positions: [
        { x: 0.48, y: 0.82 },
        { x: 0.68, y: 0.7 },
      ],
      activeIndex: 0,
    },
  }),

  createPhase(4, 4, "Siphon Matrix", {
    nodes: [
      { id: "S", x: 0.14, y: 0.35 },
      { id: "A", x: 0.36, y: 0.18 },
      { id: "C", x: 0.36, y: 0.52 },
      { id: "D", x: 0.6, y: 0.18 },
      { id: "E", x: 0.6, y: 0.52 },
      { id: "B1", x: 0.85, y: 0.18 },
      { id: "B2", x: 0.85, y: 0.52 },
    ],
    sources: ["S"],
    basins: ["B1", "B2"],
    edges: [
      { id: "e1", from: "S", to: "A", gate: { open: false, linkedToPanto: true } },
      { id: "e2", from: "S", to: "C", gate: { open: false } },
      { id: "e3", from: "A", to: "D", gate: { open: false } },
      { id: "e4", from: "C", to: "E", gate: { open: false, linkedToPanto: true } },
      { id: "e5", from: "D", to: "B1", gate: { open: false, linkedToPanto: true } },
      { id: "e6", from: "E", to: "B2", gate: { open: false } },
    ],
    pantograph: {
      anchor: { x: 0.28, y: 0.82 },
      positions: [
        { x: 0.48, y: 0.82 },
        { x: 0.68, y: 0.7 },
      ],
      activeIndex: 0,
    },
  }),

  createPhase(4, 5, "The Hydra Finale", {
    nodes: [
      { id: "S1", x: 0.13, y: 0.2 },
      { id: "S2", x: 0.13, y: 0.5 },
      { id: "A", x: 0.36, y: 0.2 },
      { id: "C", x: 0.36, y: 0.5 },
      { id: "M", x: 0.58, y: 0.35 },
      { id: "B1", x: 0.85, y: 0.16 },
      { id: "B2", x: 0.85, y: 0.35 },
      { id: "B3", x: 0.85, y: 0.54 },
    ],
    sources: ["S1", "S2"],
    basins: ["B1", "B2", "B3"],
    edges: [
      { id: "e1", from: "S1", to: "A", gate: { open: false, linkedToPanto: true } },
      { id: "e2", from: "S2", to: "C", gate: { open: false } },
      { id: "e3", from: "A", to: "M", gate: { open: false } },
      { id: "e4", from: "C", to: "M", gate: { open: false, linkedToPanto: true } },
      { id: "e5", from: "M", to: "B1", gate: { open: false, linkedToPanto: true } },
      { id: "e6", from: "M", to: "B2", gate: { open: false } },
      { id: "e7", from: "M", to: "B3", gate: { open: false, linkedToPanto: true } },
    ],
    pantograph: {
      anchor: { x: 0.28, y: 0.82 },
      positions: [
        { x: 0.48, y: 0.82 },
        { x: 0.68, y: 0.7 },
      ],
      activeIndex: 0,
    },
  }),
  createPhase(5, 1, "Precision Relay", {
    nodes: [
      { id: "S", x: 0.14, y: 0.36 },
      { id: "A", x: 0.38, y: 0.36 },
      { id: "M", x: 0.61, y: 0.36 },
      { id: "B", x: 0.86, y: 0.36 },
    ],
    sources: ["S"],
    basins: ["B"],
    edges: [
      { id: "e1", from: "S", to: "A", gate: { open: false, linkedToPanto: true } },
      { id: "e2", from: "A", to: "M", gate: { open: false } },
      { id: "e3", from: "M", to: "B", gate: { open: false, linkedToPanto: true } },
    ],
    pantograph: {
      anchor: { x: 0.28, y: 0.82 },
      positions: [{ x: 0.48, y: 0.82 }, { x: 0.68, y: 0.68 }],
      activeIndex: 0,
    },
  }),
  createPhase(5, 2, "Twin Master Locks", {
    nodes: [
      { id: "S", x: 0.14, y: 0.34 },
      { id: "A", x: 0.38, y: 0.34 },
      { id: "B1", x: 0.84, y: 0.18 },
      { id: "B2", x: 0.84, y: 0.52 },
    ],
    sources: ["S"],
    basins: ["B1", "B2"],
    edges: [
      { id: "e1", from: "S", to: "A", gate: { open: false } },
      { id: "e2", from: "A", to: "B1", gate: { open: false, linkedToPanto: true } },
      { id: "e3", from: "A", to: "B2", gate: { open: false, linkedToPanto: true } },
    ],
    pantograph: {
      anchor: { x: 0.28, y: 0.82 },
      positions: [{ x: 0.48, y: 0.82 }, { x: 0.68, y: 0.68 }],
      activeIndex: 0,
    },
  }),
  createPhase(5, 3, "Tri-Channel Finale", {
    nodes: [
      { id: "S1", x: 0.14, y: 0.18 },
      { id: "S2", x: 0.14, y: 0.52 },
      { id: "M", x: 0.48, y: 0.35 },
      { id: "B1", x: 0.84, y: 0.16 },
      { id: "B2", x: 0.84, y: 0.35 },
      { id: "B3", x: 0.84, y: 0.54 },
    ],
    sources: ["S1", "S2"],
    basins: ["B1", "B2", "B3"],
    edges: [
      { id: "e1", from: "S1", to: "M", gate: { open: false } },
      { id: "e2", from: "S2", to: "M", gate: { open: false, linkedToPanto: true } },
      { id: "e3", from: "M", to: "B1", gate: { open: false, linkedToPanto: true } },
      { id: "e4", from: "M", to: "B2", gate: { open: false } },
      { id: "e5", from: "M", to: "B3", gate: { open: false, linkedToPanto: true } },
    ],
    pantograph: {
      anchor: { x: 0.28, y: 0.82 },
      positions: [{ x: 0.48, y: 0.82 }, { x: 0.68, y: 0.68 }],
      activeIndex: 0,
    },
  }),
  createPhase(5, 4, "Crossed Hydra Grid", {
    nodes: [
      { id: "S", x: 0.14, y: 0.36 },
      { id: "A", x: 0.36, y: 0.36 },
      { id: "C", x: 0.58, y: 0.18 },
      { id: "D", x: 0.58, y: 0.54 },
      { id: "B1", x: 0.84, y: 0.18 },
      { id: "B2", x: 0.84, y: 0.54 },
    ],
    sources: ["S"],
    basins: ["B1", "B2"],
    edges: [
      { id: "e1", from: "S", to: "A", gate: { open: false, linkedToPanto: true } },
      { id: "e2", from: "A", to: "C", gate: { open: false } },
      { id: "e3", from: "A", to: "D", gate: { open: false, linkedToPanto: true } },
      { id: "e4", from: "C", to: "B1", gate: { open: false } },
      { id: "e5", from: "D", to: "B2", gate: { open: false, linkedToPanto: true } },
    ],
    pantograph: {
      anchor: { x: 0.28, y: 0.82 },
      positions: [{ x: 0.48, y: 0.82 }, { x: 0.68, y: 0.68 }],
      activeIndex: 0,
    },
  }),
  createPhase(5, 5, "The Hydra Crown", {
    nodes: [
      { id: "S1", x: 0.13, y: 0.2 },
      { id: "S2", x: 0.13, y: 0.52 },
      { id: "M", x: 0.46, y: 0.36 },
      { id: "B1", x: 0.84, y: 0.16 },
      { id: "B2", x: 0.84, y: 0.36 },
      { id: "B3", x: 0.84, y: 0.56 },
    ],
    sources: ["S1", "S2"],
    basins: ["B1", "B2", "B3"],
    edges: [
      { id: "e1", from: "S1", to: "M", gate: { open: false, linkedToPanto: true } },
      { id: "e2", from: "S2", to: "M", gate: { open: false } },
      { id: "e3", from: "M", to: "B1", gate: { open: false, linkedToPanto: true } },
      { id: "e4", from: "M", to: "B2", gate: { open: false, linkedToPanto: true } },
      { id: "e5", from: "M", to: "B3", gate: { open: false } },
    ],
    pantograph: {
      anchor: { x: 0.28, y: 0.82 },
      positions: [{ x: 0.48, y: 0.82 }, { x: 0.68, y: 0.68 }],
      activeIndex: 0,
    },
  }),
];
