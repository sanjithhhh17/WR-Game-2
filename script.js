"use strict";

/**
 * Granary Aperture G0930 — Phase 01 Project Foundation & Architecture
 */

const CONFIG = Object.freeze({
  TITLE: "Granary Aperture G0930",
  LOGICAL_WIDTH: 1280,
  LOGICAL_HEIGHT: 720,
  MAX_DT: 0.05,
  PALETTE: Object.freeze({
    bgTop: "#17110b",
    bgBottom: "#261c12",
    stoneFrame: "#3d3024",
    brass: "#d6a55c",
    brassDim: "rgba(214, 165, 92, 0.35)",
    wheat: "#f2e6cf",
    amber: "#e59a3c",
    mutedText: "#b5a48b",
    glow: "rgba(229, 154, 60, 0.22)"
  }),
  APERTURE: Object.freeze({
    centerX: 640,
    centerY: 360,
    outerRadius: 180,
    bladeCount: 8
  })
});

const STAGES = Object.freeze({
  1: Object.freeze({
    id: 1,
    name: "Sunlit Threshing Hall",
    subtitle: "Stage 1 — Timber & Brass Aperture",
    apertureSpeed: 0.35,
    targetOpening: 0.65,
    hoppers: [
      { id: "barley", label: "Barley Chute", x: 320 },
      { id: "wheat", label: "Golden Wheat", x: 640 },
      { id: "rye", label: "Winter Rye", x: 960 }
    ]
  }),
  2: Object.freeze({
    id: 2,
    name: "Silo Vault of Gears",
    subtitle: "Stage 2 — Deep Millwork",
    apertureSpeed: 0.55,
    targetOpening: 0.45,
    hoppers: [
      { id: "spelt", label: "Spelt Silo", x: 280 },
      { id: "oats", label: "Runic Oats", x: 520 },
      { id: "millet", label: "Amber Millet", x: 760 },
      { id: "flax", label: "Flax Seed", x: 1000 }
    ]
  })
});

function createInitialGameState() {
  return {
    phase: "running",
    currentStageId: 1,
    elapsedTime: 0,
    deltaTime: 0,
    assetsLoaded: false,
    apertureAngle: 0,
    apertureOpening: 0.5,
    pointer: {
      x: CONFIG.LOGICAL_WIDTH / 2,
      y: CONFIG.LOGICAL_HEIGHT / 2,
      isDown: false,
      inside: false
    },
    keys: Object.create(null)
  };
}

class AssetLoader {
  constructor() {
    this.manifest = [];
    this.assets = new Map();
    this.loadedCount = 0;
  }

  registerImage(key, src) {
    this.manifest.push({ type: "image", key, src });
  }

  async loadAll() {
    if (this.manifest.length === 0) {
      return this.assets;
    }

    const tasks = this.manifest.map((item) => {
      if (item.type === "image") {
        return new Promise((resolve) => {
          const img = new Image();
          img.onload = () => {
            this.assets.set(item.key, img);
            this.loadedCount += 1;
            resolve();
          };
          img.onerror = () => {
            this.loadedCount += 1;
            resolve();
          };
          img.src = item.src;
        });
      }
      return Promise.resolve();
    });

    await Promise.all(tasks);
    return this.assets;
  }
}

class InputManager {
  constructor(canvas, state) {
    this.canvas = canvas;
    this.state = state;
    this.bindEvents();
  }

  toLogicalCoords(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const scaleX = CONFIG.LOGICAL_WIDTH / rect.width;
    const scaleY = CONFIG.LOGICAL_HEIGHT / rect.height;
    return {
      x: (clientX - rect.left) * scaleX,
      y: (clientY - rect.top) * scaleY
    };
  }

  bindEvents() {
    this.canvas.addEventListener("pointermove", (e) => {
      const pos = this.toLogicalCoords(e.clientX, e.clientY);
      this.state.pointer.x = pos.x;
      this.state.pointer.y = pos.y;
      this.state.pointer.inside = true;
    });

    this.canvas.addEventListener("pointerdown", (e) => {
      const pos = this.toLogicalCoords(e.clientX, e.clientY);
      this.state.pointer.x = pos.x;
      this.state.pointer.y = pos.y;
      this.state.pointer.isDown = true;
    });

    window.addEventListener("pointerup", () => {
      this.state.pointer.isDown = false;
    });

    this.canvas.addEventListener("pointerleave", () => {
      this.state.pointer.inside = false;
    });

    window.addEventListener("keydown", (e) => {
      this.state.keys[e.code] = true;
    });

    window.addEventListener("keyup", (e) => {
      this.state.keys[e.code] = false;
    });
  }
}

class GranaryScene {
  update(dt, state) {
    const stage = STAGES[state.currentStageId];
    state.apertureAngle += stage.apertureSpeed * dt;
  }

