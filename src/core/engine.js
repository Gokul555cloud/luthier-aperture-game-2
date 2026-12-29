/* ==========================================================================
   Game Engine — Fixed-Timestep Loop, Clamped Delta Time, Screen Shake & HUD
   ========================================================================== */
window.LuthierGame = window.LuthierGame || {};

(function (LG) {
  const { Config } = LG;

  class GameEngine {
    constructor({ scaler, sceneManager, store, bus, audio }) {
      this.scaler = scaler;
      this.sceneManager = sceneManager;
      this.store = store;
      this.bus = bus;
      this.audio = audio;

      this._rafId = null;
      this._running = false;
      this._lastTime = 0;
      this._accumulator = 0;
      this._fixedDt = Config.FIXED_DT;

      // FPS telemetry
      this._fpsTimer = 0;
      this._fpsFrames = 0;

      // Camera juice: micro screen shake
      this._shakeMag = 0;
      this._shakeX = 0;
      this._shakeY = 0;

      // Hit-stop micro freeze for big harmonic chord strikes
      this._hitStopTimer = 0;

      this._onResize = () => {
        const metrics = this.scaler.resize();
        this.sceneManager.dispatch("onResize", metrics);
      };

      this._onVisibility = () => {
        if (document.hidden) {
          this._lastTime = 0;
          if (this.store.get().phase === Config.PHASES.PLAYING) {
            this.store.setPhase(Config.PHASES.PAUSED);
          }
        }
      };

      this._tick = (now) => this._loop(now);
    }

    start() {
      if (this._running) return;
      this._running = true;
      this._lastTime = 0;
      this._accumulator = 0;

      window.addEventListener("resize", this._onResize);
      document.addEventListener("visibilitychange", this._onVisibility);
      this.scaler.resize();

      this._rafId = window.requestAnimationFrame(this._tick);
    }

    stop() {
      this._running = false;
      if (this._rafId !== null) {
        window.cancelAnimationFrame(this._rafId);
        this._rafId = null;
      }
      window.removeEventListener("resize", this._onResize);
      document.removeEventListener("visibilitychange", this._onVisibility);
    }

    addShake(magnitude) {
      this._shakeMag = Math.min(14, Math.max(this._shakeMag, magnitude));
    }

    triggerHitStop(seconds = 0.045) {
      this._hitStopTimer = Math.max(this._hitStopTimer, seconds);
    }

    _loop(now) {
      if (!this._running) return;
      this._rafId = window.requestAnimationFrame(this._tick);

      if (this._lastTime === 0) {
        this._lastTime = now;
        return;
      }

      const rawDt = (now - this._lastTime) / 1000;
      this._lastTime = now;
      const frameDt = Math.max(0, Math.min(Config.MAX_FRAME_DT, rawDt));

      // FPS counter
      this._fpsTimer += rawDt;
      this._fpsFrames += 1;
      if (this._fpsTimer >= 0.5) {
        this.store.setFps(Math.round(this._fpsFrames / this._fpsTimer));
        this._fpsTimer = 0;
        this._fpsFrames = 0;
      }

      // Decay screen shake
      if (this._shakeMag > 0.08) {
        this._shakeX = (Math.random() * 2 - 1) * this._shakeMag;
        this._shakeY = (Math.random() * 2 - 1) * this._shakeMag;
        this._shakeMag *= Math.pow(0.002, frameDt);
      } else {
        this._shakeMag = 0;
        this._shakeX = 0;
        this._shakeY = 0;
      }

      // Fixed-timestep simulation update
      if (this._hitStopTimer > 0) {
        this._hitStopTimer = Math.max(0, this._hitStopTimer - frameDt);
      } else {
        this._accumulator += frameDt;
        let steps = 0;
        while (this._accumulator >= this._fixedDt && steps < 5) {
          this.sceneManager.update(this._fixedDt);
          this._accumulator -= this._fixedDt;
          steps += 1;
        }
      }

      const alpha = this._accumulator / this._fixedDt;

      // Render pipeline
      this.scaler.beginFrame(this._shakeX, this._shakeY);
      this.sceneManager.render(this.scaler.ctx, alpha);
      if (this.store.get().showDebugHud) {
        this._renderDebugHud(this.scaler.ctx);
      }
      this.scaler.endFrame();
    }

    _renderDebugHud(ctx) {
      const s = this.store.get();
      ctx.save();
      ctx.fillStyle = "rgba(18, 10, 6, 0.8)";
      ctx.strokeStyle = "rgba(246, 219, 150, 0.45)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(14, Config.WORLD_HEIGHT - 56, 410, 42, 6);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#f6db96";
      ctx.font = '12px Consolas, "Courier New", monospace';
      ctx.textBaseline = "middle";
      ctx.fillText(
        `FPS:${s.fps}  PHASE:${s.phase}  SCENE:${s.activeScene}  SCALE:${this.scaler.scale.toFixed(2)}  DPR:${this.scaler.dpr.toFixed(2)}`,
        26,
        Config.WORLD_HEIGHT - 35
      );
      ctx.restore();
    }
  }

  LG.GameEngine = GameEngine;
})(window.LuthierGame);
