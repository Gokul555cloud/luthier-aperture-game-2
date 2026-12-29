/* ==========================================================================
   Soundboard-Fret Aperture Machine — Mechanical Iris, Frets & Brass Vernier
   ========================================================================== */
window.LuthierGame = window.LuthierGame || {};

(function (LG) {
  const { Config } = LG;

  function clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
  }

  class ApertureMachine {
    constructor(spec, textures) {
      this.spec = spec;
      this.id = spec.id;
      this.x = spec.x;
      this.y = spec.y;
      this.radius = spec.radius;
      this.innerMaxRadius = spec.innerMaxRadius;
      this.innerMinRadius = spec.innerMinRadius;
      this.textures = textures;

      // Aperture state: 0 (closed) .. 1 (wide open)
      this.aperture = spec.initialAperture;
      this.displayAperture = spec.initialAperture;

      // Order target state
      this.target = null; // null if inactive in current commission
      this.tolerance = Config.BASE_TOLERANCE;
      this.aligned = false;
      this.wasAligned = false;
      this.completed = false;
      this.hovered = false;
      this.selected = false;
      this.dragging = false;

      // Mechanical creep / drift (introduced in later stages)
      this.driftPhase = Math.random() * Math.PI * 2;
      this.driftRate = 0;

      // Fret string vibration physics (4 tuned wires)
      this.strings = [0, 1, 2, 3].map((idx) => ({
        offset: (idx - 1.5) * 18,
        amp: 0,
        phase: 0,
        freq: 36 + idx * 9,
        glow: 0
      }));

      // Visual pulse / feedback
      this.flash = 0;
      this.rejectFlash = 0;
      this.glowPulse = 0;
      this.bezelAngle = 0;
    }

    reset(initialAperture = this.spec.initialAperture) {
      this.aperture = initialAperture;
      this.displayAperture = initialAperture;
      this.target = null;
      this.tolerance = Config.BASE_TOLERANCE;
      this.aligned = false;
      this.wasAligned = false;
      this.completed = false;
      this.driftRate = 0;
      this.flash = 0;
      this.rejectFlash = 0;
      for (const s of this.strings) {
        s.amp = 0;
        s.glow = 0;
      }
    }

    setOrderTarget(target, tolerance, driftRate = 0) {
      this.target = target;
      this.tolerance = tolerance;
      this.completed = false;
      this.driftRate = driftRate;
      this._evaluateAlignment();
      this.wasAligned = this.aligned;
    }

    clearTarget() {
      this.target = null;
      this.aligned = false;
      this.wasAligned = false;
      this.completed = false;
      this.driftRate = 0;
    }

    setAperture(value) {
      this.aperture = clamp(value, 0.02, 0.98);
      this._evaluateAlignment();
    }

    adjustAperture(delta) {
      this.setAperture(this.aperture + delta);
    }

    _evaluateAlignment() {
      if (this.target === null || this.completed) {
        this.aligned = false;
        return;
      }
      const dist = Math.abs(this.aperture - this.target);
      this.aligned = dist <= this.tolerance;
    }

    getAccuracy() {
      if (this.target === null) return 0;
      const dist = Math.abs(this.aperture - this.target);
      return clamp(1 - dist / (this.tolerance * 1.15), 0, 1);
    }

    pluck(power = 1.0, isSuccess = false, isMiss = false) {
      for (let i = 0; i < this.strings.length; i++) {
        const s = this.strings[i];
        s.amp = (7.5 + i * 1.2) * power;
        s.phase = i * 0.4;
        s.glow = isSuccess ? 1.0 : (isMiss ? 0.2 : 0.65);
      }
      if (isSuccess) {
        this.flash = 1.0;
      } else if (isMiss) {
        this.rejectFlash = 1.0;
      }
    }

    hitTest(wx, wy) {
      const dist = Math.hypot(wx - this.x, wy - this.y);
      if (dist <= this.innerMaxRadius * 0.72) return "center";
      if (dist <= this.radius + 14) return "ring";
      return null;
    }

    update(dt, timeSeconds, canDrift = true) {
      // Gentle mechanical creep on higher stages while dragging isn't active
      if (canDrift && !this.dragging && !this.completed && this.target !== null && this.driftRate > 0) {
        this.driftPhase += dt * 0.95;
        const delta = Math.sin(this.driftPhase) * this.driftRate * dt;
        this.setAperture(this.aperture + delta);
      } else {
        this._evaluateAlignment();
      }

      // Smooth spring display interpolation for the iris blades
      const lerp = 1 - Math.exp(-16 * dt);
      this.displayAperture += (this.aperture - this.displayAperture) * lerp;
      this.bezelAngle += (this.aperture - this.bezelAngle) * lerp;

      // Glow & flash decay
      const targetGlow = this.aligned ? 1 : (this.completed ? 0.6 : 0);
      this.glowPulse += (targetGlow - this.glowPulse) * (1 - Math.exp(-9 * dt));
      this.flash = Math.max(0, this.flash - dt * 2.2);
      this.rejectFlash = Math.max(0, this.rejectFlash - dt * 2.8);

      // Update vibrating fret wires
      for (const s of this.strings) {
        if (s.amp > 0.05) {
          s.phase += dt * s.freq;
          s.amp *= Math.pow(0.055, dt);
        } else if (this.aligned) {
          // Subtle sympathetic hum vibration when tuned into the sweet spot
          s.phase += dt * (s.freq * 0.6);
          s.amp = 0.85 + Math.sin(timeSeconds * 8 + this.id) * 0.35;
        } else {
          s.amp = 0;
        }
        s.glow = Math.max(this.aligned ? 0.52 : 0, s.glow - dt * 1.4);
      }

      const justAligned = this.aligned && !this.wasAligned;
      this.wasAligned = this.aligned;
      return { justAligned };
    }

    render(ctx, timeSeconds = 0, options = {}) {
      const { x, y, radius } = this;
      const openRadius = this.innerMinRadius + (this.innerMaxRadius - this.innerMinRadius) * this.displayAperture;
      this.restingVisual = Boolean(options.showRestDim && this.target === null);

      ctx.save();
      ctx.translate(x, y);

      // 1. Cast shadow onto the walnut workbench
      ctx.save();
      ctx.fillStyle = "rgba(10, 5, 2, 0.52)";
      ctx.beginPath();
      ctx.ellipse(6, 16, radius + 12, radius + 4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // 2. Selection / Alignment Ambient Aura
      if (this.glowPulse > 0.04 || this.flash > 0.04 || this.selected || this.hovered) {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        const auraColor = this.rejectFlash > 0.1
          ? `rgba(255, 96, 72, ${(this.rejectFlash * 0.45).toFixed(3)})`
          : this.completed
            ? "rgba(114, 227, 164, 0.28)"
            : this.aligned
              ? `rgba(114, 227, 164, ${(0.28 + Math.sin(timeSeconds * 7) * 0.08).toFixed(3)})`
              : this.selected
                ? "rgba(255, 206, 120, 0.16)"
                : "rgba(255, 206, 120, 0.10)";
        const aura = ctx.createRadialGradient(0, 0, radius - 26, 0, 0, radius + 34);
        aura.addColorStop(0, auraColor);
        aura.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(0, 0, radius + 34, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 3. Tonewood Soundboard Body (rounded octagonal housing clipped to wood texture)
      const bodyW = radius * 2.04;
      const bodyH = radius * 2.04;
      const chamfer = radius * 0.34;
      this._traceOctagon(ctx, bodyW * 0.5, bodyH * 0.5, chamfer);

      ctx.save();
      ctx.clip();
      const wood = this.textures.get(this.spec.woodType);
      ctx.drawImage(wood, -bodyW * 0.5, -bodyH * 0.5, bodyW, bodyH);

      // Subtle bevel shading across soundboard face
      const faceShade = ctx.createLinearGradient(-radius, -radius, radius, radius);
      faceShade.addColorStop(0, "rgba(255, 232, 186, 0.22)");
      faceShade.addColorStop(0.5, "rgba(0, 0, 0, 0)");
      faceShade.addColorStop(1, "rgba(20, 9, 4, 0.34)");
      ctx.fillStyle = faceShade;
      ctx.fillRect(-bodyW * 0.5, -bodyH * 0.5, bodyW, bodyH);

      // Gentle dimming overlay when machine is resting (clear visual hierarchy vs active rigs)
      if (this.restingVisual) {
        ctx.fillStyle = "rgba(18, 10, 5, 0.34)";
        ctx.fillRect(-bodyW * 0.5, -bodyH * 0.5, bodyW, bodyH);
      }
      ctx.restore();

      // Overhead pendant lamp rim highlight along the top bevel edges
      ctx.save();
      ctx.strokeStyle = this.restingVisual
        ? "rgba(246, 219, 150, 0.16)"
        : (this.aligned ? "rgba(174, 255, 210, 0.78)" : "rgba(255, 234, 174, 0.62)");
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-bodyW * 0.5 + chamfer, -bodyH * 0.5 + 1);
      ctx.lineTo(bodyW * 0.5 - chamfer, -bodyH * 0.5 + 1);
      ctx.stroke();
      ctx.restore();

      // Brass edge molding around soundboard housing
      this._traceOctagon(ctx, bodyW * 0.5, bodyH * 0.5, chamfer);
      ctx.strokeStyle = this.aligned
        ? "#8ef0b8"
        : (this.selected ? "#f6db96" : (this.restingVisual ? "#664a22" : "#a87a32"));
      ctx.lineWidth = this.selected || this.aligned ? 5 : 3.5;
      ctx.stroke();

      // Corner brass mounting bolts
      const boltDist = radius * 0.78;
      for (let i = 0; i < 4; i++) {
        const a = Math.PI * 0.25 + i * Math.PI * 0.5;
        const bx = Math.cos(a) * boltDist;
        const by = Math.sin(a) * boltDist;
        ctx.fillStyle = "#4d3210";
        ctx.beginPath();
        ctx.arc(bx, by, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#e8c474";
        ctx.beginPath();
        ctx.arc(bx - 1, by - 1, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }

      // 4. Outer Vernier Brass Bezel & Target Arc Gauge
      this._drawVernierBezel(ctx, radius - 4, timeSeconds);

      // 5. Mother-of-pearl inlay rosette ring
      ctx.save();
      ctx.strokeStyle = "rgba(220, 235, 236, 0.55)";
      ctx.lineWidth = 3.5;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.arc(0, 0, this.innerMaxRadius + 11, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // 6. Deep Acoustic Cavity interior + warm inner glow when aligned
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, this.innerMaxRadius + 4, 0, Math.PI * 2);
      ctx.clip();

      const cavGrad = ctx.createRadialGradient(0, -10, 6, 0, 0, this.innerMaxRadius + 4);
      if (this.aligned || this.completed) {
        cavGrad.addColorStop(0, "#3a4d34");
        cavGrad.addColorStop(0.55, "#192014");
        cavGrad.addColorStop(1, "#090704");
      } else {
        cavGrad.addColorStop(0, "#2c1b10");
        cavGrad.addColorStop(0.6, "#140b06");
        cavGrad.addColorStop(1, "#080402");
      }
      ctx.fillStyle = cavGrad;
      ctx.fillRect(-this.innerMaxRadius - 6, -this.innerMaxRadius - 6, (this.innerMaxRadius + 6) * 2, (this.innerMaxRadius + 6) * 2);

      // Subtle inner brass label engraving inside soundhole
      ctx.strokeStyle = this.aligned ? "rgba(114, 227, 164, 0.28)" : "rgba(246, 219, 150, 0.14)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(0, 0, 28, 0, Math.PI * 2);
      ctx.stroke();

      // 7. Articulated 8-Blade Brass Iris Aperture
      this._drawIrisBlades(ctx, openRadius, this.innerMaxRadius + 6);

      // 8. Tuned Fret Wires / Vibrating Strings spanning across the aperture
      this._drawFretStrings(ctx, timeSeconds);

      // Inner flash bloom on strike
      if (this.flash > 0.01) {
        ctx.fillStyle = `rgba(255, 240, 178, ${(this.flash * 0.45).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(0, 0, this.innerMaxRadius + 4, 0, Math.PI * 2);
        ctx.fill();
      }
      if (this.rejectFlash > 0.01) {
        ctx.fillStyle = `rgba(255, 86, 62, ${(this.rejectFlash * 0.35).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(0, 0, this.innerMaxRadius + 4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Brass inner lip ring framing the soundhole
      const lipGrad = ctx.createLinearGradient(-this.innerMaxRadius, -this.innerMaxRadius, this.innerMaxRadius, this.innerMaxRadius);
      lipGrad.addColorStop(0, "#f9e09d");
      lipGrad.addColorStop(0.5, "#a67628");
      lipGrad.addColorStop(1, "#5c3e12");
      ctx.strokeStyle = lipGrad;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(0, 0, this.innerMaxRadius + 4, 0, Math.PI * 2);
      ctx.stroke();

      // 9. Engraved Brass Nameplate below the machine
      this._drawNameplate(ctx);

      ctx.restore();
    }

    _traceOctagon(ctx, hw, hh, c) {
      ctx.beginPath();
      ctx.moveTo(-hw + c, -hh);
      ctx.lineTo(hw - c, -hh);
      ctx.lineTo(hw, -hh + c);
      ctx.lineTo(hw, hh - c);
      ctx.lineTo(hw - c, hh);
      ctx.lineTo(-hw + c, hh);
      ctx.lineTo(-hw, hh - c);
      ctx.lineTo(-hw, -hh + c);
      ctx.closePath();
    }

    _valueToAngle(val) {
      // Sweeps 250 degrees across the top-to-sides dial arc
      const start = Math.PI * 0.80;
      const sweep = Math.PI * 1.40;
      return start + clamp(val, 0, 1) * sweep;
    }

    _drawVernierBezel(ctx, r, timeSeconds) {
      const startAngle = this._valueToAngle(0);
      const endAngle = this._valueToAngle(1);

      // Recessed dark gauge track
      ctx.strokeStyle = "rgba(22, 12, 6, 0.82)";
      ctx.lineWidth = 14;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.arc(0, 0, r - 6, startAngle, endAngle);
      ctx.stroke();

      // Fine tick marks along the dial
      ctx.save();
      for (let i = 0; i <= 20; i++) {
        const a = this._valueToAngle(i / 20);
        const major = i % 5 === 0;
        const r1 = r - (major ? 14 : 10);
        const r2 = r + (major ? 2 : 0);
        ctx.strokeStyle = major ? "rgba(246, 219, 150, 0.85)" : "rgba(246, 219, 150, 0.35)";
        ctx.lineWidth = major ? 2 : 1;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * r1, Math.sin(a) * r1);
        ctx.lineTo(Math.cos(a) * r2, Math.sin(a) * r2);
        ctx.stroke();
      }
      ctx.restore();

      // Target Sweet Spot Arc Band
      if (this.target !== null) {
        const tMin = clamp(this.target - this.tolerance, 0, 1);
        const tMax = clamp(this.target + this.tolerance, 0, 1);
        const aMin = this._valueToAngle(tMin);
        const aMax = this._valueToAngle(tMax);
        const aCenter = this._valueToAngle(this.target);

        ctx.save();
        if (this.completed) {
          ctx.strokeStyle = "#72e3a4";
          ctx.globalAlpha = 0.85;
        } else if (this.aligned) {
          ctx.strokeStyle = "#72e3a4";
          ctx.shadowColor = "#72e3a4";
          ctx.shadowBlur = 14 + Math.sin(timeSeconds * 8) * 4;
        } else {
          ctx.strokeStyle = "#ffbe4f";
          ctx.shadowColor = "#ff9d2b";
          ctx.shadowBlur = 8;
        }
        ctx.lineWidth = 10;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.arc(0, 0, r - 6, aMin, aMax);
        ctx.stroke();

        // Crisp target center pip
        ctx.shadowBlur = 0;
        ctx.fillStyle = this.aligned || this.completed ? "#eafff2" : "#fff1c7";
        ctx.beginPath();
        ctx.arc(Math.cos(aCenter) * (r - 6), Math.sin(aCenter) * (r - 6), 3.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Live Aperture Brass Needle / Knob on the Bezel
      const curAngle = this._valueToAngle(this.displayAperture);
      const kx = Math.cos(curAngle) * (r - 6);
      const ky = Math.sin(curAngle) * (r - 6);

      ctx.save();
      ctx.fillStyle = "rgba(10, 5, 2, 0.55)";
      ctx.beginPath();
      ctx.arc(kx + 1.5, ky + 2.5, 10, 0, Math.PI * 2);
      ctx.fill();

      const knobGrad = ctx.createRadialGradient(kx - 2.5, ky - 2.5, 1, kx, ky, 10);
      if (this.aligned || this.completed) {
        knobGrad.addColorStop(0, "#d7ffe8");
        knobGrad.addColorStop(0.6, "#3bc47d");
        knobGrad.addColorStop(1, "#185936");
      } else {
        knobGrad.addColorStop(0, "#fff0bd");
        knobGrad.addColorStop(0.6, "#d49b3b");
        knobGrad.addColorStop(1, "#66430f");
      }
      ctx.fillStyle = knobGrad;
      ctx.beginPath();
      ctx.arc(kx, ky, this.dragging ? 11.5 : 9.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#3a2408";
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.restore();
    }

    _drawIrisBlades(ctx, openR, outerR) {
      const bladeCount = 8;
      const rotationOffset = this.displayAperture * 0.58;

      for (let i = 0; i < bladeCount; i++) {
        const angle = (i / bladeCount) * Math.PI * 2 + rotationOffset;
        const nextAngle = ((i + 1.38) / bladeCount) * Math.PI * 2 + rotationOffset;
        const innerTipAngle = angle + 0.52;

        ctx.save();
        ctx.beginPath();
        // Curved articulated iris blade geometry
        const p1x = Math.cos(angle) * outerR;
        const p1y = Math.sin(angle) * outerR;
        const p2x = Math.cos(nextAngle) * outerR;
        const p2y = Math.sin(nextAngle) * outerR;
        const p3x = Math.cos(innerTipAngle + 0.42) * openR;
        const p3y = Math.sin(innerTipAngle + 0.42) * openR;
        const p4x = Math.cos(innerTipAngle) * openR;
        const p4y = Math.sin(innerTipAngle) * openR;

        ctx.moveTo(p1x, p1y);
        ctx.lineTo(p2x, p2y);
        ctx.quadraticCurveTo(
          Math.cos(innerTipAngle + 0.78) * (openR + 24),
          Math.sin(innerTipAngle + 0.78) * (openR + 24),
          p3x,
          p3y
        );
        ctx.lineTo(p4x, p4y);
        ctx.closePath();

        // Warm brushed bronze-brass blade gradient alternating slightly for depth
        const shade = i % 2 === 0 ? 1 : 0.86;
        const grad = ctx.createLinearGradient(p1x, p1y, p4x, p4y);
        grad.addColorStop(0, `rgb(${Math.round(138 * shade)}, ${Math.round(94 * shade)}, ${Math.round(34 * shade)})`);
        grad.addColorStop(0.55, `rgb(${Math.round(208 * shade)}, ${Math.round(158 * shade)}, ${Math.round(68 * shade)})`);
        grad.addColorStop(1, `rgb(${Math.round(112 * shade)}, ${Math.round(74 * shade)}, ${Math.round(26 * shade)})`);
        ctx.fillStyle = grad;
        ctx.fill();

        ctx.strokeStyle = "rgba(42, 24, 8, 0.78)";
        ctx.lineWidth = 1.6;
        ctx.stroke();

        // Inner chamfer specular highlight
        ctx.strokeStyle = this.aligned ? "rgba(182, 255, 214, 0.55)" : "rgba(255, 232, 168, 0.35)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(p4x, p4y);
        ctx.lineTo(p3x, p3y);
        ctx.stroke();

        // Articulation pivot pin near outer ring
        const pinR = outerR - 11;
        const pinX = Math.cos(angle + 0.14) * pinR;
        const pinY = Math.sin(angle + 0.14) * pinR;
        ctx.fillStyle = "#4d310d";
        ctx.beginPath();
        ctx.arc(pinX, pinY, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#f2d68d";
        ctx.beginPath();
        ctx.arc(pinX - 0.6, pinY - 0.6, 1.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
      }
    }

    _drawFretStrings(ctx, timeSeconds) {
      const span = this.innerMaxRadius + 4;
      for (let i = 0; i < this.strings.length; i++) {
        const s = this.strings[i];
        const yOff = s.offset;
        const disp = Math.sin(s.phase) * s.amp;

        ctx.save();
        // String drop shadow inside cavity
        ctx.strokeStyle = "rgba(0, 0, 0, 0.45)";
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(-span, yOff + 4);
        ctx.quadraticCurveTo(0, yOff + 4 + disp, span, yOff + 4);
        ctx.stroke();

        // Fret wire metallic body
        if (s.glow > 0.15 || this.aligned) {
          ctx.shadowColor = this.completed || this.aligned ? "#72e3a4" : this.spec.glow;
          ctx.shadowBlur = 10 * Math.max(s.glow, 0.45);
        }
        const thickness = 2.4 - i * 0.3;
        ctx.strokeStyle = (this.aligned || this.completed)
          ? "#e3ffef"
          : (s.glow > 0.25 ? "#fff0c0" : "#e5c88e");
        ctx.lineWidth = thickness;
        ctx.beginPath();
        ctx.moveTo(-span, yOff);
        ctx.quadraticCurveTo(0, yOff + disp, span, yOff);
        ctx.stroke();

        // Tiny glowing harmonic shimmer node when aligned
        if (this.aligned) {
          const pulse = 0.55 + Math.sin(timeSeconds * 9 + i * 1.4) * 0.45;
          ctx.fillStyle = `rgba(182, 255, 214, ${(0.45 * pulse).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(0, yOff + disp * 0.5, 3.2, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }

    _drawNameplate(ctx) {
      const py = this.radius + 26;
      const pw = 188;
      const ph = 42;

      ctx.save();
      ctx.fillStyle = "rgba(12, 6, 3, 0.6)";
      ctx.beginPath();
      ctx.roundRect(-pw * 0.5 + 2, py - ph * 0.5 + 3, pw, ph, 7);
      ctx.fill();

      const plateGrad = ctx.createLinearGradient(0, py - ph * 0.5, 0, py + ph * 0.5);
      plateGrad.addColorStop(0, this.selected ? "#6e4d18" : "#442b14");
      plateGrad.addColorStop(1, "#26160a");
      ctx.fillStyle = plateGrad;
      ctx.strokeStyle = this.aligned ? "#72e3a4" : (this.selected ? "#f6db96" : "#a87a30");
      ctx.lineWidth = this.aligned ? 2.4 : 1.6;
      ctx.beginPath();
      ctx.roundRect(-pw * 0.5, py - ph * 0.5, pw, ph, 7);
      ctx.fill();
      ctx.stroke();

      // Machine title
      ctx.fillStyle = "#f7e7c4";
      ctx.font = '700 13px "Palatino Linotype", Georgia, serif';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(`${this.spec.roman} · ${this.spec.name}`, 0, py - 7);

      // Percentage + key hint readout
      const pct = Math.round(this.aperture * 100);
      const status = this.target === null
        ? "REST"
        : (this.completed ? "RINGING" : (this.aligned ? "IN TUNE" : `${pct}%`));
      ctx.fillStyle = this.aligned || this.completed ? "#8ef0b8" : "#dfc28a";
      ctx.font = '600 11px Consolas, "Courier New", monospace';
      ctx.fillText(`[${this.spec.dialKeys}]  ${this.spec.noteName} · ${status}`, 0, py + 10);
      ctx.restore();
    }
  }

  LG.ApertureMachine = ApertureMachine;
})(window.LuthierGame);
