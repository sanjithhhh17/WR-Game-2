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
    bgTop: "#140f0a",
    bgMid: "#221810",
    bgBottom: "#2e2116",
    stoneFrame: "#3d3024",
    timber: "#4a3523",
    timberDark: "#2d1f14",
    brass: "#d6a55c",
    brassDark: "#876533",
    brassDim: "rgba(214, 165, 92, 0.35)",
    wheat: "#f2e6cf",
    amber: "#e59a3c",
    lanternGlow: "rgba(240, 175, 85, 0.18)",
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
    lightDuration: 80,
    apertureSpeed: 0.35,
    barrier: { enabled: false, cyclePeriod: 0, activeDuration: 0 },
    amberBarrier: { enabled: false, cyclePeriod: 0, activeDuration: 0 },
    cyanBarrier: { enabled: false, cyclePeriod: 0, activeDuration: 0 },
    targetOpening: 0.65,
    targets: [
      { id: "owl", name: "Gilded Owl", targetOpening: 0.65, targetAngle: 0.4, openTol: 0.07, angleTol: 0.22 },
      { id: "stag", name: "Harvest Stag", targetOpening: 0.42, targetAngle: 1.9, openTol: 0.07, angleTol: 0.22 }
    ],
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
    lightDuration: 65,
    apertureSpeed: 0.55,
    barrier: { enabled: true, cyclePeriod: 6.0, activeDuration: 2.2 },
    amberBarrier: { enabled: true, cyclePeriod: 8.0, activeDuration: 2.8 },
    cyanBarrier: { enabled: true, cyclePeriod: 7.5, activeDuration: 2.4 },
    targetOpening: 0.45,
    targets: [
      { id: "moth", name: "Millstone Moth", targetOpening: 0.45, targetAngle: 1.1, openTol: 0.06, angleTol: 0.18 },
      { id: "serpent", name: "Wheat Serpent", targetOpening: 0.72, targetAngle: 2.7, openTol: 0.06, angleTol: 0.18 }
    ],
    hoppers: [
      { id: "spelt", label: "Spelt Silo", x: 280, clogged: true },
      { id: "oats", label: "Runic Oats", x: 520, clogged: false },
      { id: "millet", label: "Amber Millet", x: 760, clogged: false },
      { id: "flax", label: "Flax Seed", x: 1000, clogged: true }
    ]
  })
});

function createInitialGameState() {
  return {
    phase: "menu",
    isPaused: false,
    currentStageId: 1,
    elapsedTime: 0,
    deltaTime: 0,
    assetsLoaded: false,
    apertureAngle: 0,
    apertureOpening: 0.35,
    desiredOpening: 0.35,
    apertureAligned: false,
    focusSharpness: 0,
    lightRemaining: STAGES[1].lightDuration,
    failReason: null,
    barrierState: "clear",
    barrierTimer: 0,
    amberState: "clear",
    amberTimer: 0,
    cyanState: "clear",
    cyanTimer: 0,
    currentTargetIndex: 0,
    framingStatus: "partial",
    captureProgress: 0,
    allTargetsCaptured: false,
    isDraggingAperture: false,
    hoveredAperture: false,
    hoveredControlId: null,
    pointer: {
      x: CONFIG.LOGICAL_WIDTH / 2,
      y: CONFIG.LOGICAL_HEIGHT / 2,
      isDown: false,
      inside: false
    },
    keys: Object.create(null)
  };
}

function resetStageState(state) {
  state.phase = "running";
  state.isPaused = false;
  state.apertureAngle = 0;
  state.apertureOpening = 0.35;
  state.desiredOpening = 0.35;
  state.apertureAligned = false;
  state.focusSharpness = 0;
  state.lightRemaining = STAGES[state.currentStageId].lightDuration;
  state.failReason = null;
  state.barrierState = "clear";
  state.barrierTimer = 0;
  state.amberState = "clear";
  state.amberTimer = 0;
  state.cyanState = "clear";
  state.cyanTimer = 0;
  state.currentTargetIndex = 0;
  state.framingStatus = "partial";
  state.captureProgress = 0;
  state.allTargetsCaptured = false;
  state.isDraggingAperture = false;
}

