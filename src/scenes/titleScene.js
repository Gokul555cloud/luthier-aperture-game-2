/* ==========================================================================
   Title Scene — Live Animated Acoustic Workshop with Embossed Brass Plaque
   ========================================================================== */
window.LuthierGame = window.LuthierGame || {};

(function (LG) {
  const { BaseScene, Config, ApertureMachine } = LG;

  class TitleScene extends BaseScene {
    constructor(context) {
      super("title", context);
      this.time = 0;
      this.machines = Config.MACHINES.map((spec) => new ApertureMachine(spec, context.textures));
      this.playButton = { x: 640, y: 224, w: 256, h: 56, hovered: false };
      this.muteButton = { x: 1218, y: 58, r: 24, hovered: false };
      this._pluckTimer = 1.6;
    }

    enter() {
      this.context.store.setPhase(Config.PHASES.TITLE);
      this.time = 0;
      this._pluckTimer = 1.2;
      this.context.particles.resetEffects();
      this.playButton.hovered = false;
      this.machines.forEach((m, i) => {
        m.reset(Config.MACHINES[i].initialAperture);
        m.selected = false;
      });
    }

    update(dt) {
      this.time += dt;
      this.context.particles.update(dt);

      // Gentle breathing iris choreography behind the title plaque
      this.machines.forEach((m, i) => {
        const wave = 0.48 + Math.sin(this.time * (0.72 + i * 0.16) + i * 1.9) * 0.28;
        m.setAperture(wave);
        m.update(dt, this.time, false);
      });

      // Occasional soft ambient shimmer ring from one of the machines
      this._pluckTimer -= dt;
      if (this._pluckTimer <= 0) {
        this._pluckTimer = 2.6 + Math.random() * 1.2;
        const m = this.machines[Math.floor(Math.random() * this.machines.length)];
        m.pluck(0.42, false, false);
        this.context.particles.spawnWaveRing(m.x, m.y, 44, 168, "rgba(255, 218, 138, 0.55)", 2.2, 0.95);
      }
    }

    render(ctx) {
      // Smooth pointer-driven subtle depth parallax (far/mid planes only)
      const p = this.context.input.pointer;
      const px = ((p.x / Config.WORLD_WIDTH) - 0.5) * 2;
      const py = ((p.y / Config.WORLD_HEIGHT) - 0.5) * 2;

      // 1. Multi-layer sunlit acoustic workshop background & brass stanchion rigs
      this.context.background.render(ctx, this.time, px, py, this.machines);

      // 2. Volumetric window sunbeams, hanging lamp cones & haze wisps
      this.context.lighting.renderBehind(ctx, this.time, this.machines, px);

      // 3. Ambient particles behind machines
      this.context.particles.renderBehind(ctx);

      // 4. Three animated soundboard-fret aperture machines
      for (const m of this.machines) {
        m.render(ctx, this.time);
      }

      // 5. Physical brass pendant lamp shades & outer workshop vignette
      this.context.lighting.renderFront(ctx, this.time);

      // 6. Foreground dust motes & ambient soundwave rings
      this.context.particles.renderFront(ctx);

      // 5. Overhead warm vignette scrim for title plaque legibility
      const topScrim = ctx.createLinearGradient(0, 0, 0, 320);
      topScrim.addColorStop(0, "rgba(18, 10, 5, 0.72)");
      topScrim.addColorStop(0.65, "rgba(18, 10, 5, 0.42)");
      topScrim.addColorStop(1, "rgba(18, 10, 5, 0)");
      ctx.fillStyle = topScrim;
      ctx.fillRect(0, 0, Config.WORLD_WIDTH, 320);

      // 6. Embossed Luthier Title Plaque
      this._drawTitlePlaque(ctx);

      // 7. Discreet corner Mute button
      this._drawMuteButton(ctx);

      // 8. Compact control strip along lower bench apron
      ctx.save();
      ctx.fillStyle = "rgba(245, 229, 194, 0.72)";
      ctx.font = '600 14px "Palatino Linotype", Georgia, serif';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const best = this.context.store.get().bestScore;
      const hint = best > 0
        ? `Drag brass dials or use Q/A · W/S · E/D  ·  Space to Resonate  ·  Best: ${best.toLocaleString()}`
        : `Drag brass dials or use Q/A · W/S · E/D  ·  Click centers or press Space to Resonate`;
      ctx.fillText(hint, 640, 668);
      ctx.restore();
    }

    _drawTitlePlaque(ctx) {
      const cx = 640;
      const cy = 112;
      const pw = 660;
      const ph = 136;

      ctx.save();
      // Drop shadow
      ctx.fillStyle = "rgba(10, 5, 2, 0.58)";
      ctx.beginPath();
      ctx.roundRect(cx - pw * 0.5 + 4, cy - ph * 0.5 + 8, pw, ph, 16);
      ctx.fill();

      // Rich walnut plaque body
      const plaqueGrad = ctx.createLinearGradient(0, cy - ph * 0.5, 0, cy + ph * 0.5);
      plaqueGrad.addColorStop(0, "#472b19");
      plaqueGrad.addColorStop(0.5, "#321c0f");
      plaqueGrad.addColorStop(1, "#221209");
      ctx.fillStyle = plaqueGrad;
      ctx.beginPath();
      ctx.roundRect(cx - pw * 0.5, cy - ph * 0.5, pw, ph, 16);
      ctx.fill();

      // Double brass bezel border
      ctx.strokeStyle = "#d4a146";
      ctx.lineWidth = 3.5;
      ctx.stroke();
      ctx.strokeStyle = "rgba(246, 219, 150, 0.35)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(cx - pw * 0.5 + 8, cy - ph * 0.5 + 8, pw - 16, ph - 16, 11);
      ctx.stroke();

      // Corner brass rivets
      const corners = [
        [cx - pw * 0.5 + 20, cy - ph * 0.5 + 20],
        [cx + pw * 0.5 - 20, cy - ph * 0.5 + 20],
        [cx - pw * 0.5 + 20, cy + ph * 0.5 - 20],
        [cx + pw * 0.5 - 20, cy + ph * 0.5 - 20]
      ];
      for (const [rx, ry] of corners) {
        ctx.fillStyle = "#f2cf82";
        ctx.beginPath();
        ctx.arc(rx, ry, 4, 0, Math.PI * 2);
        ctx.fill();
      }

      // Kicker
      ctx.fillStyle = "#e0be78";
      ctx.font = '600 13px Consolas, "Courier New", monospace';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("EST. 1894  ·  ACOUSTIC WORKSHOP", cx, cy - 42);

      // Main title
      ctx.fillStyle = "#fff1cf";
      ctx.shadowColor = "rgba(0, 0, 0, 0.6)";
      ctx.shadowBlur = 10;
      ctx.font = '700 50px "Palatino Linotype", "Book Antiqua", Georgia, serif';
      ctx.fillText("Luthier Aperture", cx, cy + 4);
      ctx.shadowBlur = 0;

      // Subtitle
      ctx.fillStyle = "#d9b77c";
      ctx.font = 'italic 19px "Palatino Linotype", Georgia, serif';
      ctx.fillText("Tune the brass iris soundboards & strike harmonic chords", cx, cy + 46);
      ctx.restore();

      // Play CTA Button
      const b = this.playButton;
      const hoverBoost = b.hovered ? 1 : 0;
      ctx.save();
      ctx.fillStyle = "rgba(10, 5, 2, 0.56)";
      ctx.beginPath();
      ctx.roundRect(b.x - b.w * 0.5 + 2, b.y - b.h * 0.5 + 6, b.w, b.h, 33);
      ctx.fill();

      const btnGrad = ctx.createLinearGradient(0, b.y - b.h * 0.5, 0, b.y + b.h * 0.5);
      btnGrad.addColorStop(0, b.hovered ? "#ffeaac" : "#f4d27e");
      btnGrad.addColorStop(0.55, b.hovered ? "#d99d36" : "#bf842a");
      btnGrad.addColorStop(1, "#7c4e12");
      ctx.fillStyle = btnGrad;
      ctx.beginPath();
      ctx.roundRect(b.x - b.w * 0.5, b.y - b.h * 0.5 - hoverBoost * 2, b.w, b.h, 33);
      ctx.fill();

      ctx.strokeStyle = b.hovered ? "#fff7dc" : "#5e3b0f";
      ctx.lineWidth = 2.6;
      ctx.stroke();

      ctx.fillStyle = "#241307";
      ctx.font = '700 22px "Palatino Linotype", Georgia, serif';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("OPEN WORKSHOP", b.x, b.y + 1 - hoverBoost * 2);
      ctx.restore();
    }

    _drawMuteButton(ctx) {
      const m = this.muteButton;
      const muted = this.context.store.get().muted;
      ctx.save();
      ctx.fillStyle = m.hovered ? "rgba(92, 62, 26, 0.9)" : "rgba(44, 26, 14, 0.85)";
      ctx.strokeStyle = m.hovered ? "#f6db96" : "#a87a30";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = muted ? "#c98b79" : "#f6db96";
      ctx.font = '700 13px Consolas, "Courier New", monospace';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(muted ? "OFF" : "SND", m.x, m.y + 1);
      ctx.restore();
    }

    _startGame() {
      this.context.audio.unlock();
      this.context.audio.playLeverClick();
      this.context.audio.playChordBloom([220, 277.18, 329.63, 440], 3);
      this.context.sceneManager.switchTo("workshop");
    }

    onKeyDown(code, _e, isRepeat) {
      if (isRepeat) return;
      if (code === "Enter" || code === "Space") {
        this._startGame();
      } else if (code === "KeyM") {
        const muted = this.context.store.toggleMute();
        this.context.audio.setMuted(muted);
      } else if (code === "F3") {
        this.context.store.toggleDebugHud();
      }
    }

    onPointerMove(pointer) {
      const b = this.playButton;
      b.hovered =
        pointer.x >= b.x - b.w * 0.5 &&
        pointer.x <= b.x + b.w * 0.5 &&
        pointer.y >= b.y - b.h * 0.5 &&
        pointer.y <= b.y + b.h * 0.5;

      this.muteButton.hovered = Math.hypot(pointer.x - this.muteButton.x, pointer.y - this.muteButton.y) <= this.muteButton.r;
      this.context.scaler.canvas.style.cursor = (b.hovered || this.muteButton.hovered) ? "pointer" : "default";
    }

    onPointerDown(pointer) {
      this.context.audio.unlock();
      if (Math.hypot(pointer.x - this.muteButton.x, pointer.y - this.muteButton.y) <= this.muteButton.r) {
        const muted = this.context.store.toggleMute();
        this.context.audio.setMuted(muted);
        return;
      }

      const b = this.playButton;
      if (
        pointer.x >= b.x - b.w * 0.5 &&
        pointer.x <= b.x + b.w * 0.5 &&
        pointer.y >= b.y - b.h * 0.5 &&
        pointer.y <= b.y + b.h * 0.5
      ) {
        this._startGame();
        return;
      }

      // Allow playfully plucking any aperture machine right on the title screen
      for (const m of this.machines) {
        if (m.hitTest(pointer.x, pointer.y)) {
          m.pluck(0.85, false, false);
          this.context.audio.playPluck(m.spec.stringFreqs[1], m.aperture, true);
          this.context.particles.spawnWaveRing(m.x, m.y, 44, 172, m.spec.glow, 3, 0.72);
          break;
        }
      }
    }
  }

  LG.TitleScene = TitleScene;
})(window.LuthierGame);
