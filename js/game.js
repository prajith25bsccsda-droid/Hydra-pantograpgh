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
    this.particlesEnabled = true;

    this.time = 0;
    this.rafId = null;
    this.hoverTarget = null;
    this.draggingPanto = false;

    this.flowNodes = new Set();
    this.flowEdges = new Set();
    this.pantoAnimT = 0; // 0..1 interpolation between panto positions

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

  begin() {
    this.started = true;
  }

  loadPhase(phaseData) {
    this.phase = JSON.parse(JSON.stringify(phaseData));
    this.moves = 0;
    this.won = false;
    this.started = false;
    this.hoverTarget = null;
    this.draggingPanto = false;

    // Initialize gate animation states
    this.phase.edges.forEach((e) => {
      if (e.gate) {
        e.gate.animOpen = e.gate.open ? 1 : 0;
      }
    });

    if (this.phase.pantograph) {
      this.pantoAnimT = this.phase.pantograph.activeIndex;
      this._syncPantographGates();
    }

    this._recomputeFlow();
    this._notifyStats();
    this.start();
  }

  resize() {
    const parent = this.canvas.parentElement;
    if (!parent) return;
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
      if (!this.phase || !this.started || this.won) return;
      const pos = getPos(e);
      const hit = this._hitTest(pos.x, pos.y);
      if (!hit) return;

      if (hit.type === "panto") {
        this.draggingPanto = true;
        this._togglePantograph();
      } else if (hit.type === "gate") {
        this._toggleGate(hit.edge);
      }
    });

    window.addEventListener("pointerup", () => {
      this.draggingPanto = false;
    });

    this.canvas.addEventListener("pointermove", (e) => {
      if (!this.phase) return;
      const pos = getPos(e);
      this.hoverTarget = this._hitTest(pos.x, pos.y);
      this.canvas.style.cursor = this.hoverTarget ? "pointer" : "default";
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
      // Also allow clicking the target notch
      const otherIdx = this.phase.pantograph.activeIndex === 0 ? 1 : 0;
      const otherPos = this.phase.pantograph.positions[otherIdx];
      if (Math.hypot(mx - otherPos.x * this.width, my - otherPos.y * this.height) <= 20) {
        return { type: "panto" };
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
    this.phase.pantograph.activeIndex = this.phase.pantograph.activeIndex === 0 ? 1 : 0;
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

  _checkWin() {
    const allFilled = this.phase.basins.every((b) => this.flowNodes.has(b));
    if (allFilled && !this.won) {
      this.won = true;
      sound.playWin();
      setTimeout(() => {
        if (this.won) {
          this.callbacks.onWin({ moves: this.moves });
        }
      }, 450);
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
    const p = this.phase.pantograph;
    const p0 = p.positions[0];
    const p1 = p.positions[1];
    return {
      x: (p0.x + (p1.x - p0.x) * this.pantoAnimT) * this.width,
      y: (p0.y + (p1.y - p0.y) * this.pantoAnimT) * this.height,
    };
  }

  _update(dt) {
    if (!this.phase) return;

    // Animate gate sliders
    this.phase.edges.forEach((e) => {
      if (e.gate) {
        const target = e.gate.open ? 1 : 0;
        e.gate.animOpen += (target - e.gate.animOpen) * Math.min(1, dt * 12);
      }
    });

    // Animate pantograph
    if (this.phase.pantograph) {
      const target = this.phase.pantograph.activeIndex;
      this.pantoAnimT += (target - this.pantoAnimT) * Math.min(1, dt * 10);
    }

    // Animate water particles
    this.particles.forEach((pt) => {
      pt.t = (pt.t + dt * pt.speed) % 1;
    });
  }

  _draw() {
    if (!this.phase) return;
    const { ctx, width, height } = this;
    ctx.clearRect(0, 0, width, height);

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
    const anchor = { x: p.anchor.x * width, y: p.anchor.y * height };
    const handle = this._getPantoHandlePos();

    // Draw notch tracks
    const p0 = { x: p.positions[0].x * width, y: p.positions[0].y * height };
    const p1 = { x: p.positions[1].x * width, y: p.positions[1].y * height };
    ctx.strokeStyle = "rgba(242, 201, 119, 0.35)";
    ctx.lineWidth = 6;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);
    ctx.stroke();

    [p0, p1].forEach((pt, idx) => {
      ctx.fillStyle = p.activeIndex === idx ? "#4cd98c" : "#162f46";
      ctx.strokeStyle = "#f2c977";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });

    // Articulated scissor linkage arms
    const midX = (anchor.x + handle.x) / 2;
    const midY = (anchor.y + handle.y) / 2 - 38;

    ctx.strokeStyle = "#c9973e";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(anchor.x, anchor.y);
    ctx.lineTo(midX, midY);
    ctx.lineTo(handle.x, handle.y);
    ctx.stroke();

    // Anchor & elbow pivots
    [anchor, { x: midX, y: midY }].forEach((pt) => {
      ctx.fillStyle = "#7d591f";
      ctx.strokeStyle = "#f2c977";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });

    // Draggable/clickable brass handle
    const isHovered = this.hoverTarget?.type === "panto";
    ctx.fillStyle = isHovered ? "#f2c977" : "#c9973e";
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(handle.x, handle.y, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
}
