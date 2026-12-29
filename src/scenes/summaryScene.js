/* ==========================================================================
   Summary Scene — Shift Ledger, Best Score Badge & One-Click Replay
   ========================================================================== */
window.LuthierGame = window.LuthierGame || {};

(function (LG) {
  const { BaseScene, Config, ApertureMachine } = LG;

  class SummaryScene extends BaseScene {
    constructor(context) {
      super("summary", context);
      this.time = 0;
      this.mode = "game_over"; // "game_over" | "level_complete"
      this.completedStage = 1;
      this.nextStage = 2;
      this.machines = Config.MACHINES.map((spec) => new ApertureMachine(spec, context.textures));
      this.replayBtn = { x: 520, y: 500, w: 256, h: 58, hovered: false };
      this.titleBtn = { x: 786, y: 500, w: 196, h: 58, hovered: false };
    }

    enter(params = {}) {
      this.time = 0;
      this.mode = params.mode || "game_over";
      this.completedStage = params.completedStage || 1;
      this.nextStage = params.nextStage || 2;
      this.machines.forEach((m, i) => {
        m.reset(0.28 + i * 0.14);
      });
    }

    update(dt) {
      this.time += dt;
      this.context.particles.update(dt);
      this.machines.forEach((m, i) => {
        m.setAperture(0.32 + Math.sin(this.time * 0.55 + i * 1.4) * 0.16);
        m.update(dt, this.time, false);
      });
    }

    render(ctx) {
      const state = this.context.store.get();

      // Background workshop gently dimmed with full lighting & rigs
      this.context.background.render(ctx, this.time, 0, 0, this.machines);
      this.context.lighting.renderBehind(ctx, this.time, this.machines, 0);
      for (const m of this.machines) {
        m.render(ctx, this.time);
      }
      this.context.lighting.renderFront(ctx, this.time);
      this.context.particles.renderFront(ctx);

      ctx.save();
      ctx.fillStyle = "rgba(16, 9, 4, 0.74)";
      ctx.fillRect(0, 0, Config.WORLD_WIDTH, Config.WORLD_HEIGHT);

      // Embossed Workshop Ledger Card
      const cx = 640;
      const cy = 352;
      const cw = 640;
      const ch = 410;

      ctx.fillStyle = "rgba(8, 4, 2, 0.62)";
      ctx.beginPath();
      ctx.roundRect(cx - cw * 0.5 + 4, cy - ch * 0.5 + 10, cw, ch, 18);
      ctx.fill();

      const cardGrad = ctx.createLinearGradient(0, cy - ch * 0.5, 0, cy + ch * 0.5);
      cardGrad.addColorStop(0, "#462c1a");
      cardGrad.addColorStop(1, "#24140a");
      ctx.fillStyle = cardGrad;
      ctx.strokeStyle = "#d9a547";
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.roundRect(cx - cw * 0.5, cy - ch * 0.5, cw, ch, 18);
      ctx.fill();
      ctx.stroke();

      const isVictory = this.mode === "level_complete";

      // Header
      ctx.fillStyle = isVictory ? "#8ef0b8" : "#dfbc78";
      ctx.font = '600 12px Consolas, "Courier New", monospace';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(
        isVictory ? `LEVEL ${this.completedStage} COMPLETE · APPRENTICE BENCH` : "WORKSHOP SHIFT LEDGER",
        cx,
        cy - 158
      );

      ctx.fillStyle = "#fff1cf";
      ctx.font = '700 42px "Palatino Linotype", Georgia, serif';
      ctx.fillText(isVictory ? "Workshop Mastered!" : "All Pins Slack", cx, cy - 114);

      // Score readout
      ctx.fillStyle = "#ffdf8c";
      ctx.font = '700 54px "Palatino Linotype", Georgia, serif';
      ctx.fillText(state.score.toLocaleString(), cx, cy - 42);

      const isBest = state.score > 0 && state.score >= state.bestScore;
      ctx.fillStyle = isBest ? "#8ef0b8" : "#d4b378";
      ctx.font = '700 13px Consolas, "Courier New", monospace';
      ctx.fillText(
        isBest ? "★ NEW WORKSHOP RECORD ★" : `BEST RECORD: ${state.bestScore.toLocaleString()}`,
        cx,
        cy + 4
      );

      // Stats grid
      const stats = [
        { label: "CAPTURED", value: state.silhouettesCaptured },
        { label: "COMMISSIONS", value: state.ordersCompleted },
        { label: "CHORDS FORGED", value: state.chordsForged },
        { label: "PEAK STREAK", value: state.peakCombo }
      ];
      stats.forEach((st, i) => {
        const sx = 415 + i * 150;
        const sy = cy + 68;
        ctx.fillStyle = "rgba(22, 12, 6, 0.55)";
        ctx.strokeStyle = "rgba(214, 168, 86, 0.35)";
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.roundRect(sx - 66, sy - 32, 132, 64, 10);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = "#c9a568";
        ctx.font = '600 10px Consolas, "Courier New", monospace';
        ctx.fillText(st.label, sx, sy - 11);
        ctx.fillStyle = "#fff1cf";
        ctx.font = '700 24px "Palatino Linotype", Georgia, serif';
        ctx.fillText(String(st.value), sx, sy + 15);
      });

      // Buttons
      this._drawButton(ctx, this.replayBtn, isVictory ? `PROCEED TO LEVEL ${this.nextStage}` : "PLAY AGAIN", true);
      this._drawButton(ctx, this.titleBtn, "TITLE", false);
      ctx.restore();
    }

    _drawButton(ctx, b, label, primary) {
      ctx.save();
      if (primary) {
        const grad = ctx.createLinearGradient(0, b.y - b.h * 0.5, 0, b.y + b.h * 0.5);
        grad.addColorStop(0, b.hovered ? "#ffebaf" : "#f4d27e");
        grad.addColorStop(1, b.hovered ? "#bf842a" : "#8a5614");
        ctx.fillStyle = grad;
        ctx.strokeStyle = b.hovered ? "#fff8de" : "#5e3b0f";
      } else {
        ctx.fillStyle = b.hovered ? "#6a4324" : "#3a2313";
        ctx.strokeStyle = b.hovered ? "#f6db96" : "#a87a30";
      }
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.roundRect(b.x - b.w * 0.5, b.y - b.h * 0.5, b.w, b.h, 29);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = primary ? "#241307" : "#f7e5be";
      ctx.font = '700 18px "Palatino Linotype", Georgia, serif';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(label, b.x, b.y + 1);
      ctx.restore();
    }

    _hit(b, x, y) {
      return x >= b.x - b.w * 0.5 && x <= b.x + b.w * 0.5 && y >= b.y - b.h * 0.5 && y <= b.y + b.h * 0.5;
    }

    _proceedPrimary() {
      this.context.audio.playLeverClick();
      if (this.mode === "level_complete") {
        this.context.sceneManager.switchTo("workshop", {
          startStage: this.nextStage,
          keepScore: true
        });
      } else {
        this.context.sceneManager.switchTo("workshop");
      }
    }

    onKeyDown(code, _e, isRepeat) {
      if (isRepeat) return;
      if (code === "Enter" || code === "Space" || code === "KeyR") {
        this._proceedPrimary();
      } else if (code === "Escape") {
        this.context.sceneManager.switchTo("title");
      }
    }

    onPointerMove(pointer) {
      this.replayBtn.hovered = this._hit(this.replayBtn, pointer.x, pointer.y);
      this.titleBtn.hovered = this._hit(this.titleBtn, pointer.x, pointer.y);
      this.context.scaler.canvas.style.cursor = (this.replayBtn.hovered || this.titleBtn.hovered) ? "pointer" : "default";
    }

    onPointerDown(pointer) {
      this.context.audio.unlock();
      if (this._hit(this.replayBtn, pointer.x, pointer.y)) {
        this._proceedPrimary();
      } else if (this._hit(this.titleBtn, pointer.x, pointer.y)) {
        this.context.audio.playLeverClick();
        this.context.sceneManager.switchTo("title");
      }
    }
  }

  LG.SummaryScene = SummaryScene;
})(window.LuthierGame);