  render(ctx, state) {
    const w = CONFIG.LOGICAL_WIDTH;
    const h = CONFIG.LOGICAL_HEIGHT;
    const stage = STAGES[state.currentStageId];

    this.drawBackdrop(ctx, w, h);
    this.drawStoneArches(ctx, w, h);
    this.drawAperture(ctx, state);
    this.drawHeader(ctx, w, stage);
  }

  drawBackdrop(ctx, w, h) {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, CONFIG.PALETTE.bgTop);
    grad.addColorStop(1, CONFIG.PALETTE.bgBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    const radial = ctx.createRadialGradient(
      CONFIG.APERTURE.centerX,
      CONFIG.APERTURE.centerY,
      20,
      CONFIG.APERTURE.centerX,
      CONFIG.APERTURE.centerY,
      340
    );
    radial.addColorStop(0, CONFIG.PALETTE.glow);
    radial.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = radial;
    ctx.fillRect(0, 0, w, h);
  }

  drawStoneArches(ctx, w, h) {
    ctx.save();
    ctx.strokeStyle = CONFIG.PALETTE.stoneFrame;
    ctx.lineWidth = 3;
    ctx.strokeRect(24, 24, w - 48, h - 48);

    ctx.strokeStyle = CONFIG.PALETTE.brassDim;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(w / 2, 180, w * 0.42, Math.PI, 0);
    ctx.stroke();
    ctx.restore();
  }

  drawAperture(ctx, state) {
    const cx = CONFIG.APERTURE.centerX;
    const cy = CONFIG.APERTURE.centerY;
    const r = CONFIG.APERTURE.outerRadius;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(state.apertureAngle);

    ctx.strokeStyle = CONFIG.PALETTE.brass;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();

    const blades = CONFIG.APERTURE.bladeCount;
    ctx.strokeStyle = CONFIG.PALETTE.brassDim;
    ctx.lineWidth = 2;
    for (let i = 0; i < blades; i += 1) {
      const a = (i * Math.PI * 2) / blades;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      ctx.lineTo(Math.cos(a + 0.65) * (r * 0.45), Math.sin(a + 0.65) * (r * 0.45));
      ctx.stroke();
    }

    ctx.fillStyle = CONFIG.PALETTE.amber;
    ctx.beginPath();
    ctx.arc(0, 0, 12, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  drawHeader(ctx, w, stage) {
    ctx.save();
    ctx.textAlign = "center";
    ctx.fillStyle = CONFIG.PALETTE.wheat;
    ctx.font = "600 24px Georgia, serif";
    ctx.fillText(CONFIG.TITLE, w / 2, 62);

    ctx.fillStyle = CONFIG.PALETTE.mutedText;
    ctx.font = "14px Georgia, serif";
    ctx.fillText(`${stage.name} — ${stage.subtitle}`, w / 2, 86);
    ctx.restore();
  }
}

class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.state = createInitialGameState();
    this.assets = new AssetLoader();
    this.input = new InputManager(canvas, this.state);
    this.scene = new GranaryScene();
    this.lastTimestamp = 0;
    this.rafId = 0;
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const targetAspect = CONFIG.LOGICAL_WIDTH / CONFIG.LOGICAL_HEIGHT;
    const viewAspect = vw / vh;

    let displayWidth = vw;
    let displayHeight = vh;
    if (viewAspect > targetAspect) {
      displayWidth = vh * targetAspect;
    } else {
      displayHeight = vw / targetAspect;
    }

    this.canvas.style.width = `${Math.floor(displayWidth)}px`;
    this.canvas.style.height = `${Math.floor(displayHeight)}px`;
    this.canvas.width = Math.floor(CONFIG.LOGICAL_WIDTH * dpr);
    this.canvas.height = Math.floor(CONFIG.LOGICAL_HEIGHT * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  async start() {
    if (this.rafId) return;
    this.resize();
    window.addEventListener("resize", () => this.resize());

    await this.assets.loadAll();
    this.state.assetsLoaded = true;

    this.lastTimestamp = performance.now();
    const tick = (now) => {
      const rawDt = (now - this.lastTimestamp) / 1000;
      this.lastTimestamp = now;
      const dt = Math.min(Math.max(rawDt, 0), CONFIG.MAX_DT);

      this.update(dt);
      this.render();
      this.rafId = requestAnimationFrame(tick);
    };

    this.rafId = requestAnimationFrame(tick);
  }

  update(dt) {
    this.state.deltaTime = dt;
    this.state.elapsedTime += dt;
    this.scene.update(dt, this.state);
  }

  render() {
    this.scene.render(this.ctx, this.state);
  }
}

window.addEventListener("DOMContentLoaded", () => {
  const canvas = document.getElementById("game-canvas");
  if (!canvas) {
    return;
  }
  const game = new Game(canvas);
  game.start();
});
