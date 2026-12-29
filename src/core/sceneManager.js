/* ==========================================================================
   Scene Structure — Base Scene Contract & SceneManager with Transitions
   ========================================================================== */
window.LuthierGame = window.LuthierGame || {};

(function (LG) {
  const { Config } = LG;

  class BaseScene {
    constructor(name, context) {
      this.name = name;
      this.context = context; // { engine, store, bus, audio, scaler, input, background, particles, textures }
    }
    enter(_params) {}
    exit() {}
    update(_dt) {}
    render(_ctx, _alpha) {}
    onResize(_metrics) {}
    onKeyDown(_code, _event, _isRepeat) {}
    onKeyUp(_code, _event) {}
    onPointerDown(_pointer) {}
    onPointerMove(_pointer) {}
    onPointerUp(_pointer) {}
    onWheel(_wheel) {}
  }

  class SceneManager {
    constructor(store, bus) {
      this.store = store;
      this.bus = bus;
      this._scenes = new Map();
      this.active = null;
      this.activeName = null;

      // Brass-warm cross-fade transition state
      this._transition = {
        active: false,
        phase: "idle", // "out" | "in"
        elapsed: 0,
        duration: 0.28,
        targetName: null,
        targetParams: null
      };
    }

    register(name, scene) {
      this._scenes.set(name, scene);
    }

    get(name) {
      return this._scenes.get(name);
    }

    switchTo(name, params = {}, instant = false) {
      const next = this._scenes.get(name);
      if (!next) {
        throw new Error(`Scene not registered: ${name}`);
      }

      if (instant || !this.active) {
        if (this.active) this.active.exit();
        this.active = next;
        this.activeName = name;
        this.store.setActiveScene(name);
        this.active.enter(params);
        this._transition.active = false;
        this._transition.phase = "idle";
        this.bus.emit("scene:changed", { name, params });
        return;
      }

      if (this._transition.active && this._transition.phase === "out") return;
      this._transition = {
        active: true,
        phase: "out",
        elapsed: 0,
        duration: 0.24,
        targetName: name,
        targetParams: params
      };
    }

    update(dt) {
      if (this._transition.active) {
        this._transition.elapsed += dt;
        const progress = Math.min(1, this._transition.elapsed / this._transition.duration);

        if (this._transition.phase === "out" && progress >= 1) {
          const next = this._scenes.get(this._transition.targetName);
          if (this.active) this.active.exit();
          this.active = next;
          this.activeName = this._transition.targetName;
          this.store.setActiveScene(this.activeName);
          this.active.enter(this._transition.targetParams || {});
          this.bus.emit("scene:changed", {
            name: this.activeName,
            params: this._transition.targetParams
          });

          this._transition.phase = "in";
          this._transition.elapsed = 0;
        } else if (this._transition.phase === "in" && progress >= 1) {
          this._transition.active = false;
          this._transition.phase = "idle";
        }
      }

      if (this.active) {
        this.active.update(dt);
      }
    }

    render(ctx, alpha) {
      if (this.active) {
        this.active.render(ctx, alpha);
      }

      if (this._transition.active) {
        const p = Math.min(1, this._transition.elapsed / this._transition.duration);
        const opacity = this._transition.phase === "out" ? p : 1 - p;
        if (opacity > 0.002) {
          ctx.save();
          ctx.fillStyle = `rgba(20, 12, 8, ${(opacity * 0.92).toFixed(3)})`;
          ctx.fillRect(0, 0, Config.WORLD_WIDTH, Config.WORLD_HEIGHT);
          ctx.restore();
        }
      }
    }

    dispatch(method, ...args) {
      if (this.active && typeof this.active[method] === "function") {
        this.active[method](...args);
      }
    }
  }

  LG.BaseScene = BaseScene;
  LG.SceneManager = SceneManager;
})(window.LuthierGame);