const HUD_CONTROLS = Object.freeze([
  { id: "close", label: "− Close", x: 370, y: 662, w: 96, h: 32 },
  { id: "open", label: "+ Open", x: 474, y: 662, w: 96, h: 32 },
  { id: "pause", label: "Pause (P)", x: 598, y: 662, w: 96, h: 32 },
  { id: "restart", label: "Restart (R)", x: 702, y: 662, w: 108, h: 32 },
  { id: "mute", label: "Mute (M)", x: 818, y: 662, w: 88, h: 32 }
]);

class SoundManager {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.volume = 0.3;
  }

  init() {
    if (this.ctx) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (AudioCtx) this.ctx = new AudioCtx();
  }

  toggleMute() {
    this.muted = !this.muted;
  }

  playTone(freq, duration = 0.12, type = "triangle", gainVal = 0.12) {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;
    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(gainVal * this.volume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + duration);
    } catch (_) {
      // Graceful fallback when audio is disabled
    }
  }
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
  constructor(canvas, state, sound) {
    this.canvas = canvas;
    this.state = state;
    this.sound = sound;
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

  getHoveredControl(x, y) {
    for (const ctrl of HUD_CONTROLS) {
      if (x >= ctrl.x && x <= ctrl.x + ctrl.w && y >= ctrl.y && y <= ctrl.y + ctrl.h) {
        return ctrl.id;
      }
    }
    return null;
  }

  triggerControl(id) {
    if (id === "close" && !this.state.isPaused) {
      this.state.desiredOpening = Math.max(0.08, this.state.desiredOpening - 0.05);
    } else if (id === "open" && !this.state.isPaused) {
      this.state.desiredOpening = Math.min(1.0, this.state.desiredOpening + 0.05);
    } else if (id === "pause") {
      this.state.isPaused = !this.state.isPaused;
    } else if (id === "restart") {
      resetStageState(this.state);
    } else if (id === "mute" && this.sound) {
      this.sound.toggleMute();
    }
  }

  bindEvents() {
    this.canvas.addEventListener("pointermove", (e) => {
      const pos = this.toLogicalCoords(e.clientX, e.clientY);
      this.state.pointer.x = pos.x;
      this.state.pointer.y = pos.y;
      this.state.pointer.inside = true;

      this.state.hoveredControlId = this.getHoveredControl(pos.x, pos.y);
      const dist = Math.hypot(pos.x - CONFIG.APERTURE.centerX, pos.y - CONFIG.APERTURE.centerY);
      this.state.hoveredAperture = !this.state.hoveredControlId && dist <= CONFIG.APERTURE.outerRadius + 24;

      if (this.state.isDraggingAperture && !this.state.isPaused) {
        const norm = Math.max(0.08, Math.min(1.0, dist / CONFIG.APERTURE.outerRadius));
        this.state.desiredOpening = norm;
      }
    });

    this.canvas.addEventListener("pointerdown", (e) => {
      const pos = this.toLogicalCoords(e.clientX, e.clientY);
      this.state.pointer.x = pos.x;
      this.state.pointer.y = pos.y;
      this.state.pointer.isDown = true;

      const ctrlId = this.getHoveredControl(pos.x, pos.y);
      if (ctrlId) {
        this.triggerControl(ctrlId);
        return;
      }

      if (this.state.isPaused) return;

      const dist = Math.hypot(pos.x - CONFIG.APERTURE.centerX, pos.y - CONFIG.APERTURE.centerY);
      if (dist <= CONFIG.APERTURE.outerRadius + 24) {
        this.state.isDraggingAperture = true;
        this.state.desiredOpening = Math.max(0.08, Math.min(1.0, dist / CONFIG.APERTURE.outerRadius));
      }
    });

    window.addEventListener("pointerup", () => {
      this.state.pointer.isDown = false;
      this.state.isDraggingAperture = false;
    });

    this.canvas.addEventListener("pointerleave", () => {
      this.state.pointer.inside = false;
      this.state.hoveredAperture = false;
      this.state.hoveredControlId = null;
    });

    window.addEventListener("keydown", (e) => {
      this.state.keys[e.code] = true;
      if (e.code === "KeyP" || e.code === "Escape") {
        this.state.isPaused = !this.state.isPaused;
      } else if (e.code === "KeyR") {
        resetStageState(this.state);
      } else if (e.code === "KeyN" && this.state.phase === "won" && this.state.currentStageId === 1) {
        this.state.currentStageId = 2;
        resetStageState(this.state);
      }
    });

    window.addEventListener("keyup", (e) => {
      this.state.keys[e.code] = false;
    });
  }
}

