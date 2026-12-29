/* ==========================================================================
   Particle & Acoustic Effects — Dust Motes, Rosin Sparks, Waves & Callouts
   ========================================================================== */
window.LuthierGame = window.LuthierGame || {};

(function (LG) {
  const { Config } = LG;

  class WorkshopParticles {
    constructor() {
      this.dust = [];
      this.sparks = [];
      this.rings = [];
      this.arcs = [];
      this.texts = [];
      this._seedDust();
    }

    _seedDust() {
      this.dust = [];
      for (let i = 0; i < 62; i++) {
        const depth = Math.random(); // 0 = far fine dust, 1 = near soft sunlit bokeh mote
        this.dust.push({
          x: Math.random() * Config.WORLD_WIDTH,
          y: Math.random() * Config.WORLD_HEIGHT,
          r: 0.7 + depth * 3.1,
          vx: 6 + depth * 18,
          vy: -3 + Math.random() * 8,
          alpha: 0.08 + (1 - Math.abs(depth - 0.55)) * 0.34,
          phase: Math.random() * Math.PI * 2,
          bokeh: depth > 0.78
        });
      }
    }

    resetEffects() {
      this.sparks = [];
      this.rings = [];
      this.arcs = [];
      this.texts = [];
    }

    spawnRosinBurst(x, y, color = "#ffcf78", count = 18, speed = 170) {
      if (this.sparks.length > 90) this.sparks.splice(0, this.sparks.length - 90);
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
        const mag = speed * (0.35 + Math.random() * 0.85);
        this.sparks.push({
          x,
          y,
          vx: Math.cos(angle) * mag,
          vy: Math.sin(angle) * mag - 24,
          r: 1.5 + Math.random() * 3.0,
          life: 0,
          maxLife: 0.45 + Math.random() * 0.45,
          color
        });
      }
    }

    spawnWaveRing(x, y, startR, endR, color = "#ffcf78", lineWidth = 4, duration = 0.68) {
      if (this.rings.length > 24) this.rings.shift();
      this.rings.push({
        x,
        y,
        startR,
        endR,
        color,
        lineWidth,
        life: 0,
        maxLife: duration
      });
    }

    spawnResonanceArc(x1, y1, x2, y2, color = "#ffde8a", duration = 0.65) {
      this.arcs.push({
        x1,
        y1,
        x2,
        y2,
        color,
        life: 0,
        maxLife: duration,
        seed: Math.random() * Math.PI * 2
      });
    }

    spawnFloatingText(x, y, text, color = "#ffe39e", size = 24) {
      if (this.texts.length > 14) this.texts.shift();
      this.texts.push({
        x,
        y,
        text,
        color,
        size,
        life: 0,
        maxLife: 1.05
      });
    }

    update(dt) {
      // Drifting sunlit sawdust motes
      for (const d of this.dust) {
        d.phase += dt * 1.4;
        d.x += (d.vx + Math.sin(d.phase) * 7) * dt;
        d.y += (d.vy + Math.cos(d.phase * 0.8) * 5) * dt;
        if (d.x > Config.WORLD_WIDTH + 20) d.x = -20;
        if (d.y < -20) d.y = Config.WORLD_HEIGHT + 20;
        if (d.y > Config.WORLD_HEIGHT + 20) d.y = -20;
      }

      // Rosin / brass sparks
      for (let i = this.sparks.length - 1; i >= 0; i--) {
        const s = this.sparks[i];
        s.life += dt;
        if (s.life >= s.maxLife) {
          this.sparks.splice(i, 1);
          continue;
        }
        s.vy += 120 * dt;
        s.vx *= Math.pow(0.28, dt);
        s.x += s.vx * dt;
        s.y += s.vy * dt;
      }

      // Expanding soundwave rings
      for (let i = this.rings.length - 1; i >= 0; i--) {
        const r = this.rings[i];
        r.life += dt;
        if (r.life >= r.maxLife) {
          this.rings.splice(i, 1);
        }
      }

      // Harmonic sympathetic arcs linking machines
      for (let i = this.arcs.length - 1; i >= 0; i--) {
        const a = this.arcs[i];
        a.life += dt;
        if (a.life >= a.maxLife) {
          this.arcs.splice(i, 1);
        }
      }

      // Floating callout labels
      for (let i = this.texts.length - 1; i >= 0; i--) {
        const t = this.texts[i];
        t.life += dt;
        t.y -= 44 * dt;
        if (t.life >= t.maxLife) {
          this.texts.splice(i, 1);
        }
      }
    }

    renderBehind(ctx) {
      // Sympathetic resonance arcs glowing between apertures
      for (const a of this.arcs) {
        const p = a.life / a.maxLife;
        const alpha = Math.pow(1 - p, 1.5);
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.strokeStyle = a.color;
        ctx.globalAlpha = alpha * 0.85;
        ctx.lineWidth = 4 * (1 - p * 0.5);
        ctx.beginPath();
        const midX = (a.x1 + a.x2) * 0.5;
        const midY = Math.min(a.y1, a.y2) - 96 - Math.sin(p * Math.PI) * 26;
        const segments = 28;
        for (let i = 0; i <= segments; i++) {
          const t = i / segments;
          const inv = 1 - t;
          const bx = inv * inv * a.x1 + 2 * inv * t * midX + t * t * a.x2;
          const by = inv * inv * a.y1 + 2 * inv * t * midY + t * t * a.y2;
          const wave = Math.sin(t * Math.PI * 6 + a.life * 28 + a.seed) * 9 * Math.sin(t * Math.PI) * (1 - p);
          if (i === 0) ctx.moveTo(bx, by + wave);
          else ctx.lineTo(bx, by + wave);
        }
        ctx.stroke();

        ctx.globalAlpha = alpha * 0.35;
        ctx.lineWidth = 12 * (1 - p * 0.4);
        ctx.stroke();
        ctx.restore();
      }
    }

    renderFront(ctx) {
      // Expanding acoustic rings
      for (const r of this.rings) {
        const p = r.life / r.maxLife;
        const ease = 1 - Math.pow(1 - p, 3);
        const radius = r.startR + (r.endR - r.startR) * ease;
        const alpha = (1 - p) * 0.8;
        ctx.save();
        ctx.strokeStyle = r.color;
        ctx.globalAlpha = alpha;
        ctx.lineWidth = Math.max(0.8, r.lineWidth * (1 - p * 0.65));
        ctx.beginPath();
        ctx.arc(r.x, r.y, radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Rosin dust bursts
      for (const s of this.sparks) {
        const p = s.life / s.maxLife;
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.fillStyle = s.color;
        ctx.globalAlpha = (1 - p) * 0.92;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r * (1 - p * 0.5), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Ambient drifting dust motes & near soft bokeh specks in sunbeams
      for (const d of this.dust) {
        const twinkle = 0.72 + Math.sin(d.phase * 1.5) * 0.28;
        const a = d.alpha * twinkle;
        ctx.save();
        if (d.bokeh) {
          const g = ctx.createRadialGradient(d.x, d.y, 0, d.x, d.y, d.r * 1.8);
          g.addColorStop(0, `rgba(255, 238, 192, ${(a * 0.85).toFixed(3)})`);
          g.addColorStop(1, "rgba(255, 224, 152, 0)");
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(d.x, d.y, d.r * 1.8, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = `rgba(255, 236, 186, ${a.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Floating callout texts
      for (const t of this.texts) {
        const p = t.life / t.maxLife;
        const alpha = p < 0.2 ? p / 0.2 : Math.pow(1 - (p - 0.2) / 0.8, 1.3);
        ctx.save();
        ctx.globalAlpha = Math.max(0, alpha);
        ctx.font = `700 ${t.size}px "Palatino Linotype", Georgia, serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.lineWidth = 4;
        ctx.strokeStyle = "rgba(26, 14, 7, 0.88)";
        ctx.strokeText(t.text, t.x, t.y);
        ctx.fillStyle = t.color;
        ctx.fillText(t.text, t.x, t.y);
        ctx.restore();
      }
    }
  }

  LG.WorkshopParticles = WorkshopParticles;
})(window.LuthierGame);
