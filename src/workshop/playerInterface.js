/* ==========================================================================
   Player Interface — Control Hints, Active Indicators & Action Feedback HUD
   ========================================================================== */
window.LuthierGame = window.LuthierGame || {};

(function (LG) {
  const { Config } = LG;

  class PlayerInterface {
    constructor(store, input) {
      this.store = store;
      this.input = input;

      this.hintsVisible = Config.SHOW_HINTS_DEFAULT;
      this.lastAction = {
        text: "Ready — Select a machine or drag any brass dial ring",
        kind: "neutral", // "neutral" | "dial" | "select" | "good" | "warn"
        timer: 0,
        maxTimer: 2.8,
        flash: 0
      };

      // Key highlight map for live visual feedback in bottom control bar
      this.keyGlow = new Map();
    }

    reset() {
      this.lastAction.text = "Ready — Drag brass rings, scroll, or use Q/A · W/S · E/D";
      this.lastAction.kind = "neutral";
      this.lastAction.timer = 0;
      this.lastAction.flash = 0;
      this.keyGlow.clear();
    }

    toggleHints() {
      this.hintsVisible = !this.hintsVisible;
      this.notify(
        this.hintsVisible ? "Interaction hints shown [H]" : "Interaction hints hidden [H]",
        "select",
        1.9
      );
      return this.hintsVisible;
    }

    pulseKey(code, duration = 0.28) {
      this.keyGlow.set(code, Math.max(this.keyGlow.get(code) || 0, duration));
    }

    isKeyLit(code) {
      return this.input.isKeyDown(code) || (this.keyGlow.get(code) || 0) > 0;
    }

    notify(text, kind = "neutral", duration = 2.4) {
      this.lastAction.text = text;
      this.lastAction.kind = kind;
      this.lastAction.timer = duration;
      this.lastAction.maxTimer = duration;
      this.lastAction.flash = 1.0;
    }

    update(dt) {
      if (this.lastAction.timer > 0) {
        this.lastAction.timer = Math.max(0, this.lastAction.timer - dt);
      }
      if (this.lastAction.flash > 0) {
        this.lastAction.flash = Math.max(0, this.lastAction.flash - dt * 3.4);
      }
      for (const [code, rem] of this.keyGlow.entries()) {
        const next = rem - dt;
        if (next <= 0) this.keyGlow.delete(code);
        else this.keyGlow.set(code, next);
      }
    }

    render(ctx, timeSeconds, machines, state, leverHovered, intro = null) {
      const selected = machines[state.selectedMachineId] || machines[0];

      // 0. Guided Level 1 Lesson Card (upper-left open wall space, clear of gauge & machines)
      if (intro && intro.introActive) {
        this._drawIntroCard(ctx, intro.introStep);
      }

      // 1. Contextual hover / active interaction tooltip near pointer or selected machine
      this._drawContextualHint(ctx, timeSeconds, machines, leverHovered);

      // 2. Live Player Action Feedback Bar (compact ticker above lower pluck lever)
      this._drawActionFeedbackBar(ctx, selected, machines, state);

      // 3. Lower Bench Apron Interactive Control Hints Strip
      if (this.hintsVisible) {
        this._drawControlStrip(ctx, state);
      }
    }

    _drawIntroCard(ctx, step) {
      const steps = [
        { title: "1. DIAL & FRET", body: "Drag the brass ring, scroll, or press [W/S] to move the iris." },
        { title: "2. FOCUS SILHOUETTE", body: "Keep dialing until the blurred silhouette becomes SHARP." },
        { title: "3. ALIGN TARGET", body: "Wait for the moving silhouette to enter the center reticle." },
        { title: "4. SNAP CAPTURE", body: "Press [SPACE] or click the center to capture & chime!" }
      ];
      const cur = steps[Math.max(0, Math.min(steps.length - 1, step))];
      const x = 22;
      const y = 114;
      const w = 318;
      const h = 76;

      ctx.save();
      ctx.fillStyle = "rgba(24, 14, 7, 0.86)";
      ctx.strokeStyle = step === 3 ? "#72e3a4" : "#e8be6b";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 10);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = step === 3 ? "#8ef0b8" : "#ffd87a";
      ctx.font = '700 11px Consolas, "Courier New", monospace';
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillText(`WORKSHOP GUIDE · ${cur.title}`, x + 14, y + 11);

      // 4-dot progress indicator
      for (let i = 0; i < 4; i++) {
        ctx.fillStyle = i < step ? "#72e3a4" : (i === step ? "#ffd87a" : "rgba(255, 224, 152, 0.22)");
        ctx.beginPath();
        ctx.arc(x + w - 58 + i * 14, y + 16, 4, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = "#f7e7c4";
      ctx.font = '600 12px "Palatino Linotype", Georgia, serif';
      ctx.fillText(cur.body, x + 14, y + 34, w - 28);
      ctx.restore();
    }

    _drawContextualHint(ctx, timeSeconds, machines, leverHovered) {
      if (!this.hintsVisible) return;

      let pill = null;

      if (leverHovered) {
        const readyCount = machines.filter((m) => m.isCaptureReady()).length;
        pill = {
          x: Config.PLUCK_LEVER.x,
          y: Config.PLUCK_LEVER.y - 50,
          text: readyCount >= 2
            ? `Snap ${readyCount} silhouettes for Chord Capture Bonus!`
            : (readyCount === 1 ? "Capture aligned silhouette  [Space]" : "Focus silhouette & align inside reticle first"),
          accent: readyCount > 0 ? "#72e3a4" : "#f6db96"
        };
      } else {
        for (const m of machines) {
          if (m.draggingFocus) {
            pill = {
              x: m.x,
              y: m.y - m.radius - 44,
              text: `Focus ${Math.round(m.focus * 100)}% — ${m.focus > 0.72 ? "Sharp Harmonic!" : "Drag ▲ to sharpen"}`,
              accent: m.focus > 0.72 ? "#72e3a4" : "#ffd27a"
            };
            break;
          }
          if (m.dragging) {
            const diff = m.target !== null ? m.target - m.aperture : 0;
            const clarityPct = Math.round(m.getClarity() * 100);
            const focusLbl = m.getFocusStateLabel();
            const hint = m.target === null
              ? `${Math.round(m.aperture * 100)}%`
              : m.aligned
                ? `${focusLbl} (${clarityPct}%) — Release & Pluck!`
                : diff > 0
                  ? `▲ Open · Clarity ${clarityPct}% (${focusLbl})`
                  : `▼ Close · Clarity ${clarityPct}% (${focusLbl})`;
            pill = {
              x: m.x,
              y: m.y - m.radius - 44,
              text: hint,
              accent: m.aligned ? "#72e3a4" : "#ffd27a"
            };
            break;
          }
          if (m.hovered && m.hoverZone) {
            const isActiveTarget = m.target !== null && !m.completed;
            let text = "";
            let accent = "#f6db96";
            if (m.hoverZone === "center") {
              if (m.aligned) {
                text = `Click or [Space] to Pluck!`;
                accent = "#72e3a4";
              } else if (isActiveTarget) {
                text = "Drag outer ring to tune before plucking";
                accent = "#ffcb73";
              } else {
                text = `Click to preview ${m.spec.noteName} tone`;
              }
            } else if (m.hoverZone === "fret" && m.hoveredFret >= 0) {
              const fSpec = Config.FRETS[m.hoveredFret];
              text = `Fret ${fSpec.roman} · ${fSpec.name} (${Math.round(fSpec.aperturePreset * 100)}%) · [F/G]`;
              accent = m.getRecommendedFret() === m.hoveredFret ? "#72e3a4" : "#f6db96";
            } else if (m.hoverZone === "focus") {
              text = `Focus Collar (${Math.round(m.focus * 100)}%) · Drag ↑↓, Scroll, or [Z/X]`;
              accent = m.focus > 0.72 ? "#72e3a4" : "#ffd27a";
            } else if (m.hoverZone === "plate") {
              text = state.stage >= 2
                ? `Click or [${m.spec.keyLabel}] to Move to Bench ${m.spec.roman}`
                : `Click or press [${m.spec.keyLabel}] to Select`;
              accent = "#f6db96";
            } else {
              const dirTxt = isActiveTarget && !m.aligned
                ? (m.target > m.aperture ? " · Drag ▲" : " · Drag ▼")
                : "";
              text = `Drag ↑↓ or Scroll · [${m.spec.dialKeys}]${dirTxt}`;
              accent = m.aligned ? "#72e3a4" : "#f6db96";
            }
            pill = {
              x: m.x,
              y: m.y - m.radius - 44 + Math.sin(timeSeconds * 4.5) * 1.5,
              text,
              accent
            };
            break;
          }
        }
      }

      if (!pill) return;

      ctx.save();
      ctx.font = '600 12px Consolas, "Courier New", monospace';
      const padX = 14;
      const w = ctx.measureText(pill.text).width + padX * 2;
      const h = 26;
      const cx = Math.max(w * 0.5 + 16, Math.min(Config.WORLD_WIDTH - w * 0.5 - 16, pill.x));
      const cy = pill.y;

      ctx.fillStyle = "rgba(22, 12, 6, 0.92)";
      ctx.strokeStyle = pill.accent;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(cx - w * 0.5, cy - h * 0.5, w, h, 13);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#fff3d6";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(pill.text, cx, cy + 0.5);
      ctx.restore();
    }

    _drawActionFeedbackBar(ctx, selected, machines, _state) {
      // Dynamic smart guidance when no recent event toast is active
      let displayText = this.lastAction.text;
      let kind = this.lastAction.kind;
      let flash = this.lastAction.flash;

      if (this.lastAction.timer <= 0) {
        const readyCount = machines.filter((m) => m.isCaptureReady()).length;
        if (readyCount >= 2) {
          displayText = `${readyCount} silhouettes READY — Press [SPACE] or click CAPTURE for a chord bonus!`;
          kind = "good";
        } else if (readyCount === 1) {
          const a = machines.find((m) => m.isCaptureReady());
          displayText = `${a.spec.roman} · ${a.spec.name} is ALIGNED & SHARP — Click center or press [SPACE] to capture!`;
          kind = "good";
        } else if (selected && selected.target !== null && !selected.completed) {
          if (selected.aligned) {
            displayText = `${selected.spec.roman} · ${selected.spec.name} sharp — wait for silhouette to cross center reticle!`;
            kind = "dial";
          } else {
            const dir = selected.target > selected.aperture ? "▲ OPEN" : "▼ CLOSE";
            const clarityPct = Math.round(selected.getClarity() * 100);
            displayText = `${selected.spec.roman} · ${selected.spec.name} · ${selected.getFocusStateLabel()} (${clarityPct}%) — ${dir} to sharpen silhouette`;
            kind = selected.getClarity() >= 0.62 ? "dial" : "neutral";
          }
        } else {
          const next = machines.find((m) => m.target !== null && !m.completed);
          if (next) {
            displayText = `Next target: ${next.spec.roman} · ${next.spec.name} — Press [${next.spec.keyLabel}] or drag its brass ring`;
            kind = "neutral";
          } else {
            displayText = "Commission ringing — preparing next order…";
            kind = "good";
          }
        }
        flash = 0;
      }

      const cx = 640;
      const cy = 602;
      ctx.save();
      ctx.font = '600 11.5px Consolas, "Courier New", monospace';
      const w = Math.min(720, Math.max(360, ctx.measureText(displayText).width + 36));
      const h = 24;

      const borderColors = {
        neutral: "rgba(214, 168, 86, 0.42)",
        select: "rgba(246, 219, 150, 0.72)",
        dial: "rgba(255, 206, 114, 0.78)",
        good: "rgba(114, 227, 164, 0.85)",
        warn: "rgba(255, 112, 88, 0.88)"
      };
      const textColors = {
        neutral: "#ebd4a6",
        select: "#fff1c7",
        dial: "#ffe09a",
        good: "#b5ffd4",
        warn: "#ffb1a2"
      };

      ctx.fillStyle = `rgba(22, 12, 6, ${(0.76 + flash * 0.16).toFixed(3)})`;
      ctx.strokeStyle = borderColors[kind] || borderColors.neutral;
      ctx.lineWidth = 1.4 + flash * 1.1;
      ctx.beginPath();
      ctx.roundRect(cx - w * 0.5, cy - h * 0.5, w, h, 12);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = textColors[kind] || textColors.neutral;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(displayText, cx, cy + 0.5);
      ctx.restore();
    }

    _drawControlStrip(ctx, _state) {
      const y = 696;
      const groups = [
        { keys: ["1", "2", "3"], codes: ["Digit1", "Digit2", "Digit3"], label: "Select" },
        { keys: ["Tab"], codes: ["Tab"], label: "Cycle" },
        { keys: ["Q/A", "W/S", "E/D"], codes: ["KeyQ", "KeyA", "KeyW", "KeyS", "KeyE", "KeyD"], label: "Iris" },
        { keys: ["Z/X"], codes: ["KeyZ", "KeyX"], label: "Focus" },
        { keys: ["F/G"], codes: ["KeyF", "KeyG", "BracketLeft", "BracketRight"], label: "Fret" },
        { keys: ["Shift"], codes: ["ShiftLeft", "ShiftRight"], label: "Fine" },
        { keys: ["Space"], codes: ["Space", "Enter"], label: "Pluck" },
        { keys: ["H"], codes: ["KeyH"], label: "Hints" }
      ];

      ctx.save();
      ctx.font = '700 10.5px Consolas, "Courier New", monospace';
      // Measure total width to center neatly on the bench apron
      const items = groups.map((g) => {
        let width = 0;
        const keyWidths = g.keys.map((k) => {
          const kw = Math.max(20, ctx.measureText(k).width + 10);
          width += kw + 3;
          return kw;
        });
        const lw = ctx.measureText(g.label).width + 6;
        return { ...g, keyWidths, labelWidth: lw, totalWidth: width + lw };
      });

      const gap = 14;
      const stripW = items.reduce((acc, it) => acc + it.totalWidth, 0) + gap * (items.length - 1) + 28;
      const stripX = 640 - stripW * 0.5;

      // Subtle dark walnut apron pill
      ctx.fillStyle = "rgba(18, 10, 5, 0.78)";
      ctx.strokeStyle = "rgba(218, 174, 88, 0.34)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(stripX, y - 14, stripW, 28, 14);
      ctx.fill();
      ctx.stroke();

      let cursorX = stripX + 14;
      for (const it of items) {
        const lit = it.codes.some((c) => this.isKeyLit(c));
        it.keys.forEach((k, idx) => {
          const kw = it.keyWidths[idx];
          const kh = 18;
          ctx.fillStyle = lit ? "#e6be6c" : "rgba(68, 42, 22, 0.9)";
          ctx.strokeStyle = lit ? "#fff5d2" : "rgba(214, 168, 86, 0.5)";
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.roundRect(cursorX, y - kh * 0.5, kw, kh, 4);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = lit ? "#221106" : "#f5dfb2";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(k, cursorX + kw * 0.5, y + 0.5);
          cursorX += kw + 3;
        });

        ctx.fillStyle = lit ? "#fff0c0" : "#c8ab7c";
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.font = '600 10.5px Consolas, "Courier New", monospace';
        ctx.fillText(it.label, cursorX + 2, y + 0.5);
        ctx.font = '700 10.5px Consolas, "Courier New", monospace';
        cursorX += it.labelWidth + gap;
      }

      ctx.restore();
    }
  }

  LG.PlayerInterface = PlayerInterface;
})(window.LuthierGame);