class GranaryScene {
  constructor() {
    this.motes = Array.from({ length: 28 }, (_, i) => ({
      x: (i * 197) % CONFIG.LOGICAL_WIDTH,
      y: (i * 113) % CONFIG.LOGICAL_HEIGHT,
      radius: 1.1 + (i % 3) * 0.6,
      speedY: 6 + (i % 5) * 2.5,
      phase: i * 0.8
    }));
  }

  update(dt, state) {
    if (state.isPaused || state.phase !== "running") return;
    const stage = STAGES[state.currentStageId];

    state.lightRemaining = Math.max(0, state.lightRemaining - dt);
    if (state.lightRemaining <= 0) {
      state.phase = "failed";
      state.failReason = "darkness";
      return;
    }

    if (stage.cyanBarrier.enabled) {
      state.cyanTimer = (state.cyanTimer + dt) % stage.cyanBarrier.cyclePeriod;
      const warnStart = stage.cyanBarrier.cyclePeriod - stage.cyanBarrier.activeDuration - 0.9;
      const activeStart = stage.cyanBarrier.cyclePeriod - stage.cyanBarrier.activeDuration;
      state.cyanState =
        state.cyanTimer >= activeStart ? "active" : state.cyanTimer >= warnStart ? "warning" : "clear";
    } else {
      state.cyanState = "clear";
    }

    const cyanDamp = state.cyanState === "active" ? 0.55 : 1.0;

    if (state.keys.ArrowUp || state.keys.KeyW) {
      state.desiredOpening = Math.min(1.0, state.desiredOpening + 0.55 * cyanDamp * dt);
    }
    if (state.keys.ArrowDown || state.keys.KeyS) {
      state.desiredOpening = Math.max(0.08, state.desiredOpening - 0.55 * cyanDamp * dt);
    }
    if (state.keys.ArrowLeft || state.keys.KeyA) {
      state.apertureAngle -= 1.2 * cyanDamp * dt;
    }
    if (state.keys.ArrowRight || state.keys.KeyD) {
      state.apertureAngle += 1.2 * cyanDamp * dt;
    }

    const smooth = Math.min(1, dt * 10);
    state.apertureOpening += (state.desiredOpening - state.apertureOpening) * smooth;

    if (stage.barrier.enabled) {
      state.barrierTimer = (state.barrierTimer + dt) % stage.barrier.cyclePeriod;
      const warnStart = stage.barrier.cyclePeriod - stage.barrier.activeDuration - 0.9;
      const activeStart = stage.barrier.cyclePeriod - stage.barrier.activeDuration;
      if (state.barrierTimer >= activeStart) {
        state.barrierState = "active";
      } else if (state.barrierTimer >= warnStart) {
        state.barrierState = "warning";
      } else {
        state.barrierState = "clear";
      }
    } else {
      state.barrierState = "clear";
    }

    if (stage.amberBarrier.enabled) {
      state.amberTimer = (state.amberTimer + dt) % stage.amberBarrier.cyclePeriod;
      const warnStart = stage.amberBarrier.cyclePeriod - stage.amberBarrier.activeDuration - 0.9;
      const activeStart = stage.amberBarrier.cyclePeriod - stage.amberBarrier.activeDuration;
      state.amberState =
        state.amberTimer >= activeStart ? "active" : state.amberTimer >= warnStart ? "warning" : "clear";
    } else {
      state.amberState = "clear";
    }

    const target = stage.targets[state.currentTargetIndex];
    if (target && !state.allTargetsCaptured) {
      const openDiff = Math.abs(state.apertureOpening - target.targetOpening);
      const rawAngle = ((state.apertureAngle - target.targetAngle) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
      const angleDiff = Math.abs(rawAngle > Math.PI ? rawAngle - Math.PI * 2 : rawAngle);
      const isFramed = openDiff <= target.openTol && angleDiff <= target.angleTol;
      const openScore = Math.max(0, 1 - openDiff / 0.35);
      const angleScore = Math.max(0, 1 - angleDiff / 1.2);
      state.focusSharpness = Math.round(((openScore + angleScore) * 0.5) * 100);

      state.apertureAligned = isFramed;
      if (isFramed && state.focusSharpness >= 85 && state.barrierState !== "active") {
        const amberRate = state.amberState === "active" ? 0.5 : 0.95;
        state.framingStatus = "framed";
        state.captureProgress = Math.min(1, state.captureProgress + dt * amberRate);
        if (state.captureProgress >= 1) {
          if (state.currentTargetIndex + 1 < stage.targets.length) {
            state.currentTargetIndex += 1;
            state.captureProgress = 0;
          } else {
            state.allTargetsCaptured = true;
            state.framingStatus = "captured";
            state.phase = "won";
          }
        }
      } else {
        state.framingStatus = state.apertureOpening < target.targetOpening - 0.15 ? "obscured" : "partial";
        state.captureProgress = Math.max(0, state.captureProgress - dt * 0.6);
      }
    }

    for (const m of this.motes) {
      m.y -= m.speedY * dt;
      m.x += Math.sin(state.elapsedTime * 0.7 + m.phase) * 7 * dt;
      if (m.y < -10) m.y = CONFIG.LOGICAL_HEIGHT + 10;
    }
  }

  render(ctx, state) {
    const w = CONFIG.LOGICAL_WIDTH;
    const h = CONFIG.LOGICAL_HEIGHT;
    const stage = STAGES[state.currentStageId];
    const t = state.elapsedTime;

    this.drawBackdrop(ctx, w, h);
    this.drawSiloSilhouettes(ctx, w, h);
    this.drawTimberAndChutes(ctx, w, h, t);
    this.drawAugerHoppers(ctx, w, h, stage);
    this.drawMotes(ctx);
    this.drawApertureLight(ctx, state);
    this.drawSilhouetteTarget(ctx, state, stage);
    this.drawAperture(ctx, state);
    this.drawRedBarrier(ctx, state);
    this.drawAmberBarrier(ctx, state);
    this.drawCyanBarrier(ctx, state);
    this.drawHeader(ctx, w, stage);
    this.drawTargetHUD(ctx, state, stage);
    this.drawLightHUD(ctx, w, state, stage);
    this.drawBarrierHUD(ctx, state, stage);
    this.drawControlsHUD(ctx, state);
    if (state.isPaused) {
      this.drawPauseOverlay(ctx, w, h);
    } else if (state.phase === "failed") {
      this.drawFailureOverlay(ctx, w, h);
    } else if (state.phase === "won") {
      this.drawWinOverlay(ctx, w, h, state);
    }
  }

  drawBackdrop(ctx, w, h) {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, CONFIG.PALETTE.bgTop);
    grad.addColorStop(0.55, CONFIG.PALETTE.bgMid);
    grad.addColorStop(1, CONFIG.PALETTE.bgBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Warm sunbeam shaft from upper granary window
    const beam = ctx.createLinearGradient(w * 0.25, 40, w * 0.55, h * 0.85);
    beam.addColorStop(0, "rgba(240, 185, 105, 0.09)");
    beam.addColorStop(1, "rgba(240, 185, 105, 0)");
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(w * 0.18, 40);
    ctx.lineTo(w * 0.36, 40);
    ctx.lineTo(w * 0.62, h - 40);
    ctx.lineTo(w * 0.36, h - 40);
    ctx.closePath();
    ctx.fill();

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

  drawSiloSilhouettes(ctx, w, h) {
    ctx.save();
    ctx.fillStyle = "rgba(24, 17, 11, 0.72)";
    // Left and right distant terraced silos
    const silos = [
      { x: 52, y: 180, width: 110, height: h - 220 },
      { x: 170, y: 240, width: 84, height: h - 280 },
      { x: w - 162, y: 180, width: 110, height: h - 220 },
      { x: w - 254, y: 240, width: 84, height: h - 280 }
    ];
    for (const s of silos) {
      ctx.fillRect(s.x, s.y, s.width, s.height);
      ctx.beginPath();
      ctx.arc(s.x + s.width / 2, s.y, s.width / 2, Math.PI, 0);
      ctx.fill();
    }
    ctx.restore();
  }

  drawTimberAndChutes(ctx, w, h, t) {
    ctx.save();
    // Outer stone & brass frame
    ctx.strokeStyle = CONFIG.PALETTE.stoneFrame;
    ctx.lineWidth = 3;
    ctx.strokeRect(24, 24, w - 48, h - 48);

    ctx.strokeStyle = CONFIG.PALETTE.brassDim;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(w / 2, 180, w * 0.42, Math.PI, 0);
    ctx.stroke();

    // Wooden terraced platforms
    ctx.fillStyle = CONFIG.PALETTE.timberDark;
    ctx.strokeStyle = CONFIG.PALETTE.timber;
    ctx.lineWidth = 2;
    ctx.fillRect(36, h - 76, w - 72, 34);
    ctx.strokeRect(36, h - 76, w - 72, 34);

    // Side grain chutes
    ctx.beginPath();
    ctx.moveTo(48, 220);
    ctx.lineTo(165, 340);
    ctx.lineTo(165, 365);
    ctx.lineTo(48, 245);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(w - 48, 220);
    ctx.lineTo(w - 165, 340);
    ctx.lineTo(w - 165, 365);
    ctx.lineTo(w - 48, 245);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Atmospheric lantern sconces
    const pulse = 0.85 + 0.15 * Math.sin(t * 2.2);
    for (const lx of [120, w - 120]) {
      const ly = 210;
      const g = ctx.createRadialGradient(lx, ly, 4, lx, ly, 90 * pulse);
      g.addColorStop(0, CONFIG.PALETTE.lanternGlow);
      g.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = g;
      ctx.fillRect(lx - 95, ly - 95, 190, 190);
    }
    ctx.restore();
  }

  drawAugerHoppers(ctx, w, h, stage) {
    ctx.save();
    stage.hoppers.forEach((hopper) => {
      const hx = hopper.x;
      const hy = h - 76;
      ctx.fillStyle = hopper.clogged ? "#4a221c" : CONFIG.PALETTE.timber;
      ctx.strokeStyle = hopper.clogged ? "#eb4444" : CONFIG.PALETTE.brassDark;
      ctx.lineWidth = hopper.clogged ? 2.2 : 1.5;
      ctx.beginPath();
      ctx.moveTo(hx - 26, hy - 34);
      ctx.lineTo(hx + 26, hy - 34);
      ctx.lineTo(hx + 14, hy);
      ctx.lineTo(hx - 14, hy);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      if (hopper.clogged) {
        ctx.fillStyle = "#ff7b7b";
        ctx.font = "600 10px Georgia, serif";
        ctx.textAlign = "center";
        ctx.fillText("CLOGGED", hx, hy - 40);
      }
    });
    ctx.restore();
  }

  drawMotes(ctx) {
    ctx.save();
    ctx.fillStyle = "rgba(242, 230, 207, 0.35)";
    for (const m of this.motes) {
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  drawApertureLight(ctx, state) {
    const cx = CONFIG.APERTURE.centerX;
    const cy = CONFIG.APERTURE.centerY;
    const lightR = CONFIG.APERTURE.outerRadius * Math.max(0.2, state.apertureOpening) * 0.95;
    const intensity = Math.min(0.45, 0.1 + state.apertureOpening * 0.35);

    ctx.save();
    const grad = ctx.createRadialGradient(cx, cy, 8, cx, cy, lightR);
    grad.addColorStop(0, `rgba(255, 226, 165, ${intensity.toFixed(2)})`);
    grad.addColorStop(0.7, `rgba(229, 154, 60, ${(intensity * 0.45).toFixed(2)})`);
    grad.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, lightR, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawSilhouetteTarget(ctx, state, stage) {
    const target = stage.targets[state.currentTargetIndex];
    if (!target) return;
    const cx = CONFIG.APERTURE.centerX;
    const cy = CONFIG.APERTURE.centerY;
    const size = CONFIG.APERTURE.outerRadius * target.targetOpening * 0.48;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(target.targetAngle);

    ctx.fillStyle = state.apertureAligned
      ? "rgba(126, 232, 250, 0.75)"
      : "rgba(229, 154, 60, 0.48)";
    ctx.strokeStyle = CONFIG.PALETTE.wheat;
    ctx.lineWidth = 1.5;

    // Stylized fantasy emblem silhouette
    ctx.beginPath();
    ctx.moveTo(0, -size);
    ctx.lineTo(size * 0.7, 0);
    ctx.lineTo(0, size * 0.85);
    ctx.lineTo(-size * 0.7, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.restore();
  }

  drawTargetHUD(ctx, state, stage) {
    const target = stage.targets[state.currentTargetIndex];
    if (!target) return;
    ctx.save();
    const x = 44;
    const y = 122;
    const w = 240;
    const h = 96;

    ctx.fillStyle = "rgba(20, 15, 10, 0.84)";
    ctx.strokeStyle = state.apertureAligned ? "#7ee8fa" : CONFIG.PALETTE.brassDim;
    ctx.lineWidth = 1.5;
    ctx.fillRect(x, y, w, h);
    ctx.strokeRect(x, y, w, h);

    ctx.textAlign = "left";
    ctx.fillStyle = CONFIG.PALETTE.wheat;
    ctx.font = "600 13px Georgia, serif";
    ctx.fillText(`Target ${state.currentTargetIndex + 1}/${stage.targets.length}: ${target.name}`, x + 12, y + 22);

    ctx.fillStyle = CONFIG.PALETTE.mutedText;
    ctx.font = "12px Georgia, serif";
    const focusLabel = state.focusSharpness >= 85 ? "FOCUSED" : state.focusSharpness >= 45 ? "PARTIAL" : "BLURRED";
    ctx.fillText(
      `Sharpness: ${state.focusSharpness}% (${focusLabel})`,
      x + 12,
      y + 44
    );

    ctx.fillStyle = "rgba(255, 255, 255, 0.08)";
    ctx.fillRect(x + 12, y + 60, w - 24, 12);
    ctx.fillStyle = state.apertureAligned ? "#7ee8fa" : CONFIG.PALETTE.amber;
    ctx.fillRect(x + 12, y + 60, (w - 24) * state.captureProgress, 12);
    ctx.restore();
  }

  drawAperture(ctx, state) {
    const cx = CONFIG.APERTURE.centerX;
    const cy = CONFIG.APERTURE.centerY;
    const r = CONFIG.APERTURE.outerRadius;
    const stage = STAGES[state.currentStageId];
    const innerR = r * state.apertureOpening * 0.78;
    const targetR = r * stage.targetOpening * 0.78;

    ctx.save();
    ctx.translate(cx, cy);

    // Target opening guide ring
    ctx.strokeStyle = state.apertureAligned ? "#7ee8fa" : "rgba(229, 154, 60, 0.45)";
    ctx.lineWidth = state.apertureAligned ? 2.5 : 1.5;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.arc(0, 0, targetR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.save();
    ctx.rotate(state.apertureAngle);

    // Outer brass housing
    ctx.strokeStyle = state.apertureAligned ? "#7ee8fa" : CONFIG.PALETTE.brass;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();

    // Iris shutter blades
    const blades = CONFIG.APERTURE.bladeCount;
    for (let i = 0; i < blades; i += 1) {
      const a1 = (i * Math.PI * 2) / blades;
      const a2 = a1 + (Math.PI * 2) / blades;
      ctx.fillStyle = "rgba(46, 33, 22, 0.86)";
      ctx.strokeStyle = CONFIG.PALETTE.brassDim;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a1) * r, Math.sin(a1) * r);
      ctx.lineTo(Math.cos(a2) * r, Math.sin(a2) * r);
      ctx.lineTo(Math.cos(a2 + 0.35) * innerR, Math.sin(a2 + 0.35) * innerR);
      ctx.lineTo(Math.cos(a1 + 0.35) * innerR, Math.sin(a1 + 0.35) * innerR);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();

    // Aperture opening readout
    ctx.fillStyle = state.apertureAligned ? "#7ee8fa" : CONFIG.PALETTE.wheat;
    ctx.font = "13px Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillText(
      `Aperture: ${Math.round(state.apertureOpening * 100)}% / Target: ${Math.round(stage.targetOpening * 100)}%  (W/S or Drag)`,
      0,
      r + 28
    );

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

  drawControlsHUD(ctx, state) {
    ctx.save();
    for (const ctrl of HUD_CONTROLS) {
      const hovered = state.hoveredControlId === ctrl.id;
      ctx.fillStyle = hovered ? "rgba(214, 165, 92, 0.25)" : "rgba(24, 17, 11, 0.85)";
      ctx.strokeStyle = hovered ? CONFIG.PALETTE.wheat : CONFIG.PALETTE.brassDim;
      ctx.lineWidth = 1.5;
      ctx.fillRect(ctrl.x, ctrl.y, ctrl.w, ctrl.h);
      ctx.strokeRect(ctrl.x, ctrl.y, ctrl.w, ctrl.h);

      ctx.fillStyle = CONFIG.PALETTE.wheat;
      ctx.font = "13px Georgia, serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const label = ctrl.id === "pause" && state.isPaused ? "Resume (P)" : ctrl.label;
      ctx.fillText(label, ctrl.x + ctrl.w / 2, ctrl.y + ctrl.h / 2);
    }
    ctx.restore();
  }

  drawCyanBarrier(ctx, state) {
    if (state.cyanState === "clear") return;
    const cx = CONFIG.APERTURE.centerX;
    const cy = CONFIG.APERTURE.centerY;
    const d = (CONFIG.APERTURE.outerRadius + 14) * 0.707;
    const isActive = state.cyanState === "active";

    ctx.save();
    ctx.strokeStyle = isActive ? "rgba(126, 232, 250, 0.85)" : "rgba(126, 232, 250, 0.45)";
    ctx.lineWidth = isActive ? 5 : 2;
    if (!isActive) ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(cx - d, cy - d);
    ctx.lineTo(cx + d, cy + d);
    ctx.stroke();
    ctx.restore();
  }

  drawAmberBarrier(ctx, state) {
    if (state.amberState === "clear") return;
    const cx = CONFIG.APERTURE.centerX;
    const cy = CONFIG.APERTURE.centerY;
    const r = CONFIG.APERTURE.outerRadius + 16;
    const isActive = state.amberState === "active";

    ctx.save();
    ctx.strokeStyle = isActive ? "rgba(229, 154, 60, 0.85)" : "rgba(229, 154, 60, 0.45)";
    ctx.lineWidth = isActive ? 5 : 2;
    if (!isActive) ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(cx, cy - r);
    ctx.lineTo(cx, cy + r);
    ctx.stroke();
    ctx.restore();
  }

  drawRedBarrier(ctx, state) {
    if (state.barrierState === "clear") return;
    const cx = CONFIG.APERTURE.centerX;
    const cy = CONFIG.APERTURE.centerY;
    const r = CONFIG.APERTURE.outerRadius + 16;
    const isActive = state.barrierState === "active";

    ctx.save();
    ctx.strokeStyle = isActive ? "rgba(235, 68, 68, 0.88)" : "rgba(235, 130, 68, 0.55)";
    ctx.lineWidth = isActive ? 6 : 2.5;
    if (!isActive) ctx.setLineDash([8, 8]);
    ctx.beginPath();
    ctx.moveTo(cx - r, cy);
    ctx.lineTo(cx + r, cy);
    ctx.stroke();
    ctx.restore();
  }

  drawBarrierHUD(ctx, state, stage) {
    ctx.save();
    const x = 44;
    const y = 228;
    const w = 240;
    const h = 44;
    const isActive = state.barrierState === "active";
    const isWarn = state.barrierState === "warning";

    ctx.fillStyle = "rgba(20, 15, 10, 0.84)";
    ctx.strokeStyle = isActive ? "#eb4444" : isWarn ? "#eb8244" : CONFIG.PALETTE.brassDim;
    ctx.lineWidth = 1.5;
    ctx.fillRect(x, y, w, h);
    ctx.strokeRect(x, y, w, h);

    ctx.textAlign = "left";
    ctx.fillStyle = isActive ? "#ff7b7b" : isWarn ? "#f0a868" : CONFIG.PALETTE.wheat;
    ctx.font = "600 12px Georgia, serif";
    const label = !stage.barrier.enabled
      ? "Barriers: INACTIVE"
      : state.barrierState !== "clear"
        ? `RED: ${state.barrierState.toUpperCase()} (Next: Cyan)`
        : state.amberState !== "clear"
          ? `AMBER: ${state.amberState.toUpperCase()} (Next: Red)`
          : `CYAN: ${state.cyanState.toUpperCase()} (Next: Amber)`;
    ctx.fillText(label, x + 12, y + 26);
    ctx.restore();
  }

  drawLightHUD(ctx, w, state, stage) {
    ctx.save();
    const boxW = 220;
    const boxH = 56;
    const x = w - boxW - 44;
    const y = 122;
    const secs = Math.ceil(state.lightRemaining);
    const mins = Math.floor(secs / 60);
    const rem = String(secs % 60).padStart(2, "0");
    const isCritical = secs <= 10;
    const isWarn = secs <= 25;

    ctx.fillStyle = "rgba(20, 15, 10, 0.84)";
    ctx.strokeStyle = isCritical ? "#e06d53" : isWarn ? "#e59a3c" : CONFIG.PALETTE.brassDim;
    ctx.lineWidth = 1.5;
    ctx.fillRect(x, y, boxW, boxH);
    ctx.strokeRect(x, y, boxW, boxH);

    ctx.textAlign = "left";
    ctx.fillStyle = isCritical ? "#f29e74" : isWarn ? "#f0c97a" : CONFIG.PALETTE.wheat;
    ctx.font = "600 13px Georgia, serif";
    ctx.fillText(`Fading Light: ${mins}:${rem}`, x + 12, y + 22);

    ctx.fillStyle = CONFIG.PALETTE.mutedText;
    ctx.font = "11px Georgia, serif";
    ctx.fillText(
      isCritical ? "CRITICAL: Light fading!" : isWarn ? "Warning: Dusk deepening" : `Window: ${stage.lightDuration}s`,
      x + 12,
      y + 42
    );
    ctx.restore();
  }

  drawWinOverlay(ctx, w, h, state) {
    ctx.save();
    ctx.fillStyle = "rgba(10, 18, 14, 0.78)";
    ctx.fillRect(0, 0, w, h);

    ctx.textAlign = "center";
    ctx.fillStyle = "#7ee8fa";
    ctx.font = "600 30px Georgia, serif";
    const isFinale = state.currentStageId === 2;
    ctx.fillText(
      isFinale ? "Granary Aperture G0930 — Mastered!" : "Stage Complete!",
      w / 2,
      h / 2 - 20
    );

    ctx.fillStyle = CONFIG.PALETTE.wheat;
    ctx.font = "15px Georgia, serif";
    ctx.fillText(`Light Remaining: ${Math.ceil(state.lightRemaining)}s`, w / 2, h / 2 + 14);

    ctx.fillStyle = CONFIG.PALETTE.mutedText;
    ctx.font = "14px Georgia, serif";
    ctx.fillText(
      isFinale ? "Press R to replay Stage 2" : "Press N for Stage 2  •  Press R to replay",
      w / 2,
      h / 2 + 46
    );
    ctx.restore();
  }

  drawFailureOverlay(ctx, w, h) {
    ctx.save();
    ctx.fillStyle = "rgba(16, 8, 6, 0.74)";
    ctx.fillRect(0, 0, w, h);

    ctx.textAlign = "center";
    ctx.fillStyle = "#f29e74";
    ctx.font = "600 30px Georgia, serif";
    ctx.fillText("Light Has Faded", w / 2, h / 2 - 10);

    ctx.fillStyle = CONFIG.PALETTE.wheat;
    ctx.font = "15px Georgia, serif";
    ctx.fillText("The granary fell into darkness before capture • Press R to restart", w / 2, h / 2 + 22);
    ctx.restore();
  }

  drawPauseOverlay(ctx, w, h) {
    ctx.save();
    ctx.fillStyle = "rgba(12, 9, 6, 0.65)";
    ctx.fillRect(0, 0, w, h);

    ctx.textAlign = "center";
    ctx.fillStyle = CONFIG.PALETTE.wheat;
    ctx.font = "600 30px Georgia, serif";
    ctx.fillText("Granary Paused", w / 2, h / 2 - 10);

    ctx.fillStyle = CONFIG.PALETTE.mutedText;
    ctx.font = "15px Georgia, serif";
    ctx.fillText("Press P or Esc to resume • Press R to restart", w / 2, h / 2 + 22);
    ctx.restore();
  }
}

class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.state = createInitialGameState();
    this.sound = new SoundManager();
    this.assets = new AssetLoader();
    this.input = new InputManager(canvas, this.state, this.sound);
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
    this.bindMenuUI();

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

  bindMenuUI() {
    const overlay = document.getElementById("ui-overlay");
    const menuPanel = document.getElementById("menu-panel");
    const stagePanel = document.getElementById("stage-panel");
    const guidePanel = document.getElementById("guide-panel");
    if (!overlay) return;

    const showPanel = (panel) => {
      [menuPanel, stagePanel, guidePanel].forEach((p) => p && p.classList.add("hidden"));
      if (panel) panel.classList.remove("hidden");
    };

    const startStage = (id) => {
      this.state.currentStageId = id;
      resetStageState(this.state);
      overlay.classList.remove("visible");
    };

    document.getElementById("btn-play")?.addEventListener("click", () => startStage(1));
    document.getElementById("btn-stages")?.addEventListener("click", () => showPanel(stagePanel));
    document.getElementById("btn-guide")?.addEventListener("click", () => showPanel(guidePanel));
    document.getElementById("btn-stg-1")?.addEventListener("click", () => startStage(1));
    document.getElementById("btn-stg-2")?.addEventListener("click", () => startStage(2));
    document.getElementById("btn-stg-back")?.addEventListener("click", () => showPanel(menuPanel));
    document.getElementById("btn-guide-back")?.addEventListener("click", () => showPanel(menuPanel));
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
