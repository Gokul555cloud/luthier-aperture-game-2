/* ==========================================================================
   Input Manager — Unified Pointer, Wheel, Touch & Keyboard Controller
   ========================================================================== */
window.LuthierGame = window.LuthierGame || {};

(function (LG) {
  class InputManager {
    constructor(canvas, scaler, callbacks) {
      this.canvas = canvas;
      this.scaler = scaler;
      this.callbacks = callbacks || {};

      this.keys = new Set();
      this.pointer = {
        x: 640,
        y: 360,
        down: false,
        id: null,
        startX: 0,
        startY: 0,
        lastX: 0,
        lastY: 0,
        movedDist: 0
      };

      this._bound = {
        keyDown: (e) => this._onKeyDown(e),
        keyUp: (e) => this._onKeyUp(e),
        blur: () => this._onBlur(),
        pointerDown: (e) => this._onPointerDown(e),
        pointerMove: (e) => this._onPointerMove(e),
        pointerUp: (e) => this._onPointerUp(e),
        wheel: (e) => this._onWheel(e),
        contextMenu: (e) => e.preventDefault()
      };

      this.attach();
    }

    attach() {
      window.addEventListener("keydown", this._bound.keyDown);
      window.addEventListener("keyup", this._bound.keyUp);
      window.addEventListener("blur", this._bound.blur);

      this.canvas.addEventListener("pointerdown", this._bound.pointerDown);
      window.addEventListener("pointermove", this._bound.pointerMove);
      window.addEventListener("pointerup", this._bound.pointerUp);
      window.addEventListener("pointercancel", this._bound.pointerUp);
      this.canvas.addEventListener("wheel", this._bound.wheel, { passive: false });
      this.canvas.addEventListener("contextmenu", this._bound.contextMenu);
    }

    destroy() {
      window.removeEventListener("keydown", this._bound.keyDown);
      window.removeEventListener("keyup", this._bound.keyUp);
      window.removeEventListener("blur", this._bound.blur);

      this.canvas.removeEventListener("pointerdown", this._bound.pointerDown);
      window.removeEventListener("pointermove", this._bound.pointerMove);
      window.removeEventListener("pointerup", this._bound.pointerUp);
      window.removeEventListener("pointercancel", this._bound.pointerUp);
      this.canvas.removeEventListener("wheel", this._bound.wheel);
      this.canvas.removeEventListener("contextmenu", this._bound.contextMenu);
    }

    isKeyDown(code) {
      return this.keys.has(code);
    }

    _onBlur() {
      this.keys.clear();
      if (this.pointer.down) {
        this.pointer.down = false;
        this.pointer.id = null;
        if (this.callbacks.onPointerUp) {
          this.callbacks.onPointerUp({ ...this.pointer });
        }
      }
    }

    _onKeyDown(e) {
      const code = e.code;
      const prevented = [
        "Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Tab"
      ];
      if (prevented.includes(code)) {
        e.preventDefault();
      }
      const isRepeat = this.keys.has(code);
      this.keys.add(code);

      if (this.callbacks.onKeyDown) {
        this.callbacks.onKeyDown(code, e, isRepeat);
      }
    }

    _onKeyUp(e) {
      this.keys.delete(e.code);
      if (this.callbacks.onKeyUp) {
        this.callbacks.onKeyUp(e.code, e);
      }
    }

    _onPointerDown(e) {
      if (this.pointer.down && this.pointer.id !== e.pointerId) return;
      const pos = this.scaler.screenToWorld(e.clientX, e.clientY);
      this.pointer.x = pos.x;
      this.pointer.y = pos.y;
      this.pointer.startX = pos.x;
      this.pointer.startY = pos.y;
      this.pointer.lastX = pos.x;
      this.pointer.lastY = pos.y;
      this.pointer.movedDist = 0;
      this.pointer.down = true;
      this.pointer.id = e.pointerId;

      if (this.canvas.setPointerCapture) {
        try {
          this.canvas.setPointerCapture(e.pointerId);
        } catch (_err) {
          // Ignore synthetic pointer events without capture
        }
      }

      if (this.callbacks.onPointerDown) {
        this.callbacks.onPointerDown({ ...this.pointer, button: e.button });
      }
    }

    _onPointerMove(e) {
      if (this.pointer.down && this.pointer.id !== e.pointerId) return;
      const pos = this.scaler.screenToWorld(e.clientX, e.clientY);
      const dx = pos.x - this.pointer.lastX;
      const dy = pos.y - this.pointer.lastY;
      this.pointer.x = pos.x;
      this.pointer.y = pos.y;
      this.pointer.lastX = pos.x;
      this.pointer.lastY = pos.y;
      if (this.pointer.down) {
        this.pointer.movedDist += Math.hypot(dx, dy);
      }

      if (this.callbacks.onPointerMove) {
        this.callbacks.onPointerMove({ ...this.pointer, dx, dy });
      }
    }

    _onPointerUp(e) {
      if (!this.pointer.down || this.pointer.id !== e.pointerId) return;
      const pos = this.scaler.screenToWorld(e.clientX, e.clientY);
      this.pointer.x = pos.x;
      this.pointer.y = pos.y;
      this.pointer.down = false;
      this.pointer.id = null;

      if (this.callbacks.onPointerUp) {
        this.callbacks.onPointerUp({ ...this.pointer });
      }
    }

    _onWheel(e) {
      e.preventDefault();
      const pos = this.scaler.screenToWorld(e.clientX, e.clientY);
      this.pointer.x = pos.x;
      this.pointer.y = pos.y;
      if (this.callbacks.onWheel) {
        this.callbacks.onWheel({ x: pos.x, y: pos.y, deltaY: e.deltaY });
      }
    }
  }

  LG.InputManager = InputManager;
})(window.LuthierGame);
