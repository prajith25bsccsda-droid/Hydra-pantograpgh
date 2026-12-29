import { sound } from "./audio.js";

export class HydraGame {
  constructor(canvas, callbacks) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.callbacks = callbacks; // { onStatsChange, onWin }
    this.phase = null;
    this.moves = 0;
    this.won = false;
    this.started = false;
    this.paused = false;
    this.particlesEnabled = true;

    this.time = 0;
    this.rafId = null;
    this.hoverTarget = null;
    this.draggingPanto = false;
    this.controlKeys = new Set();
    this.controlFlash = 0;
    this.collisionFlash = 0;
    this.lastCollisionPoint = null;
    this.collisionCooldown = 0;
    this.timerRunning = false;
    this.timerExpired = false;
    this.setChallengeTimer(this._getChallengeTimeLimit());
    this.drawingEnabled = true;
    this.strokes = [];
    this.currentStroke = null;
    this.lastDrawingPoint = null;
    this.pantoTracePosition = null;
    this.pantoTraceTarget = null;
    this.shapeTemplate = "free";
    this.objective = null;
    this.objectiveDrawingComplete = false;
    this.objectiveHydraulicComplete = false;
    this.phaseCompletionCalled = false;
    this.objectiveEvalCooldown = 0;
    this.challengeFailureCooldown = 0;
    this.objectiveSuccessTimer = null;
    this.objectiveEvalCooldown = 0;
    this.challengeFailureCooldown = 0;
    this.movementSensitivity = 1;
    this.difficulty = "Medium";
    this.mousePreviousPoint = null;
    this.smoothPointerTarget = null;
    this.effectPulse = 0;
    this.effectType = null;
    this.effectParticles = [];
    this.score = 0;
    this.failedAttempts = 0;
    this.challengeAccuracy = 0;
    this.timerRunning = false;
    this.timerRemaining = 0;
    this.timerTotal = 0;
    this.timerExpired = false;

    this.flowNodes = new Set();
    this.flowEdges = new Set();
    this.pantoAnimT = 0; // 0..1 interpolation between panto positions
    this.pantoTargetT = 0;

    this.particles = Array.from({ length: 70 }, () => ({
      t: Math.random(),
      edgeIdx: 0,
      speed: 0.35 + Math.random() * 0.35,
    }));

