/* ==========================================================================
   Event Bus — Lightweight Pub/Sub for Decoupled Engine Communication
   ========================================================================== */
window.LuthierGame = window.LuthierGame || {};

(function (LG) {
  class EventBus {
    constructor() {
      this._listeners = new Map();
    }

    on(event, handler) {
      if (!this._listeners.has(event)) {
        this._listeners.set(event, new Set());
      }
      this._listeners.get(event).add(handler);
      return () => this.off(event, handler);
    }

    once(event, handler) {
      const wrapped = (payload) => {
        this.off(event, wrapped);
        handler(payload);
      };
      return this.on(event, wrapped);
    }

    off(event, handler) {
      const set = this._listeners.get(event);
      if (!set) return;
      set.delete(handler);
      if (set.size === 0) {
        this._listeners.delete(event);
      }
    }

    emit(event, payload) {
      const set = this._listeners.get(event);
      if (!set) return;
      for (const handler of set) {
        handler(payload);
      }
    }

    clear() {
      this._listeners.clear();
    }
  }

  LG.EventBus = EventBus;
})(window.LuthierGame);
