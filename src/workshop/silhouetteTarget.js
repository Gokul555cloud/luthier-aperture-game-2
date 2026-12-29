/* ==========================================================================
   Moving Silhouette Target — Aperture Viewing Motion & Capture Accuracy
   ========================================================================== */
window.LuthierGame = window.LuthierGame || {};

(function (LG) {
  const { Config } = LG;

  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  class SilhouetteTarget {
    constructor(machineId = 0) {
      this.machineId = machineId;
      this.active = false;
      this.captured = false;

      // Local position inside soundhole cavity (centered at 0,0)
      this.x = 0;
      this.y = 0;
      this.vx = 0;
      this.vy = 0;

      // Smooth motion choreography
      this.pattern = "drift"; // "drift" | "pendulum" | "orbit"
      this.phase = 0;
      this.speed = Config.TARGET_BASE_SPEED;
      this.ampX = 24;
      this.ampY = 10;

      // Subtle ghost trail behind moving silhouette
      this.trail = [];
      this._trailTimer = 0;

      // Capture / lock feedback state
      this.spatialAlign = 0; // 0..1 proximity to center capture reticle
      this.captureReady = false;
      this.lockPulse = 0;
      this.captureAnim = 0; // 1 -> 0 post-capture dissolve bloom
    }

    spawn(stage = 1, orderIndex = 0) {
      this.active = true;
      this.captured = false;
      this.captureAnim = 0;
      this.trail = [];
      this._trailTimer = 0;

      const patterns = stage <= 1
        ? ["drift", "pendulum"]
        : ["drift", "pendulum", "orbit"];
      this.pattern = patterns[(this.machineId + orderIndex) % patterns.length];

      // Gentle rhythmic speed scaling with stage
      const stageFactor = Math.min(1, (stage - 1) / 5);
      this.speed = Config.TARGET_BASE_SPEED + stageFactor * (Config.TARGET_MAX_SPEED - Config.TARGET_BASE_SPEED);
      this.speed *= 0.9 + (this.machineId * 0.08);

      // Start smoothly offset so motion reads immediately on spawn
      this.phase = (this.machineId * 1.35 + Math.random() * 0.9);
      this.ampX = 20 + stageFactor * 14;
      this.ampY = this.pattern === "orbit" ? (14 + stageFactor * 9) : (8 + stageFactor * 6);
      this._samplePosition();
    }

    clear() {
      this.active = false;
      this.captured = false;
      this.x = 0;
      this.y = 0;
      this.trail = [];
      this.spatialAlign = 0;
      this.captureReady = false;
      this.lockPulse = 0;
      this.captureAnim = 0;
    }

    markCaptured() {
      this.captured = true;
      this.captureReady = false;
      this.captureAnim = 1.0;
    }

    _samplePosition() {
      const p = this.phase;
      if (this.pattern === "drift") {
        // Gentle figure-8 sweep through center viewing reticle
        this.x = Math.sin(p) * this.ampX;
        this.y = Math.sin(p * 2) * (this.ampY * 0.65);
      } else if (this.pattern === "pendulum") {
        // Workshop pendulum arc passing through bottom-center sweet spot
        this.x = Math.sin(p) * this.ampX;
        this.y = (1 - Math.cos(p)) * this.ampY * 0.55 - 4;
      } else {
        // Calm elliptical orbit passing near center crosshair
        this.x = Math.cos(p) * (this.ampX * 0.82);
        this.y = Math.sin(p) * (this.ampY * 0.82);
      }
    }

    // Dynamic capture window radius subtly expands with sharper Focus collar
    getCaptureRadius(focus = 0.68) {
      return Config.CAPTURE_BASE_RADIUS * (0.88 + focus * 0.30);
    }

    update(dt, { clarity = 0, focus = 0.68, openRadius = 60, apertureAligned = false, freeze = false } = {}) {
      if (!this.active) return;

      if (this.captureAnim > 0) {
        this.captureAnim = Math.max(0, this.captureAnim - dt * 2.1);
      }

      if (this.captured) {
        // Gently ease captured silhouette back to center while glowing
        this.x += (0 - this.x) * (1 - Math.exp(-8 * dt));
        this.y += (0 - this.y) * (1 - Math.exp(-8 * dt));
        this.spatialAlign = 1;
        this.captureReady = false;
        this.lockPulse = Math.max(0, this.lockPulse - dt * 2);
        return;
      }

      // Slightly slow motion when iris is sharply focused to reward player skill
      const focusBrake = 1 - Math.max(0, clarity - 0.55) * 0.52;
      if (!freeze) {
        const prevX = this.x;
        const prevY = this.y;
        this.phase += dt * this.speed * focusBrake;
        this._samplePosition();
        this.vx = dt > 0 ? (this.x - prevX) / dt : 0;
        this.vy = dt > 0 ? (this.y - prevY) / dt : 0;
      }

      // Track subtle motion trail
      this._trailTimer += dt;
      if (this._trailTimer >= 0.045) {
        this._trailTimer = 0;
        this.trail.push({ x: this.x, y: this.y, life: 1.0 });
        if (this.trail.length > 7) this.trail.shift();
      }
      for (let i = this.trail.length - 1; i >= 0; i--) {
        this.trail[i].life -= dt * 3.2;
        if (this.trail[i].life <= 0) this.trail.splice(i, 1);
      }

      // Evaluate spatial alignment & optical iris containment via CollisionSystem
      const cont = LG.Collision
        ? LG.Collision.evaluateSilhouetteContainment(this, openRadius, focus)
        : { spatialAlign: 1, insideAperture: true, occluded: false };
      this.spatialAlign = cont.spatialAlign;
      this.occluded = cont.occluded;

      // Ready to capture ONLY when sharp, aligned inside reticle, AND not occluded by iris blades!
      const sharpEnough = apertureAligned || clarity >= Config.CAPTURE_MIN_CLARITY;
      const alignedEnough = this.spatialAlign >= Config.CAPTURE_MIN_ALIGNMENT;
      const clearOfBlades = cont.insideAperture || apertureAligned;
      this.captureReady = sharpEnough && alignedEnough && clearOfBlades;

      const lockGoal = this.captureReady ? 1 : 0;
      this.lockPulse += (lockGoal - this.lockPulse) * (1 - Math.exp(-12 * dt));
    }

    getCaptureAccuracy(clarity = 0) {
      return clamp(clarity * 0.62 + this.spatialAlign * 0.38, 0, 1);
    }

    renderReticle(ctx, focus, timeSeconds) {
      if (!this.active) return;
      const r = this.getCaptureRadius(focus);
      ctx.save();
      if (this.captured) {
        ctx.strokeStyle = "rgba(114, 227, 164, 0.55)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.92, 0, Math.PI * 2);
        ctx.stroke();
      } else if (this.captureReady) {
        const pulse = 0.85 + Math.sin(timeSeconds * 11) * 0.15;
        ctx.strokeStyle = `rgba(124, 255, 182, ${(0.88 * pulse).toFixed(3)})`;
        ctx.shadowColor = "#72e3a4";
        ctx.shadowBlur = 12;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(0, 0, r * (0.94 + (1 - pulse) * 0.12), 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.strokeStyle = this.spatialAlign >= Config.CAPTURE_MIN_ALIGNMENT
          ? "rgba(255, 224, 146, 0.65)"
          : "rgba(246, 219, 150, 0.28)";
        ctx.lineWidth = 1.4;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    renderTrail(ctx, color) {
      if (!this.active || this.captured || this.trail.length === 0) return;
      ctx.save();
      for (const pt of this.trail) {
        ctx.fillStyle = color;
        ctx.globalAlpha = pt.life * 0.18;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 4.5 * pt.life, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  LG.SilhouetteTarget = SilhouetteTarget;
})(window.LuthierGame);