    this._bindEvents();
    this.resize();
  }

  setParticlesEnabled(enabled) {
    this.particlesEnabled = enabled;
  }

  triggerEffect(type) {
    this.effectType = type;
    this.effectPulse = 1;
    this.effectParticles = [];
    if (type === "success" && this.particlesEnabled) {
      const center = this._getDrawingPointerPos();
      if (center) {
        for (let i = 0; i < 18; i += 1) {
          const angle = (Math.PI * 2 * i) / 18;
          const speed = 28 + (i % 4) * 12;
          this.effectParticles.push({
            x: center.x,
            y: center.y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            life: 1,
          });
        }
      }
    }
  }

  setDrawingEnabled(enabled) {
    this.drawingEnabled = Boolean(enabled);
    if (!enabled) {
      this._endStroke();
    }
  }

  clearDrawing() {
    this._endStroke();
    this.strokes = [];
  }

  undoDrawing() {
    this._endStroke();
    if (this.strokes.length > 0) {
      this.strokes.pop();
    }
  }

  setShapeTemplate(shape) {
    const allowed = [
      "free", "circle", "square", "rectangle", "triangle", "diamond",
      "zigzag", "cross", "spiral", "step", "star",
    ];
    this.shapeTemplate = allowed.includes(shape) ? shape : "free";
  }

  setMovementSensitivity(value) {
    const numeric = Number(value);
    this.movementSensitivity = Number.isFinite(numeric)
      ? Math.max(0.25, Math.min(1.5, numeric / 100))
      : 1;
  }

  setDifficulty(value) {
    this.difficulty = ["Easy", "Medium", "Hard"].includes(value) ? value : "Medium";
    if (this.phase) {
      this.setChallengeTimer(this._getChallengeTimeLimit());
    }
  }

  setChallengeTimer(seconds) {
    this.timerTotal = Math.max(1, Math.ceil(Number(seconds) || 60));
    this.timerRemaining = this.timerTotal;
    this.timerRunning = false;
    this.timerExpired = false;
    this.callbacks.onTimerChange?.({
      remaining: this.timerRemaining,
      total: this.timerTotal,
      running: false,
      expired: false,
    });
  }

  _notifyScoreChange() {
    this.callbacks.onScoreChange?.({
      score: this.score,
      failedAttempts: this.failedAttempts,
      accuracy: this.challengeAccuracy,
    });
  }

  _calculateChallengeScore(accuracy) {
    const difficultyBonus =
      this.objective?.difficulty === "Hard" ? 150 :
      this.objective?.difficulty === "Medium" ? 100 : 50;
    const accuracyPoints = Math.round(Math.max(0, Math.min(1, accuracy)) * 500);
    const timeRatio = this.timerTotal > 0
      ? Math.max(0, Math.min(1, this.timerRemaining / this.timerTotal))
      : 0;
    const timeBonus = Math.round(timeRatio * 250);
    const hydraulicBonus = this.objectiveHydraulicComplete ? 100 : 0;
    const movePenalty = Math.min(150, this.moves * 5);
    const failurePenalty = Math.min(300, this.failedAttempts * 75);
    const modeMultiplier =
      this.difficulty === "Hard" ? 1.35 :
      this.difficulty === "Easy" ? 0.85 : 1;
    return Math.max(0, Math.round(
      difficultyBonus + accuracyPoints + timeBonus +
      hydraulicBonus - movePenalty - failurePenalty
    ) * modeMultiplier);
  }

  _getChallengeTimeLimit() {
    const objectiveDifficulty = this.objective?.difficulty;
    const base =
      objectiveDifficulty === "Easy" ? 90 :
      objectiveDifficulty === "Hard" ? 45 : 60;
    if (this.difficulty === "Easy") return Math.ceil(base * 1.25);
    if (this.difficulty === "Hard") return Math.max(30, Math.ceil(base * 0.75));
    return base;
  }

  begin() {
    this.started = true;
    this.paused = false;
    if (!this.timerExpired) {
      this.timerRunning = true;
    }
    this.callbacks.onTimerChange?.({
      remaining: this.timerRemaining,
      total: this.timerTotal,
      running: this.timerRunning,
      expired: this.timerExpired,
    });
  }

  pause() {
    if (!this.started || this.won) return false;
    this.paused = true;
    this.timerRunning = false;
    this.draggingPanto = false;
    this.controlKeys.clear();
    this.mousePreviousPoint = null;
    this.callbacks.onTimerChange?.({
      remaining: this.timerRemaining,
      total: this.timerTotal,
      running: false,
      expired: false,
    });
    return true;
  }

  resume() {
    if (!this.started || this.won) return false;
    this.paused = false;
    if (!this.timerExpired) {
      this.timerRunning = true;
    }
    return true;
  }

  restart() {
    if (!this.originalPhase) return;
    const seconds = this._getChallengeTimeLimit();
    this.loadPhase(this.originalPhase);
    this.setChallengeTimer(seconds);
    this.begin();
  }

  loadPhase(phaseData) {
    this.phase = JSON.parse(JSON.stringify(phaseData));
    this.originalPhase = JSON.parse(JSON.stringify(phaseData));
    this.strokes = [];
    this.currentStroke = null;
    this.lastDrawingPoint = null;
    this.objective = phaseData.objective || null;
    this.shapeTemplate = this.objective?.shape || "free";
    this.timerRunning = false;
    this.timerExpired = false;
    this.setChallengeTimer(this._getChallengeTimeLimit());
    this.objectiveDrawingComplete = false;
    this.objectiveHydraulicComplete = false;
    this.phaseCompletionCalled = false;
    this.score = 0;
    this.failedAttempts = 0;
    this.challengeAccuracy = 0;
    this.moves = 0;
    this.won = false;
    this.started = false;
    this.paused = false;
    this.hoverTarget = null;
    this.draggingPanto = false;
    this.controlKeys.clear();
    this.collisionFlash = 0;
    this.lastCollisionPoint = null;
    this.collisionCooldown = 0;

    // Initialize gate animation states
    this.phase.edges.forEach((e) => {
      if (e.gate) {
        e.gate.animOpen = e.gate.open ? 1 : 0;
      }
    });

    if (this.phase.pantograph) {
      this.pantoAnimT = this.phase.pantograph.activeIndex;
      this.pantoTargetT = this.phase.pantograph.activeIndex;
      const p = this.phase.pantograph;
      const p0 = p.positions[0];
      const p1 = p.positions[1];
      this.pantoTracePosition = {
        x: (p0.x + (p1.x - p0.x) * this.pantoAnimT) * this.width,
        y: (p0.y + (p1.y - p0.y) * this.pantoAnimT) * this.height,
      };
      this.pantoTraceTarget = { ...this.pantoTracePosition };
      this._syncPantographGates();
    }

    this._recomputeFlow();
    this._notifyStats();
    this.start();
  }

  resize() {
    const parent = this.canvas.parentElement;
    if (!parent) return;
    const oldWidth = this.width || 0;
    const oldHeight = this.height || 0;
    const maxW = Math.max(320, parent.clientWidth - 24);
    const maxH = Math.max(240, parent.clientHeight - 24);
    const targetRatio = 16 / 10;

    let w = maxW;
    let h = w / targetRatio;
    if (h > maxH) {
      h = maxH;
      w = h * targetRatio;
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = Math.floor(w);
    this.height = Math.floor(h);
    if (oldWidth > 0 && oldHeight > 0 && this.strokes) {
      const scaleX = this.width / oldWidth;
      const scaleY = this.height / oldHeight;
      this.strokes.forEach((stroke) => {
        stroke.forEach((point) => {
          point.x = point.x * scaleX;
          point.y = point.y * scaleY;
        });
      });
      if (this.currentStroke) {
        this.currentStroke.forEach((point) => {
          point.x = point.x * scaleX;
          point.y = point.y * scaleY;
        });
      }
      if (this.pantoTracePosition) {
        this.pantoTracePosition.x *= scaleX;
        this.pantoTracePosition.y *= scaleY;
        this.pantoTraceTarget = { ...this.pantoTracePosition };
      }
    }
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;
    this.canvas.width = this.width * dpr;
    this.canvas.height = this.height * dpr;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  start() {
    if (this.rafId) return;
    let last = performance.now();
    const loop = (now) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      this.time += dt;
      this._update(dt);
      this._draw();
      this.rafId = requestAnimationFrame(loop);
    };
    this.rafId = requestAnimationFrame(loop);
  }

  stop() {
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  _bindEvents() {
    const getPos = (evt) => {
      const rect = this.canvas.getBoundingClientRect();
      const clientX = evt.touches ? evt.touches[0].clientX : evt.clientX;
      const clientY = evt.touches ? evt.touches[0].clientY : evt.clientY;
      return {
        x: clientX - rect.left,
        y: clientY - rect.top,
      };
    };

    this.canvas.addEventListener("pointerdown", (e) => {
      if (!this.phase || !this.started || this.paused || this.won) return;
      const pos = getPos(e);
      const hit = this._hitTest(pos.x, pos.y);
      if (!hit) return;

      if (hit.type === "panto") {
        this.draggingPanto = true;
        this._startStroke();
        this.mousePreviousPoint = pos;
        this.smoothPointerTarget = null;
        if (typeof hit.index === "number") {
          this.pantoTargetT = hit.index;
          this.pantoAnimT = hit.index;
          const notch = this.phase.pantograph.positions[hit.index];
          const target = this._clampTracePosition({
            x: notch.x * this.width,
            y: notch.y * this.height,
          });
          this.pantoTracePosition = target;
          this.pantoTraceTarget = { ...target };
          this._setPantographIndex(hit.index);
        }
        this.controlFlash = 1;
        try {
          this.canvas.setPointerCapture(e.pointerId);
        } catch {
          // Pointer capture is optional on older browsers.
        }
      } else if (hit.type === "gate") {
        this._toggleGate(hit.edge);
      }
    });

    window.addEventListener("pointerup", () => {
      this.draggingPanto = false;
      this.mousePreviousPoint = null;
      this.smoothPointerTarget = null;
      this._endStroke();
    });

    this.canvas.addEventListener("pointermove", (e) => {
      if (!this.phase || this.paused) return;
      const pos = getPos(e);
      if (this.draggingPanto && this.phase.pantograph) {
        let trace = pos;
        if (this.mousePreviousPoint) {
          const dx = pos.x - this.mousePreviousPoint.x;
          const dy = pos.y - this.mousePreviousPoint.y;
          const movementScale = 0.6 + this.movementSensitivity * 0.4;
          trace = {
            x: this.pantoTraceTarget
              ? this.pantoTraceTarget.x + dx * movementScale
              : pos.x,
            y: this.pantoTraceTarget
              ? this.pantoTraceTarget.y + dy * movementScale
              : pos.y,
          };
          const movement = Math.hypot(dx, dy);
          if (movement < 1.2) {
            trace = this.pantoTraceTarget || pos;
          }
        }
        trace = this._clampTracePosition(trace);
        if (this.smoothPointerTarget) {
          const mix = 0.55;
          trace = {
            x: this.smoothPointerTarget.x + (trace.x - this.smoothPointerTarget.x) * mix,
            y: this.smoothPointerTarget.y + (trace.y - this.smoothPointerTarget.y) * mix,
          };
        }
        this.smoothPointerTarget = trace;
        this.mousePreviousPoint = pos;
        this.pantoTraceTarget = this._validateMechanismTarget(trace);
        const geometry = this._getPantographGeometry();
        if (geometry) {
          const track = this.phase.pantograph.positions;
          const p0 = { x: track[0].x * this.width, y: track[0].y * this.height };
          const p1 = { x: track[1].x * this.width, y: track[1].y * this.height };
          const dx = p1.x - p0.x;
          const dy = p1.y - p0.y;
          const lengthSquared = dx * dx + dy * dy;
          this.pantoTargetT = lengthSquared
            ? Math.max(0, Math.min(1, ((trace.x - p0.x) * dx + (trace.y - p0.y) * dy) / lengthSquared))
            : 0;
          this._setPantographIndex(this.pantoTargetT >= 0.5 ? 1 : 0, false);
        }
        this.controlFlash = 1;
      }
      this.hoverTarget = this._hitTest(pos.x, pos.y);
      this.canvas.style.cursor = this.hoverTarget ? "pointer" : "default";
    });

    window.addEventListener("keydown", (e) => {
      if (!this.phase || !this.started || this.paused || this.won) return;
      if (!this.phase.pantograph) return;

      const controlKeys = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End", " "];
      if (!controlKeys.includes(e.key)) return;

      e.preventDefault();
      this.controlKeys.add(e.key);
      this.controlFlash = 1;
      if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)) {
        this._startStroke();
      }

      if (e.repeat && (e.key === " " || e.key === "Home" || e.key === "End")) {
        return;
      }

      if (e.key === "Home") {
        this.pantoTargetT = 0;
        const notch = this.phase.pantograph.positions[0];
        const target = this._clampTracePosition({
          x: notch.x * this.width,
          y: notch.y * this.height,
        });
        this.pantoTracePosition = target;
        this.pantoTraceTarget = { ...target };
        this._setPantographIndex(0);
      } else if (e.key === "End") {
        this.pantoTargetT = 1;
        const notch = this.phase.pantograph.positions[1];
        const target = this._clampTracePosition({
          x: notch.x * this.width,
          y: notch.y * this.height,
        });
        this.pantoTracePosition = target;
        this.pantoTraceTarget = { ...target };
        this._setPantographIndex(1);
      } else if (e.key === " ") {
        this._togglePantograph();
      }
    });

    window.addEventListener("keyup", (e) => {
      this.controlKeys.delete(e.key);
      const arrowStillHeld = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"]
        .some((key) => this.controlKeys.has(key));
      if (!arrowStillHeld) {
        this._endStroke();
      }
    });

    window.addEventListener("blur", () => {
      this.draggingPanto = false;
      this.controlKeys.clear();
      this._endStroke();
    });
  }

  _hitTest(mx, my) {
    // Check pantograph handle first
    if (this.phase.pantograph) {
      const hx = this._getPantoHandlePos().x;
      const hy = this._getPantoHandlePos().y;
      if (Math.hypot(mx - hx, my - hy) <= 24) {
        return { type: "panto" };
      }
      // Allow the tracing pointer to be grabbed from either target notch.
      for (let index = 0; index < this.phase.pantograph.positions.length; index += 1) {
        const notch = this.phase.pantograph.positions[index];
        if (Math.hypot(mx - notch.x * this.width, my - notch.y * this.height) <= 22) {
          return { type: "panto", index };
        }
      }
    }

    // Check sluice gates
    for (const edge of this.phase.edges) {
      if (!edge.gate) continue;
      const mid = this._getEdgeMidpoint(edge);
      if (Math.hypot(mx - mid.x, my - mid.y) <= 22) {
        return { type: "gate", edge };
      }
    }
    return null;
  }

  _toggleGate(edge) {
    if (edge.gate.linkedToPanto) {
      // Linked gates are controlled by the pantograph!
      this._togglePantograph();
      return;
    }
    edge.gate.open = !edge.gate.open;
    this.moves += 1;
    sound.playGateToggle(edge.gate.open);
    this._recomputeFlow();
    this._notifyStats();
    this._checkWin();
  }

  _togglePantograph() {
    if (!this.phase.pantograph) return;
    this._setPantographIndex(this.phase.pantograph.activeIndex === 0 ? 1 : 0);
  }

  _setPantographIndex(index, syncTarget = true) {
    if (!this.phase.pantograph) {
      return;
    }
    if (this.phase.pantograph.activeIndex === index) {
      if (syncTarget) {
        this.pantoTargetT = index;
      }
      return;
    }
    this.phase.pantograph.activeIndex = index;
    if (syncTarget) {
      this.pantoTargetT = index;
    }
    this.moves += 1;
    sound.playPantograph();
    this._syncPantographGates();
    this._recomputeFlow();
    this._notifyStats();
    this._checkWin();
  }

  _syncPantographGates() {
    const active = this.phase.pantograph.activeIndex === 1;
    this.phase.edges.forEach((edge) => {
      if (edge.gate && edge.gate.linkedToPanto) {
        edge.gate.open = edge.gate.invert ? !active : active;
      }
    });
  }

  _recomputeFlow() {
    this.flowNodes.clear();
    this.flowEdges.clear();

    const queue = [...this.phase.sources];
    this.phase.sources.forEach((s) => this.flowNodes.add(s));

    while (queue.length > 0) {
      const curr = queue.shift();
      for (const edge of this.phase.edges) {
        const isOpen = !edge.gate || edge.gate.open;
        if (!isOpen) continue;

        if (edge.from === curr) {
          this.flowEdges.add(edge.id);
          if (!this.flowNodes.has(edge.to)) {
            this.flowNodes.add(edge.to);
            queue.push(edge.to);
          }
        }
      }
    }
  }

  _notifyStats() {
    const filled = this.phase.basins.filter((b) => this.flowNodes.has(b)).length;
    this.callbacks.onStatsChange({
      moves: this.moves,
      filledBasins: filled,
      totalBasins: this.phase.basins.length,
    });
  }

  _getObjectiveGuideSamples() {
    const guide = this._getShapeGuide();
    if (!guide) return [];
    const samples = [];
    if (guide.type === "circle") {
      for (let i = 0; i < 64; i += 1) {
        const angle = (Math.PI * 2 * i) / 64;
        samples.push({
          x: guide.center.x + Math.cos(angle) * guide.radius,
          y: guide.center.y + Math.sin(angle) * guide.radius,
        });
      }
    } else if (guide.type === "triangle") {
      const corners = [...guide.points, guide.points[0]];
      for (let side = 0; side < 3; side += 1) {
        for (let i = 0; i < 16; i += 1) {
          const t = i / 15;
          samples.push({
            x: corners[side].x + (corners[side + 1].x - corners[side].x) * t,
            y: corners[side].y + (corners[side + 1].y - corners[side].y) * t,
          });
        }
      }
    } else if (guide.type === "path" || guide.type === "polygon") {
      const corners = guide.closed
        ? [...guide.points, guide.points[0]]
        : guide.points;
      for (let side = 0; side < corners.length - 1; side += 1) {
        for (let i = 0; i < 16; i += 1) {
          const t = i / 15;
          samples.push({
            x: corners[side].x + (corners[side + 1].x - corners[side].x) * t,
            y: corners[side].y + (corners[side + 1].y - corners[side].y) * t,
          });
        }
      }
    } else {
      const corners = [
        { x: guide.x, y: guide.y },
        { x: guide.x + guide.width, y: guide.y },
        { x: guide.x + guide.width, y: guide.y + guide.height },
        { x: guide.x, y: guide.y + guide.height },
        { x: guide.x, y: guide.y },
      ];
      for (let side = 0; side < 4; side += 1) {
        for (let i = 0; i < 16; i += 1) {
          const t = i / 15;
          samples.push({
            x: corners[side].x + (corners[side + 1].x - corners[side].x) * t,
            y: corners[side].y + (corners[side + 1].y - corners[side].y) * t,
          });
        }
      }
    }
    return samples;
  }

  _evaluateShapeObjective() {
    if (!this.objective || this.objectiveDrawingComplete) return;
    const strokePoints = [...this.strokes, this.currentStroke].flatMap(
      (stroke) => stroke || []
    );
    if (this.shapeTemplate !== this.objective.shape) {
      this.callbacks.onObjectiveChange?.({
        hydraulic: this.objectiveHydraulicComplete,
        drawing: false,
        progress: 0,
        shape: this.objective.shape,
      });
      if (strokePoints.length >= 8 && this.challengeFailureCooldown <= 0) {
        this.callbacks.onChallengeFailure?.({
          reason: `Select ${this.objective.shape} to match this challenge.`,
        });
        this.failedAttempts += 1;
        this.score = Math.max(0, this.score - 75);
        this._notifyScoreChange();
        this.challengeFailureCooldown = 1.5;
      }
      return;
    }

    if (strokePoints.length < 8) {
      this.callbacks.onObjectiveChange?.({
        hydraulic: this.objectiveHydraulicComplete,
        drawing: false,
        progress: 0,
        shape: this.objective.shape,
      });
      return;
    }

    const samples = this._getObjectiveGuideSamples();
    const modeTolerance =
      this.difficulty === "Easy" ? 1.25 :
      this.difficulty === "Hard" ? 0.72 : 1;
    const threshold = Math.max(12, Math.min(30,
      this.width * 0.032 * modeTolerance
    ));
    let covered = 0;
    for (const sample of samples) {
      let nearest = Infinity;
      for (const point of strokePoints) {
        const distance = Math.hypot(point.x - sample.x, point.y - sample.y);
        if (distance < nearest) nearest = distance;
        if (nearest <= threshold) break;
      }
      if (nearest <= threshold) covered += 1;
    }
    const progress = samples.length ? covered / samples.length : 0;
    this.challengeAccuracy = progress;
    const objectiveAccuracy = this.objective.accuracy || 0.72;
    const requiredAccuracy =
      this.difficulty === "Easy"
        ? Math.max(0.58, objectiveAccuracy - 0.10)
        : this.difficulty === "Hard"
          ? Math.min(0.96, objectiveAccuracy + 0.08)
          : objectiveAccuracy;
    if (progress >= requiredAccuracy) {
      this.objectiveDrawingComplete = true;
      this.score = this._calculateChallengeScore(progress);
      this._notifyScoreChange();
      this.callbacks.onObjectiveChange?.({
        hydraulic: this.objectiveHydraulicComplete,
        drawing: true,
        progress: 1,
        shape: this.objective.shape,
      });
      this.callbacks.onObjectiveComplete?.({
        type: "drawing",
        shape: this.objective.shape,
      });
      this._tryCompletePhase();
    } else {
      this.callbacks.onObjectiveChange?.({
        hydraulic: this.objectiveHydraulicComplete,
        drawing: false,
        progress,
        shape: this.objective.shape,
      });
      if (!this.currentStroke && strokePoints.length >= 8 &&
          this.challengeFailureCooldown <= 0) {
        this.callbacks.onChallengeFailure?.({
          reason: `Accuracy ${Math.round(progress * 100)}%. Aim for ${Math.round(requiredAccuracy * 100)}%.`,
        });
        this.challengeFailureCooldown = 1.5;
      }
    }
  }

  _tryCompletePhase() {
    if (this.phaseCompletionCalled) return;
    if (!this.objectiveHydraulicComplete || !this.objectiveDrawingComplete) return;
    this.phaseCompletionCalled = true;
    this.timerRunning = false;
    this.callbacks.onTimerChange?.({
      remaining: this.timerRemaining,
      total: this.timerTotal,
      running: false,
      expired: false,
    });
    this.won = true;
    sound.playWin();
    this.callbacks.onObjectiveComplete?.({
      type: "phase",
      shape: this.objective?.shape,
    });
    this.callbacks.onWin?.({ moves: this.moves });
  }

  _checkWin() {
    const allFilled = this.phase.basins.every((b) => this.flowNodes.has(b));
    if (allFilled && !this.won) {
      this.objectiveHydraulicComplete = true;
      this.callbacks.onObjectiveChange?.({
        hydraulic: true,
        drawing: this.objectiveDrawingComplete,
        progress: this.objectiveDrawingComplete ? 1 : 0,
        shape: this.objective?.shape,
      });
      this.callbacks.onObjectiveComplete?.({
        type: "hydraulic",
        shape: this.objective?.shape,
      });
      this._tryCompletePhase();
    }
  }

  _getNodePos(id) {
    const n = this.phase.nodes.find((node) => node.id === id);
    return { x: n.x * this.width, y: n.y * this.height };
  }

  _getEdgeMidpoint(edge) {
    const a = this._getNodePos(edge.from);
    const b = this._getNodePos(edge.to);
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  }

  _getPantoHandlePos() {
    if (this.pantoTracePosition) return this.pantoTracePosition;

    const p = this.phase.pantograph;
    const p0 = p.positions[0];
    const p1 = p.positions[1];
    return {
      x: (p0.x + (p1.x - p0.x) * this.pantoAnimT) * this.width,
      y: (p0.y + (p1.y - p0.y) * this.pantoAnimT) * this.height,
    };
  }

  _getDrawingPointerPos() {
    const geometry = this._getPantographGeometry();
    return geometry ? geometry.drawing : null;
  }

  _getShapeGuide() {
    if (!this.phase || this.shapeTemplate === "free") return null;
    const center = {
      x: this.width * 0.68,
      y: this.height * 0.47,
    };
    const complexityScale =
      this.difficulty === "Easy" ? 1.12 :
      this.difficulty === "Hard" ? 0.82 : 1;
    const scale = Math.min(this.width, this.height) * complexityScale;
    if (this.shapeTemplate === "circle") {
      return {
        type: "circle",
        center,
        radius: scale * 0.15,
      };
    }
    if (this.shapeTemplate === "square") {
      const size = scale * 0.26;
      return {
        type: "square",
        x: center.x - size * 0.5,
        y: center.y - size * 0.5,
        width: size,
        height: size,
      };
    }
    if (this.shapeTemplate === "rectangle") {
      const width = scale * 0.38;
      const height = scale * 0.22;
      return {
        type: "rectangle",
        x: center.x - width * 0.5,
        y: center.y - height * 0.5,
        width,
        height,
      };
    }
    if (this.shapeTemplate === "triangle") {
      const size = scale * 0.28;
      return {
        type: "triangle",
        center,
        radius: size * 0.58,
        points: [
          { x: center.x, y: center.y - size * 0.58 },
          { x: center.x - size * 0.58, y: center.y + size * 0.42 },
          { x: center.x + size * 0.58, y: center.y + size * 0.42 },
        ],
      };
    }
    if (this.shapeTemplate === "diamond") {
      const size = scale * 0.22;
      return {
        type: "path",
        closed: true,
        center,
        points: [
          { x: center.x, y: center.y - size },
          { x: center.x + size, y: center.y },
          { x: center.x, y: center.y + size },
          { x: center.x - size, y: center.y },
        ],
      };
    }
    if (this.shapeTemplate === "zigzag") {
      const width = scale * 0.34;
      const height = scale * 0.22;
      const points = [];
      for (let i = 0; i <= 6; i += 1) {
        points.push({
          x: center.x - width * 0.5 + (width * i) / 6,
          y: center.y + (i % 2 === 0 ? -height * 0.5 : height * 0.5),
        });
      }
      return { type: "path", closed: false, center, points };
    }
    if (this.shapeTemplate === "cross") {
      const size = scale * 0.24;
      const thickness = size * 0.28;
      return {
        type: "polygon",
        closed: true,
        center,
        points: [
          { x: center.x - thickness, y: center.y - size },
          { x: center.x + thickness, y: center.y - size },
          { x: center.x + thickness, y: center.y - thickness },
          { x: center.x + size, y: center.y - thickness },
          { x: center.x + size, y: center.y + thickness },
          { x: center.x + thickness, y: center.y + thickness },
          { x: center.x + thickness, y: center.y + size },
          { x: center.x - thickness, y: center.y + size },
          { x: center.x - thickness, y: center.y + thickness },
          { x: center.x - size, y: center.y + thickness },
          { x: center.x - size, y: center.y - thickness },
          { x: center.x - thickness, y: center.y - thickness },
        ],
      };
    }
    if (this.shapeTemplate === "spiral") {
      const points = [];
      const turns = 2.5;
      const outerRadius = scale * 0.18;
      for (let i = 0; i <= 90; i += 1) {
        const t = i / 90;
        const angle = t * Math.PI * 2 * turns;
        const radius = outerRadius * (1 - t);
        points.push({
          x: center.x + Math.cos(angle) * radius,
          y: center.y + Math.sin(angle) * radius,
        });
      }
      return { type: "path", closed: false, center, points };
    }
    if (this.shapeTemplate === "step") {
      const width = scale * 0.32;
      const height = scale * 0.24;
      return {
        type: "path",
        closed: false,
        center,
        points: [
          { x: center.x - width * 0.5, y: center.y + height * 0.5 },
          { x: center.x - width * 0.5 + width * 0.2, y: center.y + height * 0.5 },
          { x: center.x - width * 0.5 + width * 0.2, y: center.y + height * 0.16 },
          { x: center.x - width * 0.5 + width * 0.4, y: center.y + height * 0.16 },
          { x: center.x - width * 0.5 + width * 0.4, y: center.y - height * 0.16 },
          { x: center.x - width * 0.5 + width * 0.6, y: center.y - height * 0.16 },
          { x: center.x - width * 0.5 + width * 0.6, y: center.y - height * 0.5 },
          { x: center.x + width * 0.5, y: center.y - height * 0.5 },
        ],
      };
    }
    const size = scale * 0.24;
    const points = [];
    for (let i = 0; i < 10; i += 1) {
      const angle = -Math.PI / 2 + (Math.PI * 2 * i) / 10;
      const radius = i % 2 === 0 ? size : size * 0.42;
      points.push({
        x: center.x + Math.cos(angle) * radius,
        y: center.y + Math.sin(angle) * radius,
      });
    }
    return { type: "polygon", closed: true, center, points };
  }

  _pointToSegmentDistance(point, a, b) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const lengthSquared = dx * dx + dy * dy;
    if (!lengthSquared) return { distance: Math.hypot(point.x - a.x, point.y - a.y), point: a };
    const t = Math.max(
      0,
      Math.min(1, ((point.x - a.x) * dx + (point.y - a.y) * dy) / lengthSquared)
    );
    const projected = { x: a.x + dx * t, y: a.y + dy * t };
    return {
      distance: Math.hypot(point.x - projected.x, point.y - projected.y),
      point: projected,
    };
  }

  _snapToShapeGuide(point) {
    const guide = this._getShapeGuide();
    if (!guide) return point;

    if (guide.type === "circle") {
      const dx = point.x - guide.center.x;
      const dy = point.y - guide.center.y;
      const distance = Math.max(1, Math.hypot(dx, dy));
      return {
        x: guide.center.x + (dx / distance) * guide.radius,
        y: guide.center.y + (dy / distance) * guide.radius,
      };
    }

    let corners;
    if (guide.type === "triangle") {
      corners = [...guide.points, guide.points[0]];
    } else if (guide.type === "path" || guide.type === "polygon") {
      corners = guide.closed
        ? [...guide.points, guide.points[0]]
        : [...guide.points];
    } else {
      corners = [
        { x: guide.x, y: guide.y },
        { x: guide.x + guide.width, y: guide.y },
        { x: guide.x + guide.width, y: guide.y + guide.height },
        { x: guide.x, y: guide.y + guide.height },
        { x: guide.x, y: guide.y },
      ];
    }

    let nearest = null;
    for (let i = 0; i < corners.length - 1; i += 1) {
      const candidate = this._pointToSegmentDistance(point, corners[i], corners[i + 1]);
      if (!nearest || candidate.distance < nearest.distance) {
        nearest = candidate;
      }
    }
    return nearest ? nearest.point : point;
  }

  _clampTracePosition(point) {
    const geometry = this._getPantographGeometry();
    if (!geometry) return point;
    const fixed = geometry.fixed;
    const scale = 1.35;
    const margin = 34;
    const minX = fixed.x + (margin - fixed.x) / scale;
    const maxX = fixed.x + (this.width - margin - fixed.x) / scale;
    const minY = fixed.y + (margin - fixed.y) / scale;
    const maxY = fixed.y + (this.height - margin - fixed.y) / scale;
    return {
      x: Math.max(minX, Math.min(maxX, point.x)),
      y: Math.max(minY, Math.min(maxY, point.y)),
    };
  }

  _distanceToSegment(point, a, b) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const lengthSquared = dx * dx + dy * dy;
    if (lengthSquared === 0) {
      return Math.hypot(point.x - a.x, point.y - a.y);
    }
    const t = Math.max(
      0,
      Math.min(1, ((point.x - a.x) * dx + (point.y - a.y) * dy) / lengthSquared)
    );
    const projected = { x: a.x + dx * t, y: a.y + dy * t };
    return Math.hypot(point.x - projected.x, point.y - projected.y);
  }

  _segmentsIntersect(a, b, c, d) {
    const cross = (p, q, r) =>
      (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
    const abC = cross(a, b, c);
    const abD = cross(a, b, d);
    const cdA = cross(c, d, a);
    const cdB = cross(c, d, b);
    if (((abC > 0 && abD < 0) || (abC < 0 && abD > 0)) &&
        ((cdA > 0 && cdB < 0) || (cdA < 0 && cdB > 0))) {
      return true;
    }
    if (Math.abs(abC) < 0.001 && this._distanceToSegment(c, a, b) < 1) return true;
    if (Math.abs(abD) < 0.001 && this._distanceToSegment(d, a, b) < 1) return true;
    if (Math.abs(cdA) < 0.001 && this._distanceToSegment(a, c, d) < 1) return true;
    if (Math.abs(cdB) < 0.001 && this._distanceToSegment(b, c, d) < 1) return true;
    return false;
  }

  _pointInsideCircle(point, center, radius) {
    return Math.hypot(point.x - center.x, point.y - center.y) <= radius;
  }

  _triggerCollision(point) {
    this.lastCollisionPoint = point ? { x: point.x, y: point.y } : null;
    if (this.collisionCooldown <= 0) {
      this.collisionFlash = 1;
      this.collisionCooldown = 0.18;
      sound.playGateToggle(false);
    }
  }

  _validateMechanismTarget(candidate) {
    if (!this.phase?.pantograph) return candidate;
    const bounded = this._clampTracePosition(candidate);
    const before = this.pantoTracePosition || this._getPantoHandlePos();

    if (this._distanceToSegment(bounded, before, bounded) < 0.001) {
      return before;
    }

    const probe = {
      ...this.phase.pantograph,
      anchor: this.phase.pantograph.anchor,
    };
    const fixed = {
      x: probe.anchor.x * this.width,
      y: probe.anchor.y * this.height,
    };
    const dx = bounded.x - fixed.x;
    const dy = bounded.y - fixed.y;
    const distance = Math.max(1, Math.hypot(dx, dy));
    if (distance > this.width * 0.72 || distance > this.height * 0.72) {
      this._triggerCollision(bounded);
      return before;
    }

    const margin = 18;
    if (bounded.x < margin || bounded.x > this.width - margin ||
        bounded.y < margin || bounded.y > this.height - margin) {
      this._triggerCollision(bounded);
      return before;
    }

    const obstacleCircles = [];
    this.phase.nodes.forEach((node) => {
      if (this.phase.sources.includes(node.id) || this.phase.basins.includes(node.id)) {
        obstacleCircles.push({
          x: node.x * this.width,
          y: node.y * this.height,
          radius: 26,
        });
      }
    });

    const nx = -dy / distance;
    const ny = dx / distance;
    const spread = Math.max(12, Math.min(this.height * 0.075, this.width * 0.034));
    const drawingPoint = {
      x: fixed.x + dx * 1.35,
      y: fixed.y + dy * 1.35,
    };
    if (drawingPoint.x < 34 || drawingPoint.x > this.width - 34 ||
        drawingPoint.y < 34 || drawingPoint.y > this.height - 34) {
      this._triggerCollision(drawingPoint);
      return before;
    }
    for (const obstacle of obstacleCircles) {
      if (this._pointInsideCircle(drawingPoint, obstacle, obstacle.radius * 0.65)) {
        this._triggerCollision(drawingPoint);
        return before;
      }
    }
    const armSegments = [
      [fixed, { x: fixed.x + dx * 0.5 + nx * spread, y: fixed.y + dy * 0.5 + ny * spread }],
      [{ x: fixed.x + dx * 0.5 + nx * spread, y: fixed.y + dy * 0.5 + ny * spread },
       { x: bounded.x + nx * spread, y: bounded.y + ny * spread }],
      [fixed, { x: fixed.x + dx * 0.5 - nx * spread, y: fixed.y + dy * 0.5 - ny * spread }],
      [{ x: fixed.x + dx * 0.5 - nx * spread, y: fixed.y + dy * 0.5 - ny * spread },
       { x: bounded.x - nx * spread, y: bounded.y - ny * spread }],
    ];

    for (const [a, b] of armSegments) {
      for (const obstacle of obstacleCircles) {
        if (this._distanceToSegment(obstacle, a, b) <= obstacle.radius) {
          this._triggerCollision(bounded);
          return before;
        }
      }
    }

    return bounded;
  }

  _getPantographGeometry() {
    if (!this.phase?.pantograph) return null;
    const p = this.phase.pantograph;
    const fixed = { x: p.anchor.x * this.width, y: p.anchor.y * this.height };
    const tracing = this._getPantoHandlePos();
    const dx = tracing.x - fixed.x;
    const dy = tracing.y - fixed.y;
    const distance = Math.max(1, Math.hypot(dx, dy));
    const ux = dx / distance;
    const uy = dy / distance;
    const nx = -uy;
    const ny = ux;
    const scale = 1.35;
    const drawing = {
      x: Math.max(34, Math.min(this.width - 34, fixed.x + dx * scale)),
      y: Math.max(34, Math.min(this.height - 34, fixed.y + dy * scale)),
    };
    const spread = Math.max(12, Math.min(this.height * 0.075, this.width * 0.034));

    return {
      fixed,
      tracing,
      drawing,
      dx,
      dy,
      distance,
      ux,
      uy,
      nx,
      ny,
      spread,
      upperMiddle: {
        x: fixed.x + dx * 0.5 + nx * spread,
        y: fixed.y + dy * 0.5 + ny * spread,
      },
      lowerMiddle: {
        x: fixed.x + dx * 0.5 - nx * spread,
        y: fixed.y + dy * 0.5 - ny * spread,
      },
      upperTrace: { x: tracing.x + nx * spread, y: tracing.y + ny * spread },
      lowerTrace: { x: tracing.x - nx * spread, y: tracing.y - ny * spread },
      upperDrawing: { x: drawing.x + nx * spread, y: drawing.y + ny * spread },
      lowerDrawing: { x: drawing.x - nx * spread, y: drawing.y - ny * spread },
    };
  }

  _startStroke() {
    if (!this.drawingEnabled || !this.phase || this.paused || this.won) return;
    if (!this.currentStroke) {
      this.currentStroke = [];
      this.lastDrawingPoint = null;
    }
  }

  _endStroke() {
    if (this.currentStroke && this.currentStroke.length > 1) {
      this.strokes.push(this.currentStroke);
    }
    this.currentStroke = null;
    this.lastDrawingPoint = null;
    this._evaluateShapeObjective();
  }

  _sampleDrawingPointer() {
    if (!this.drawingEnabled || !this.currentStroke || this.paused || this.won) return;
    const rawPoint = this._getDrawingPointerPos();
    if (!rawPoint) return;
    const point = this._snapToShapeGuide(rawPoint);
    if (!point) return;

    if (this.lastDrawingPoint) {
      const distance = Math.hypot(
        point.x - this.lastDrawingPoint.x,
        point.y - this.lastDrawingPoint.y
      );
      if (distance < 1.2) return;
    }
    this.currentStroke.push(point);
    this.lastDrawingPoint = point;
    sound.playDrawing();
  }

  _update(dt) {
    if (!this.phase) return;
    if (this.effectPulse > 0) {
      this.effectPulse = Math.max(0, this.effectPulse - dt * 1.8);
    }
    this.effectParticles.forEach((particle) => {
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vy += 18 * dt;
      particle.life = Math.max(0, particle.life - dt * 1.35);
    });
    this.effectParticles = this.effectParticles.filter((particle) => particle.life > 0);
    if (this.timerRunning && !this.paused && !this.won && !this.phaseCompletionCalled) {
      const before = this.timerRemaining;
      this.timerRemaining = Math.max(0, this.timerRemaining - dt);
      if (Math.ceil(before) !== Math.ceil(this.timerRemaining) ||
          this.timerRemaining === 0) {
        this.callbacks.onTimerChange?.({
          remaining: this.timerRemaining,
          total: this.timerTotal,
          running: this.timerRunning,
          expired: this.timerRemaining === 0,
        });
      }
      if (this.timerRemaining <= 0) {
        this.timerRemaining = 0;
        this.timerRunning = false;
        this.timerExpired = true;
        this.callbacks.onTimerExpired?.();
      }
    }
    if (this.challengeFailureCooldown > 0) {
      this.challengeFailureCooldown = Math.max(0, this.challengeFailureCooldown - dt);
    }
    if (this.objectiveEvalCooldown > 0) {
      this.objectiveEvalCooldown = Math.max(0, this.objectiveEvalCooldown - dt);
    } else if (!this.objectiveDrawingComplete) {
      this.objectiveEvalCooldown = 0.12;
      this._evaluateShapeObjective();
    }
    if (this.collisionCooldown > 0) {
      this.collisionCooldown = Math.max(0, this.collisionCooldown - dt);
    }
    if (this.collisionFlash > 0) {
      this.collisionFlash = Math.max(0, this.collisionFlash - dt * 3.5);
    }
    if (this.paused) {
      this.controlKeys.clear();
      this.controlFlash = Math.max(0, this.controlFlash - dt * 4);
      return;
    }

    if (this.controlFlash > 0) {
      this.controlFlash = Math.max(0, this.controlFlash - dt * 2.5);
    }

    if (this.phase.pantograph && this.controlKeys.size > 0) {
      const speed = dt * 0.72 * this.movementSensitivity;
      if (!this.pantoTraceTarget) {
        this.pantoTraceTarget = { ...this._getPantoHandlePos() };
      }
      if (this.controlKeys.has("ArrowLeft")) {
        this.pantoTraceTarget.x -= speed * this.width * 0.22;
      }
      if (this.controlKeys.has("ArrowRight")) {
        this.pantoTraceTarget.x += speed * this.width * 0.22;
      }
      if (this.controlKeys.has("ArrowUp")) {
        this.pantoTraceTarget.y -= speed * this.height * 0.22;
      }
      if (this.controlKeys.has("ArrowDown")) {
        this.pantoTraceTarget.y += speed * this.height * 0.22;
      }
      sound.playMovement();
      this.pantoTraceTarget = this._validateMechanismTarget(
        this._clampTracePosition(this.pantoTraceTarget)
      );
      const track = this.phase.pantograph.positions;
      const p0 = { x: track[0].x * this.width, y: track[0].y * this.height };
      const p1 = { x: track[1].x * this.width, y: track[1].y * this.height };
      const tx = p1.x - p0.x;
      const ty = p1.y - p0.y;
      const trackLengthSquared = tx * tx + ty * ty;
      this.pantoTargetT = trackLengthSquared
        ? Math.max(0, Math.min(1,
          ((this.pantoTraceTarget.x - p0.x) * tx +
            (this.pantoTraceTarget.y - p0.y) * ty) / trackLengthSquared))
        : 0;
      this.controlFlash = 1;
      this._setPantographIndex(this.pantoTargetT >= 0.5 ? 1 : 0, false);
    }

    // Animate gate sliders
    this.phase.edges.forEach((e) => {
      if (e.gate) {
        const target = e.gate.open ? 1 : 0;
        e.gate.animOpen += (target - e.gate.animOpen) * Math.min(1, dt * 12);
      }
    });

    // Animate pantograph
    if (this.phase.pantograph) {
      this.pantoAnimT += (this.pantoTargetT - this.pantoAnimT) * Math.min(1, dt * 12);
      if (this.pantoTracePosition && this.pantoTraceTarget) {
        const traceEase = Math.min(1, dt * 12);
        this.pantoTracePosition.x +=
          (this.pantoTraceTarget.x - this.pantoTracePosition.x) * traceEase;
        this.pantoTracePosition.y +=
          (this.pantoTraceTarget.y - this.pantoTracePosition.y) * traceEase;
      }
      this._sampleDrawingPointer();
    }

    // Animate water particles
    this.particles.forEach((pt) => {
      pt.t = (pt.t + dt * pt.speed) % 1;
    });
  }

  _drawShapeGuide() {
    const guide = this._getShapeGuide();
    if (!guide) return;
    const ctx = this.ctx;
    ctx.save();
    ctx.setLineDash([8, 7]);
    ctx.strokeStyle = "rgba(117, 230, 255, 0.42)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    if (guide.type === "circle") {
      ctx.arc(guide.center.x, guide.center.y, guide.radius, 0, Math.PI * 2);
    } else if (guide.type === "triangle") {
      ctx.moveTo(guide.points[0].x, guide.points[0].y);
      guide.points.slice(1).forEach((point) => ctx.lineTo(point.x, point.y));
      ctx.closePath();
    } else if (guide.type === "path" || guide.type === "polygon") {
      ctx.moveTo(guide.points[0].x, guide.points[0].y);
      guide.points.slice(1).forEach((point) => ctx.lineTo(point.x, point.y));
      if (guide.closed) ctx.closePath();
    } else {
      ctx.roundRect(guide.x, guide.y, guide.width, guide.height, 8);
    }
    ctx.stroke();

    ctx.setLineDash([]);
    ctx.fillStyle = "rgba(117, 230, 255, 0.72)";
    ctx.font = "700 9px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";
    ctx.fillText(
      `${guide.type.toUpperCase()} TEMPLATE`,
      guide.center?.x || guide.x + guide.width * 0.5,
      (guide.center?.y || guide.y + guide.height * 0.5) -
        (guide.radius || Math.min(guide.width || 0, guide.height || 0) * 0.58)
    );
    ctx.restore();
  }

  _drawStrokes() {
    const ctx = this.ctx;
    const drawPath = (stroke) => {
      if (!stroke || stroke.length < 2) return;
      ctx.save();
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.strokeStyle = "rgba(117, 230, 255, 0.92)";
      ctx.lineWidth = 3;
      ctx.shadowColor = "rgba(43, 196, 243, 0.45)";
      ctx.shadowBlur = 5;
      ctx.beginPath();
      ctx.moveTo(stroke[0].x, stroke[0].y);
      ctx.globalAlpha = 0.82;
      for (let i = 1; i < stroke.length - 1; i += 1) {
        const midX = (stroke[i].x + stroke[i + 1].x) * 0.5;
        const midY = (stroke[i].y + stroke[i + 1].y) * 0.5;
        ctx.quadraticCurveTo(stroke[i].x, stroke[i].y, midX, midY);
      }
      const last = stroke[stroke.length - 1];
      ctx.lineTo(last.x, last.y);
      ctx.stroke();
      ctx.restore();
    };

    this.strokes.forEach(drawPath);
    drawPath(this.currentStroke);
  }

  _draw() {
    if (!this.phase) return;
    const { ctx, width, height } = this;
    ctx.clearRect(0, 0, width, height);

    if (this.effectPulse > 0) {
      const drawing = this._getDrawingPointerPos();
      if (drawing) {
        ctx.save();
        ctx.strokeStyle =
          this.effectType === "failure"
            ? `rgba(255, 110, 110, ${this.effectPulse})`
            : `rgba(110, 226, 255, ${this.effectPulse})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(drawing.x, drawing.y, 18 + (1 - this.effectPulse) * 26, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    this.effectParticles.forEach((particle) => {
      ctx.save();
      ctx.globalAlpha = particle.life;
      ctx.fillStyle = "#f2c977";
      ctx.beginPath();
      ctx.arc(particle.x, particle.y, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });

    if (this.collisionFlash > 0) {
      ctx.save();
      ctx.strokeStyle = `rgba(255, 90, 90, ${0.35 + this.collisionFlash * 0.65})`;
      ctx.lineWidth = 5;
      ctx.strokeRect(3, 3, width - 6, height - 6);
      ctx.restore();
    }

    // 1. Blueprint grid
    ctx.strokeStyle = "rgba(43, 196, 243, 0.06)";
    ctx.lineWidth = 1;
    const grid = 40;
    for (let x = 0; x < width; x += grid) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }
    for (let y = 0; y < height; y += grid) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }

    this._drawShapeGuide();
    this._drawStrokes();

    // 2. Pantograph linkage dashed control lines to linked gates
    if (this.phase.pantograph) {
      const handle = this._getPantoHandlePos();
      ctx.save();
      ctx.setLineDash([5, 6]);
      ctx.strokeStyle = "rgba(242, 201, 119, 0.28)";
      ctx.lineWidth = 1.5;
      this.phase.edges.forEach((edge) => {
        if (edge.gate && edge.gate.linkedToPanto) {
          const mid = this._getEdgeMidpoint(edge);
          ctx.beginPath();
          ctx.moveTo(handle.x, handle.y);
          ctx.lineTo(mid.x, mid.y);
          ctx.stroke();
        }
      });
      ctx.restore();
    }

    // 3. Draw Canals (outer stone/brass walls + inner water)
    this.phase.edges.forEach((edge) => {
      const a = this._getNodePos(edge.from);
      const b = this._getNodePos(edge.to);
      const isFlowing = this.flowEdges.has(edge.id);

      // Canal casing
      ctx.lineCap = "round";
      ctx.strokeStyle = "#162f46";
      ctx.lineWidth = 22;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();

      // Canal inner bed
      ctx.strokeStyle = isFlowing ? "rgba(43, 196, 243, 0.35)" : "#0b1926";
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();

      if (isFlowing) {
        ctx.strokeStyle = "#2bc4f3";
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
    });

    // 4. Water particles along flowing edges
    if (this.particlesEnabled) {
      const activeEdges = this.phase.edges.filter((e) => this.flowEdges.has(e.id));
      if (activeEdges.length > 0) {
        this.particles.forEach((pt, idx) => {
          const edge = activeEdges[idx % activeEdges.length];
          const a = this._getNodePos(edge.from);
          const b = this._getNodePos(edge.to);
          const x = a.x + (b.x - a.x) * pt.t;
          const y = a.y + (b.y - a.y) * pt.t;
          ctx.fillStyle = "rgba(180, 244, 255, 0.85)";
          ctx.beginPath();
          ctx.arc(x, y, 2.3, 0, Math.PI * 2);
          ctx.fill();
        });
      }
    }

    // 5. Draw Sluice Gates
    this.phase.edges.forEach((edge) => {
      if (!edge.gate) return;
      const a = this._getNodePos(edge.from);
      const b = this._getNodePos(edge.to);
      const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      const angle = Math.atan2(b.y - a.y, b.x - a.x);
      const isHovered = this.hoverTarget?.type === "gate" && this.hoverTarget.edge.id === edge.id;

      ctx.save();
      ctx.translate(mid.x, mid.y);
      ctx.rotate(angle);

      // Gate housing
      ctx.fillStyle = edge.gate.linkedToPanto ? "#3a2d14" : "#1c3347";
      ctx.strokeStyle = isHovered
        ? "#6ee2ff"
        : edge.gate.linkedToPanto
          ? "#f2c977"
          : "#c9973e";
      ctx.lineWidth = isHovered ? 3 : 2;
      ctx.beginPath();
      ctx.roundRect(-14, -18, 28, 36, 6);
      ctx.fill();
      ctx.stroke();

      // Sliding gate bar (slides open)
      const slide = edge.gate.animOpen * 12;
      ctx.fillStyle = edge.gate.open ? "#4cd98c" : "#e05a5a";
      ctx.fillRect(-4, -13 + slide, 8, 26 - slide * 1.4);

      // Linked indicator dot
      if (edge.gate.linkedToPanto) {
        ctx.fillStyle = "#f2c977";
        ctx.beginPath();
        ctx.arc(0, -24, 4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    });

    // 6. Draw Nodes (Sources, Junctions, Target Basins)
    this.phase.nodes.forEach((node) => {
      const pos = { x: node.x * width, y: node.y * height };
      const isSource = this.phase.sources.includes(node.id);
      const isBasin = this.phase.basins.includes(node.id);
      const isPowered = this.flowNodes.has(node.id);

      if (isSource) {
        ctx.fillStyle = "#0e3b56";
        ctx.strokeStyle = "#6ee2ff";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, 22, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = "#6ee2ff";
        ctx.font = "bold 12px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("SRC", pos.x, pos.y);
      } else if (isBasin) {
        // Rotating waterwheel when powered
        ctx.save();
        ctx.translate(pos.x, pos.y);
        if (isPowered) {
          ctx.rotate(this.time * 2.5);
        }
        ctx.strokeStyle = isPowered ? "#4cd98c" : "#c9973e";
        ctx.lineWidth = 3;
        for (let i = 0; i < 4; i++) {
          ctx.rotate(Math.PI / 4);
          ctx.beginPath();
          ctx.moveTo(-18, 0);
          ctx.lineTo(18, 0);
          ctx.stroke();
        }
        ctx.restore();

        ctx.fillStyle = isPowered ? "rgba(76, 217, 140, 0.25)" : "#122638";
        ctx.strokeStyle = isPowered ? "#4cd98c" : "#c9973e";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, 22, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.fillStyle = isPowered ? "#2bc4f3" : "#1c3347";
        ctx.strokeStyle = "#c9973e";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    });

    // 7. Draw Pantograph Mechanism
    if (this.phase.pantograph) {
      this._drawPantograph();
    }
  }

  _drawPantograph() {
    const { ctx, width, height } = this;
    const p = this.phase.pantograph;
    const geometry = this._getPantographGeometry();
    if (!geometry) return;
    const {
      fixed,
      tracing,
      upperMiddle,
      lowerMiddle,
      upperTrace,
      lowerTrace,
    } = geometry;
    const rawDrawing = geometry.drawing;
    const drawing = this._snapToShapeGuide(rawDrawing);
    const upperDrawing = {
      x: drawing.x + geometry.nx * geometry.spread,
      y: drawing.y + geometry.ny * geometry.spread,
    };
    const lowerDrawing = {
      x: drawing.x - geometry.nx * geometry.spread,
      y: drawing.y - geometry.ny * geometry.spread,
    };

    const drawRod = (from, to, highlighted = false) => {
      ctx.save();
      ctx.lineCap = "round";
      ctx.strokeStyle = "rgba(0, 0, 0, 0.38)";
      ctx.lineWidth = 13;
      ctx.beginPath();
      ctx.moveTo(from.x + 2, from.y + 3);
      ctx.lineTo(to.x + 2, to.y + 3);
      ctx.stroke();

      ctx.strokeStyle = highlighted ? "#e8bd67" : "#b17a32";
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.moveTo(from.x, from.y);
      ctx.lineTo(to.x, to.y);
      ctx.stroke();

      ctx.strokeStyle = "rgba(255, 237, 184, 0.72)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(from.x, from.y - 2);
      ctx.lineTo(to.x, to.y - 2);
      ctx.stroke();
      ctx.restore();
    };

    // The two rigid parallelogram frames
    drawRod(fixed, upperMiddle, true);
    drawRod(upperMiddle, upperTrace);
    drawRod(upperTrace, tracing);
    drawRod(fixed, lowerMiddle);
    drawRod(lowerMiddle, lowerTrace);
    drawRod(lowerTrace, tracing);
    drawRod(tracing, upperDrawing);
    drawRod(tracing, lowerDrawing);
    drawRod(upperDrawing, drawing, true);
    drawRod(lowerDrawing, drawing);
    drawRod(upperMiddle, lowerMiddle);
    drawRod(upperTrace, lowerTrace);

    const drawJoint = (point, radius = 7, active = false) => {
      ctx.save();
      ctx.fillStyle = "rgba(0, 0, 0, 0.42)";
      ctx.beginPath();
      ctx.arc(point.x + 2, point.y + 3, radius + 2, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = active ? "#75e6ff" : "#d8ad58";
      ctx.strokeStyle = "#fff0b7";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(point.x, point.y, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#513512";
      ctx.beginPath();
      ctx.arc(point.x, point.y, radius * 0.38, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    [upperMiddle, lowerMiddle, upperTrace, lowerTrace, tracing, upperDrawing, lowerDrawing].forEach((point) =>
      drawJoint(point)
    );

    // Fixed pivot pedestal
    ctx.save();
    ctx.fillStyle = "#20364a";
    ctx.strokeStyle = "#c9973e";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(fixed.x - 22, fixed.y + 12, 44, 16, 8);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    drawJoint(fixed, 10, true);

    // Movable tracing/notch track
    const p0 = { x: p.positions[0].x * width, y: p.positions[0].y * height };
    const p1 = { x: p.positions[1].x * width, y: p.positions[1].y * height };
    ctx.save();
    ctx.strokeStyle = "rgba(242, 201, 119, 0.42)";
    ctx.lineWidth = 7;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);
    ctx.stroke();
    ctx.restore();

    [p0, p1].forEach((point, index) => {
      ctx.save();
      ctx.fillStyle = p.activeIndex === index ? "#75e6ff" : "#153149";
      ctx.strokeStyle = "#f2c977";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(point.x, point.y, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    });

    // Tracing pointer handle
    const isHovered = this.hoverTarget?.type === "panto";
    if (this.collisionFlash > 0) {
      ctx.save();
      ctx.fillStyle = `rgba(255, 90, 90, ${0.12 + this.collisionFlash * 0.28})`;
      ctx.strokeStyle = `rgba(255, 120, 120, ${0.65 + this.collisionFlash * 0.35})`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(tracing.x, tracing.y, 26 + Math.sin(this.time * 12) * 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    if (isHovered || this.controlFlash > 0 || this.draggingPanto) {
      ctx.save();
      ctx.globalAlpha = 0.35 + this.controlFlash * 0.65;
      ctx.strokeStyle = "#75e6ff";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(tracing.x, tracing.y, 22 + Math.sin(this.time * 8) * 2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    ctx.save();
    ctx.fillStyle = isHovered ? "#f6d98b" : "#c9973e";
    ctx.strokeStyle = "#fff1b8";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(tracing.x, tracing.y, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#4d3513";
    ctx.beginPath();
    ctx.arc(tracing.x, tracing.y, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Drawing pointer and nib
    ctx.save();
    ctx.fillStyle = "#75e6ff";
    ctx.strokeStyle = "#dffaff";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(drawing.x, drawing.y - 13);
    ctx.lineTo(drawing.x - 10, drawing.y + 10);
    ctx.lineTo(drawing.x + 10, drawing.y + 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#1b5368";
    ctx.beginPath();
    ctx.arc(drawing.x, drawing.y - 1, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.font = "700 9px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillStyle = "#8ea7bd";
    ctx.fillText("FIXED PIVOT", fixed.x, fixed.y + 34);
    ctx.fillStyle = "#f2c977";
    ctx.fillText("TRACING", tracing.x, tracing.y + 20);
    ctx.fillStyle = "#75e6ff";
    ctx.fillText("DRAWING", drawing.x, drawing.y + 15);
    ctx.fillStyle = "rgba(232, 241, 248, 0.72)";
    ctx.font = "600 9px Segoe UI, sans-serif";
    ctx.fillText("DRAG POINTER  /  ARROW KEYS", width / 2, height - 14);
    ctx.restore();
  }
}
