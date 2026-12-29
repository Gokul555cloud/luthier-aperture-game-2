/* ==========================================================================
   Central Acoustic Pressure Gauge — Safe, Warning & Critical Redline Zones
   ========================================================================== */
window.LuthierGame = window.LuthierGame || {};

(function (LG) {
  const { Config } = LG;

  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  class PressureGauge {
    constructor(x = 640, y = 176, radius = 52) {
      this.x = x;
      this.y = y;
      this.radius = radius;

      // Normalized pressure 0.0 .. 1.0
      this.pressure = 0.12;
      this.displayPressure = 0.12;
      this.needleVel = 0;

      // Feedback states
      this.spikeFlash = 0;
      this.ventFlash = 0;
      this.criticalPulse = 0;
      this.wasCritical = false;

      // Rising pressurized steam wisps from side brass relief valves
      this.steam = [];
      this._steamTimer = 0;
    }

    reset() {
      this.pressure = 0.12;
      this.displayPressure = 0.12;
      this.needleVel = 0;
      this.spikeFlash = 0;
      this.ventFlash = 0;
      this.criticalPulse = 0;
      this.wasCritical = false;
      this.steam = [];
      this._steamTimer = 0;
    }

    getZone(val = this.pressure) {
      if (val >= Config.PRESSURE_CRITICAL_ZONE) return "CRITICAL";
      if (val >= Config.PRESSURE_WARN_ZONE) return "WARNING";
      return "SAFE";
    }

    // Returns { overpressure, enteredCritical, zone }
    addPressure(amount) {
      const prevZone = this.getZone(this.pressure);
      this.pressure = clamp(this.pressure + amount, 0, 1);
      this.spikeFlash = 1.0;
      this._emitSteam(amount >= 0.18 ? 10 : 5, amount >= 0.18 ? 1.0 : 0.65);

      const zone = this.getZone(this.pressure);
      const enteredCritical = prevZone !== "CRITICAL" && zone === "CRITICAL";
      const overpressure = this.pressure >= 1.0;
      if (overpressure) {
        this._emitSteam(20, 1.4);
      }
      return { overpressure, enteredCritical, zone };
    }

    releasePressure(amount) {
      const prev = this.pressure;
      this.pressure = clamp(this.pressure - amount, 0.06, 1);
      if (prev - this.pressure > 0.02) {
        this.ventFlash = 1.0;
        this._emitSteam(6, 0.55, true);
      }
      return this.getZone(this.pressure);
    }

    setPostBlowout() {
      this.pressure = 0.46;
      this.spikeFlash = 1.0;
      this._emitSteam(22, 1.5);
    }

    _emitSteam(count, power = 1.0, cool = false) {
      for (let i = 0; i < count; i++) {
        const side = i % 2 === 0 ? -1 : 1;
        this.steam.push({
          x: this.x + side * (this.radius + 8),
          y: this.y - 6 + (Math.random() - 0.5) * 10,
          vx: side * (32 + Math.random() * 68) * power,
          vy: -(36 + Math.random() * 72) * power,
          r: 4 + Math.random() * 7,
          life: 0,
          maxLife: 0.55 + Math.random() * 0.45,
          cool
        });
      }
    }

    update(dt, passiveCooling = true) {
      // Gentle natural pressure bleed during calm play
      if (passiveCooling && this.pressure > 0.08) {
        const rate = this.getZone() === "CRITICAL"
          ? Config.PRESSURE_PASSIVE_VENT * 0.55
          : Config.PRESSURE_PASSIVE_VENT;
        this.pressure = Math.max(0.08, this.pressure - rate * dt);
      }

      // Critically-damped spring needle motion with slight kick
      const stepDt = Math.min(0.05, dt);
      const force = (this.pressure - this.displayPressure) * 210 - this.needleVel * 20;
      this.needleVel += force * stepDt;
      this.displayPressure = clamp(this.displayPressure + this.needleVel * stepDt, 0, 1.03);

      this.spikeFlash = Math.max(0, this.spikeFlash - dt * 2.6);
      this.ventFlash = Math.max(0, this.ventFlash - dt * 2.8);

      const isCrit = this.getZone() === "CRITICAL";
      const isWarn = this.getZone() === "WARNING";
      this.criticalPulse += ((isCrit ? 1 : 0) - this.criticalPulse) * (1 - Math.exp(-8 * dt));

      // Continuous warning steam wisps from side valves in Warning/Critical
      if (isCrit || isWarn) {
        this._steamTimer -= dt;
        if (this._steamTimer <= 0) {
          this._steamTimer = isCrit ? 0.14 : 0.45;
          this._emitSteam(isCrit ? 2 : 1, isCrit ? 0.85 : 0.45, false);
        }
      }

      // Update steam particles
      for (let i = this.steam.length - 1; i >= 0; i--) {
        const s = this.steam[i];
        s.life += dt;
        if (s.life >= s.maxLife) {
          this.steam.splice(i, 1);
          continue;
        }
        s.vx *= Math.pow(0.26, dt);
        s.vy -= 18 * dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.r += dt * 16;
      }

      this.wasCritical = isCrit;
    }

    _valueToAngle(val) {
      // Sweeps 240 degrees across top half of gauge face
      const start = Math.PI * 0.833;
      const sweep = Math.PI * 1.334;
      return start + clamp(val, 0, 1.02) * sweep;
    }

    render(ctx, timeSeconds = 0) {
      const zone = this.getZone();
      const isCrit = zone === "CRITICAL";
      const isWarn = zone === "WARNING";

      // Urgent soft crimson heartbeat edge vignette when pressure reaches CRITICAL redline
      if (this.criticalPulse > 0.04) {
        const beat = 0.55 + Math.abs(Math.sin(timeSeconds * 6.5)) * 0.45;
        const edgeA = this.criticalPulse * 0.24 * beat;
        const W = Config.WORLD_WIDTH;
        const H = Config.WORLD_HEIGHT;
        ctx.save();
        const alertVig = ctx.createRadialGradient(W * 0.5, H * 0.5, 340, W * 0.5, H * 0.5, 760);
        alertVig.addColorStop(0, "rgba(180, 20, 12, 0)");
        alertVig.addColorStop(1, `rgba(210, 34, 20, ${edgeA.toFixed(3)})`);
        ctx.fillStyle = alertVig;
        ctx.fillRect(0, 0, W, H);
        ctx.restore();
      }

      // Render rising steam wisps behind the brass casing
      ctx.save();
      for (const s of this.steam) {
        const p = s.life / s.maxLife;
        const a = (1 - p) * (s.cool ? 0.26 : 0.34);
        ctx.fillStyle = s.cool
          ? `rgba(182, 255, 224, ${a.toFixed(3)})`
          : (isCrit
            ? `rgba(255, 198, 178, ${a.toFixed(3)})`
            : `rgba(245, 232, 212, ${a.toFixed(3)})`);
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Subtle micro-vibration on gauge housing when near critical redline
      const jx = isCrit ? (Math.sin(timeSeconds * 48) * 1.8) : 0;
      const jy = isCrit ? (Math.cos(timeSeconds * 53) * 1.4) : 0;

      ctx.save();
      ctx.translate(this.x + jx, this.y + jy);

      // Vertical brass conduit pipe connecting gauge down to the arched manifold
      const pipeGrad = ctx.createLinearGradient(-10, 0, 10, 0);
      pipeGrad.addColorStop(0, "#5c3e12");
      pipeGrad.addColorStop(0.5, "#e6c373");
      pipeGrad.addColorStop(1, "#4a300d");
      ctx.fillStyle = pipeGrad;
      ctx.fillRect(-7, this.radius - 4, 14, 110);

      // Side brass relief valve nubs
      [-1, 1].forEach((side) => {
        ctx.fillStyle = isCrit ? "#c95a3e" : "#b88430";
        ctx.fillRect(side * (this.radius - 2), -10, side * 12, 10);
        ctx.fillStyle = "#4d310d";
        ctx.beginPath();
        ctx.arc(side * (this.radius + 10), -5, 4.5, 0, Math.PI * 2);
        ctx.fill();
      });

      // Outer drop shadow & alert glow ring
      ctx.fillStyle = "rgba(8, 4, 2, 0.62)";
      ctx.beginPath();
      ctx.arc(2, 6, this.radius + 8, 0, Math.PI * 2);
      ctx.fill();

      if (this.criticalPulse > 0.05 || this.spikeFlash > 0.05 || this.ventFlash > 0.05) {
        const glowColor = this.ventFlash > 0.15 && !isCrit
          ? `rgba(114, 227, 164, ${(this.ventFlash * 0.55).toFixed(3)})`
          : `rgba(255, 76, 56, ${(Math.max(this.criticalPulse * (0.45 + Math.sin(timeSeconds * 11) * 0.2), this.spikeFlash * 0.7)).toFixed(3)})`;
        ctx.save();
        ctx.shadowColor = glowColor;
        ctx.shadowBlur = 22;
        ctx.strokeStyle = glowColor;
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(0, 0, this.radius + 7, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Machined brass outer bezel casing
      const bezel = ctx.createLinearGradient(-this.radius, -this.radius, this.radius, this.radius);
      bezel.addColorStop(0, "#f9e3a8");
      bezel.addColorStop(0.5, "#b3802c");
      bezel.addColorStop(1, "#4d310c");
      ctx.fillStyle = bezel;
      ctx.beginPath();
      ctx.arc(0, 0, this.radius + 6, 0, Math.PI * 2);
      ctx.fill();

      // Warm parchment ivory dial face
      const face = ctx.createRadialGradient(-8, -10, 4, 0, 0, this.radius);
      face.addColorStop(0, "#f6ebd2");
      face.addColorStop(0.75, "#e0caa0");
      face.addColorStop(1, "#b89c6c");
      ctx.fillStyle = face;
      ctx.beginPath();
      ctx.arc(0, 0, this.radius - 1, 0, Math.PI * 2);
      ctx.fill();

      // Three unmistakable colored pressure zone arcs: SAFE | WARNING | CRITICAL
      const arcR = this.radius - 11;
      const drawArc = (v0, v1, color, width = 8) => {
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.lineCap = "butt";
        ctx.beginPath();
        ctx.arc(0, 0, arcR, this._valueToAngle(v0), this._valueToAngle(v1));
        ctx.stroke();
      };

      drawArc(0, Config.PRESSURE_WARN_ZONE, "#2fa568", 8);
      drawArc(Config.PRESSURE_WARN_ZONE, Config.PRESSURE_CRITICAL_ZONE, "#e09222", 8);
      drawArc(Config.PRESSURE_CRITICAL_ZONE, 1.0, isCrit ? "#ff3b2f" : "#bf2c22", isCrit ? 10 : 8);

      // Fine tick marks along dial scale
      for (let i = 0; i <= 10; i++) {
        const a = this._valueToAngle(i / 10);
        const major = i % 2 === 0;
        ctx.strokeStyle = i >= 8 ? "#7a140e" : "#3a2410";
        ctx.lineWidth = major ? 1.8 : 1.0;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * (arcR - (major ? 7 : 4)), Math.sin(a) * (arcR - (major ? 7 : 4)));
        ctx.lineTo(Math.cos(a) * (arcR + 4.5), Math.sin(a) * (arcR + 4.5));
        ctx.stroke();
      }

      // Engraved dial header & zone status readout
      ctx.fillStyle = "#3a2210";
      ctx.font = '700 8.5px Consolas, "Courier New", monospace';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("PRESSURE", 0, -14);

      const zoneColor = isCrit ? "#b81d14" : (isWarn ? "#99580e" : "#1c6b42");
      ctx.fillStyle = zoneColor;
      ctx.font = '700 10px Consolas, "Courier New", monospace';
      ctx.fillText(isCrit ? "REDLINE!" : zone, 0, 26);

      // Numeric % pill centered on lower dial face
      ctx.fillStyle = "rgba(32, 18, 8, 0.88)";
      ctx.beginPath();
      ctx.roundRect(-20, 32, 40, 14, 6);
      ctx.fill();
      ctx.fillStyle = isCrit ? "#ff9b8f" : (isWarn ? "#ffd580" : "#b5ffd4");
      ctx.font = '700 9.5px Consolas, "Courier New", monospace';
      ctx.fillText(`${Math.round(this.pressure * 100)}%`, 0, 39.5);

      // Animated Brass Needle with subtle redline tremble
      const jitter = isCrit ? Math.sin(timeSeconds * 44) * 0.035 : (isWarn ? Math.sin(timeSeconds * 18) * 0.009 : 0);
      const needleA = this._valueToAngle(this.displayPressure + jitter);
      ctx.save();
      ctx.rotate(needleA);
      ctx.fillStyle = "rgba(18, 8, 2, 0.35)";
      ctx.beginPath();
      ctx.moveTo(-10, -2 + 2);
      ctx.lineTo(arcR + 2, 0 + 2);
      ctx.lineTo(-10, 2 + 2);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = isCrit ? "#c42117" : "#24140a";
      ctx.beginPath();
      ctx.moveTo(-10, -2.5);
      ctx.lineTo(arcR + 2, 0);
      ctx.lineTo(-10, 2.5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Center brass pivot cap
      const cap = ctx.createRadialGradient(-2, -2, 1, 0, 0, 7);
      cap.addColorStop(0, "#fff2c2");
      cap.addColorStop(1, "#704d16");
      ctx.fillStyle = cap;
      ctx.beginPath();
      ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
      ctx.fill();

      // Curved glass specular sheen across upper face
      ctx.fillStyle = "rgba(255, 250, 232, 0.20)";
      ctx.beginPath();
      ctx.ellipse(-10, -20, 28, 12, -0.35, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }
  }

  LG.PressureGauge = PressureGauge;
})(window.LuthierGame);
