/* ==========================================================================
   Global State Management — Reactive Store with Persistence & Selectors
   ========================================================================== */
window.LuthierGame = window.LuthierGame || {};

(function (LG) {
  const { Config } = LG;

  function loadPersisted() {
    try {
      const raw = window.localStorage.getItem(Config.STORAGE_KEY);
      if (!raw) return { bestScore: 0, muted: false, bestCombo: 0 };
      const parsed = JSON.parse(raw);
      return {
        bestScore: Number.isFinite(parsed.bestScore) ? parsed.bestScore : 0,
        bestCombo: Number.isFinite(parsed.bestCombo) ? parsed.bestCombo : 0,
        muted: Boolean(parsed.muted)
      };
    } catch (_err) {
      return { bestScore: 0, muted: false, bestCombo: 0 };
    }
  }

  function savePersisted(data) {
    try {
      window.localStorage.setItem(Config.STORAGE_KEY, JSON.stringify(data));
    } catch (_err) {
      // Gracefully ignore storage quota / privacy mode failures
    }
  }

  function createInitialState(persisted) {
    return {
      phase: Config.PHASES.BOOT,
      activeScene: "title",

      // Session progression
      score: 0,
      bestScore: persisted.bestScore,
      combo: 0,
      peakCombo: 0,
      bestCombo: persisted.bestCombo,
      stage: 1,
      stageName: Config.STAGE_NAMES[0],
      ordersCompleted: 0,
      silhouettesCaptured: 0,
      chordsForged: 0,
      perfectStrikes: 0,
      pinsRemaining: Config.STARTING_PINS,
      maxPins: Config.STARTING_PINS,

      // Commission / active acoustic order state snapshot
      activeOrder: null,
      orderTimeLeft: 0,
      orderDuration: Config.BASE_ORDER_TIME,
      lightLevel: 1.0,
      lightState: "BRIGHT",
      pressure: 0.12,
      pressureZone: "SAFE",
      selectedMachineId: 1,

      // Machine summaries mirrored for HUD / external inspection
      machines: Config.MACHINES.map((m) => ({
        id: m.id,
        name: m.name,
        noteName: m.noteName,
        aperture: m.initialAperture,
        focus: Config.DEFAULT_FOCUS,
        fret: 1,
        clarity: 0,
        spatialAlign: 0,
        captureReady: false,
        target: null,
        tolerance: Config.BASE_TOLERANCE,
        aligned: false,
        locked: false
      })),

      // Audio & system preferences
      muted: persisted.muted,
      showDebugHud: false,
      fps: 60,
      lastEndReason: null
    };
  }

  class StateStore {
    constructor(eventBus) {
      this._bus = eventBus;
      const persisted = loadPersisted();
      this._state = createInitialState(persisted);
      this._listeners = new Set();
    }

    get() {
      return this._state;
    }

    getSnapshot() {
      return {
        ...this._state,
        machines: this._state.machines.map((m) => ({ ...m })),
        activeOrder: this._state.activeOrder ? { ...this._state.activeOrder } : null
      };
    }

    subscribe(listener) {
      this._listeners.add(listener);
      listener(this._state, { type: "INIT" });
      return () => this._listeners.delete(listener);
    }

    _commit(mutator, action) {
      const prevPhase = this._state.phase;
      mutator(this._state);
      const nextPhase = this._state.phase;

      for (const listener of this._listeners) {
        listener(this._state, action);
      }

      if (this._bus) {
        this._bus.emit("state:changed", { state: this._state, action });
        if (prevPhase !== nextPhase) {
          this._bus.emit("phase:changed", { prev: prevPhase, next: nextPhase });
        }
      }
    }

    _persist() {
      savePersisted({
        bestScore: this._state.bestScore,
        bestCombo: this._state.bestCombo,
        muted: this._state.muted
      });
    }

    setPhase(phase) {
      this._commit((s) => {
        s.phase = phase;
      }, { type: "SET_PHASE", phase });
    }

    setActiveScene(sceneName) {
      this._commit((s) => {
        s.activeScene = sceneName;
      }, { type: "SET_SCENE", sceneName });
    }

    resetRun() {
      this._commit((s) => {
        s.phase = Config.PHASES.PLAYING;
        s.score = 0;
        s.combo = 0;
        s.peakCombo = 0;
        s.stage = 1;
        s.stageName = Config.STAGE_NAMES[0];
        s.ordersCompleted = 0;
        s.silhouettesCaptured = 0;
        s.chordsForged = 0;
        s.perfectStrikes = 0;
        s.pinsRemaining = Config.STARTING_PINS;
        s.activeOrder = null;
        s.orderTimeLeft = 0;
        s.orderDuration = Config.BASE_ORDER_TIME;
        s.lightLevel = 1.0;
        s.lightState = "BRIGHT";
        s.pressure = 0.12;
        s.pressureZone = "SAFE";
        s.lastEndReason = null;
        s.selectedMachineId = 1;
        s.machines.forEach((m, idx) => {
          m.aperture = Config.MACHINES[idx].initialAperture;
          m.focus = Config.DEFAULT_FOCUS;
          m.fret = 1;
          m.clarity = 0;
          m.spatialAlign = 0;
          m.captureReady = false;
          m.target = null;
          m.tolerance = Config.BASE_TOLERANCE;
          m.aligned = false;
          m.locked = false;
        });
      }, { type: "RESET_RUN" });
    }

    selectMachine(id) {
      if (this._state.selectedMachineId === id) return;
      this._commit((s) => {
        s.selectedMachineId = Math.max(0, Math.min(Config.MACHINES.length - 1, id));
      }, { type: "SELECT_MACHINE", id });
    }

    setActiveOrder(order, duration) {
      this._commit((s) => {
        s.activeOrder = order ? { ...order } : null;
        s.orderDuration = duration;
        s.orderTimeLeft = duration;
      }, { type: "SET_ORDER" });
    }

    updateOrderTimer(timeLeft, lightLevel = 1.0) {
      this._state.orderTimeLeft = Math.max(0, timeLeft);
      const lv = Math.max(0, Math.min(1, lightLevel));
      this._state.lightLevel = lv;
      this._state.lightState = lv > 0.62 ? "BRIGHT" : (lv > 0.38 ? "FADING" : (lv > 0.18 ? "DUSK" : "DIM"));
    }

    updatePressure(value, zone) {
      this._state.pressure = Math.max(0, Math.min(1, value));
      this._state.pressureZone = zone;
    }

    syncMachine(id, patch) {
      const target = this._state.machines[id];
      if (!target) return;
      Object.assign(target, patch);
    }

    recordScore(points, { comboDelta = 1, isChord = false, isPerfect = false, orderDone = false, capturedCount = 0 } = {}) {
      let persistedDirty = false;
      this._commit((s) => {
        s.score += Math.round(points);
        if (comboDelta > 0) {
          s.combo += comboDelta;
        }
        if (capturedCount > 0) {
          s.silhouettesCaptured += capturedCount;
        }
        if (s.combo > s.peakCombo) s.peakCombo = s.combo;
        if (s.combo > s.bestCombo) {
          s.bestCombo = s.combo;
          persistedDirty = true;
        }
        if (isChord) s.chordsForged += 1;
        if (isPerfect) s.perfectStrikes += 1;
        if (orderDone) {
          s.ordersCompleted += 1;
          const nextStage = Math.min(Config.STAGE_NAMES.length, 1 + Math.floor(s.ordersCompleted / 3));
          if (nextStage !== s.stage) {
            s.stage = nextStage;
            s.stageName = Config.STAGE_NAMES[nextStage - 1];
            if (this._bus) {
              this._bus.emit("stage:up", { stage: s.stage, stageName: s.stageName });
            }
          }
        }
        if (s.score > s.bestScore) {
          s.bestScore = s.score;
          persistedDirty = true;
        }
      }, { type: "RECORD_SCORE", points });

      if (persistedDirty) this._persist();
    }

    breakCombo() {
      this._commit((s) => {
        s.combo = 0;
      }, { type: "BREAK_COMBO" });
    }

    losePin(reason = "order_expired") {
      let gameOver = false;
      this._commit((s) => {
        s.combo = 0;
        s.pinsRemaining = Math.max(0, s.pinsRemaining - 1);
        if (s.pinsRemaining <= 0) {
          s.phase = Config.PHASES.GAME_OVER;
          s.lastEndReason = reason;
          gameOver = true;
        }
      }, { type: "LOSE_PIN", reason });
      return gameOver;
    }

    restorePin() {
      this._commit((s) => {
        if (s.pinsRemaining < s.maxPins) {
          s.pinsRemaining += 1;
        }
      }, { type: "RESTORE_PIN" });
    }

    toggleMute() {
      this._commit((s) => {
        s.muted = !s.muted;
      }, { type: "TOGGLE_MUTE" });
      this._persist();
      return this._state.muted;
    }

    toggleDebugHud() {
      this._commit((s) => {
        s.showDebugHud = !s.showDebugHud;
      }, { type: "TOGGLE_DEBUG" });
    }

    setFps(fps) {
      this._state.fps = fps;
    }

    getMultiplier() {
      return Math.min(8, 1 + Math.floor(this._state.combo / 2));
    }
  }

  LG.StateStore = StateStore;
})(window.LuthierGame);
