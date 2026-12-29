export class BackgroundRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.time = 0;
    this.rafId = null;
    this.particles = Array.from({ length: 36 }, () => ({
      t: Math.random(),
      lane: Math.floor(Math.random() * 3),
      speed: 0.08 + Math.random() * 0.08,
    }));
    this.resize();
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = window.innerWidth;
    this.height = window.innerHeight;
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
      this.draw(dt);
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

  draw(dt) {
    const { ctx, width, height, time } = this;
    ctx.clearRect(0, 0, width, height);

    // Subtle blueprint grid
    ctx.strokeStyle = "rgba(43, 196, 243, 0.05)";
    ctx.lineWidth = 1;
    const step = 48;
    for (let x = 0; x < width; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }
    for (let y = 0; y < height; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }

    // Animated background canals
    const lanes = [height * 0.25, height * 0.5, height * 0.78];
    lanes.forEach((y, idx) => {
      ctx.strokeStyle = "rgba(18, 52, 80, 0.75)";
      ctx.lineWidth = 18;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y + (idx === 1 ? 0 : idx === 0 ? 40 : -40));
      ctx.stroke();

      ctx.strokeStyle = "rgba(43, 196, 243, 0.16)";
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y + (idx === 1 ? 0 : idx === 0 ? 40 : -40));
      ctx.stroke();
    });

    // Flowing water particles
    this.particles.forEach((p) => {
      p.t = (p.t + dt * p.speed) % 1;
      const y0 = lanes[p.lane];
      const y1 = y0 + (p.lane === 1 ? 0 : p.lane === 0 ? 40 : -40);
      const x = p.t * width;
      const y = y0 + (y1 - y0) * p.t;
      ctx.fillStyle = "rgba(110, 226, 255, 0.45)";
      ctx.beginPath();
      ctx.arc(x, y, 2.5, 0, Math.PI * 2);
      ctx.fill();
    });

    // Subtle articulated pantograph silhouette
    const ax = width * 0.12;
    const ay = height * 0.72;
    const hx = width * 0.28 + Math.sin(time * 0.8) * 35;
    const hy = height * 0.62 + Math.cos(time * 0.8) * 20;
    const mx = (ax + hx) / 2;
    const my = (ay + hy) / 2 - 55;

    ctx.strokeStyle = "rgba(201, 151, 62, 0.18)";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(mx, my);
    ctx.lineTo(hx, hy);
    ctx.stroke();

    [
      [ax, ay],
      [mx, my],
      [hx, hy],
    ].forEach(([px, py]) => {
      ctx.fillStyle = "rgba(242, 201, 119, 0.24)";
      ctx.beginPath();
      ctx.arc(px, py, 6, 0, Math.PI * 2);
      ctx.fill();
    });
  }
}
