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
      this.apertureVel = 0;

      // Optical-acoustic focus state: 0 (soft diffuse) .. 1 (razor-sharp harmonic)
      this.focus = Config.DEFAULT_FOCUS;
      this.displayFocus = Config.DEFAULT_FOCUS;
      this.focusVel = 0;

      // Phase 09: Interactive 4-fret soundboard register (0..3 -> I..IV)
      this.fret = 1;
      this.displayFret = 1;
      this.fretPulse = 0;
      this.hoveredFret = -1;

      // Order target state
      this.target = null; // null if inactive in current commission
      this.tolerance = Config.BASE_TOLERANCE;
      this.aligned = false;
      this.wasAligned = false;
      this.completed = false;
      this.hovered = false;
      this.hoverZone = null; // "ring" | "center" | "focus" | "plate" | null
      this.selected = false;
      this.dragging = false;
      this.draggingFocus = false;

      // Player action visual feedback states
      this.selectPulse = 0;
      this.dialPulse = 0;
      this.focusPulse = 0;
      this.centerPress = 0;
      this.lastAdjustDir = 0;
      this.lastAdjustTimer = 0;
      this.activeKeyDir = 0; // -1 closing, 0 idle, +1 opening
      this.activeFocusKeyDir = 0; // -1 softening, 0 idle, +1 sharpening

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
      this.shutterSnap = 0; // brief tactile circular shutter blink on capture
      this.glowPulse = 0;
      this.bezelAngle = 0;

      // Phase 06: Moving silhouette target entity inside aperture viewing area
      this.silhouette = new LG.SilhouetteTarget(this.id);
      this.wasCaptureReady = false;
    }

    reset(initialAperture = this.spec.initialAperture) {
      this.aperture = initialAperture;
      this.displayAperture = initialAperture;
      this.apertureVel = 0;
      this.focus = Config.DEFAULT_FOCUS;
      this.displayFocus = Config.DEFAULT_FOCUS;
      this.focusVel = 0;
      this.fret = 1;
      this.displayFret = 1;
      this.fretPulse = 0;
      this.hoveredFret = -1;
      this.target = null;
      this.tolerance = Config.BASE_TOLERANCE;
      this.aligned = false;
      this.wasAligned = false;
      this.completed = false;
      this.driftRate = 0;
      this.flash = 0;
      this.rejectFlash = 0;
      this.shutterSnap = 0;
      this.hoverZone = null;
      this.wasCaptureReady = false;
      this.silhouette.clear();
      this.draggingFocus = false;
      this.selectPulse = 0;
      this.dialPulse = 0;
      this.focusPulse = 0;
      this.centerPress = 0;
      this.lastAdjustDir = 0;
      this.lastAdjustTimer = 0;
      this.activeKeyDir = 0;
      this.activeFocusKeyDir = 0;
      for (const s of this.strings) {
        s.amp = 0;
        s.glow = 0;
      }
    }

    setOrderTarget(target, tolerance, driftRate = 0, stage = 1, orderIndex = 0) {
      this.target = target;
      this.tolerance = tolerance;
      this.completed = false;
      this.driftRate = driftRate;
      this._evaluateAlignment();
      this.wasAligned = this.aligned;
      this.silhouette.spawn(stage, orderIndex);
      this.wasCaptureReady = false;
    }

    clearTarget() {
      this.target = null;
      this.aligned = false;
      this.wasAligned = false;
      this.completed = false;
      this.driftRate = 0;
      this.wasCaptureReady = false;
      this.silhouette.clear();
    }

    setAperture(value) {
      this.aperture = clamp(value, 0.02, 0.98);
      this._evaluateAlignment();
    }

    adjustAperture(delta) {
      this.setAperture(this.aperture + delta);
    }

    setFocus(value) {
      this.focus = clamp(value, 0.0, 1.0);
      this._evaluateAlignment();
    }

    adjustFocus(delta) {
      this.setFocus(this.focus + delta);
    }

    getEffectiveTolerance() {
      // Sharper focus gently widens the resonant sweet spot (up to +20%)
      return this.tolerance * (0.94 + this.focus * 0.26);
    }

    getFocusBonus() {
      // Rewards players dialing sharp harmonic focus with extra purity/score
      return 1 + Math.max(0, this.focus - 0.5) * 0.36;
    }

    _evaluateAlignment() {
      if (this.target === null || this.completed) {
        this.aligned = false;
        return;
      }
      const dist = Math.abs(this.aperture - this.target);
      this.aligned = dist <= this.getEffectiveTolerance();
    }

    getOpenRadius() {
      const baseOpenR = this.innerMinRadius + (this.innerMaxRadius - this.innerMinRadius) * this.displayAperture;
      const snapDip = this.shutterSnap > 0 ? Math.sin(this.shutterSnap * Math.PI) * 0.44 : 0;
      return Math.max(this.innerMinRadius * 0.85, baseOpenR * (1 - snapDip));
    }

    isCaptureReady() {
      if (this.target === null || this.completed || this.shutterSnap > 0.25) return false;
      return Boolean(this.silhouette.captureReady);
    }

    getAccuracy() {
      if (this.target === null) return 0;
      const clarity = this.getClarity();
      const capAcc = this.silhouette.getCaptureAccuracy(clarity);
      // Sharp focus elevates acoustic purity reading slightly
      return clamp(capAcc * (0.88 + this.focus * 0.18), 0, 1);
    }

    // Optical-acoustic silhouette clarity (0 = heavily blurred/ghosted, 1 = razor sharp)
    getClarity() {
      if (this.target === null) return 0;
      if (this.completed) return 1;
      const dist = Math.abs(this.displayAperture - this.target);
      // Aperture directly brings the silhouette into sharp focus
      const apertureNorm = clamp(1 - dist / 0.34, 0, 1);
      const apertureSharp = Math.pow(apertureNorm, 1.32);
      // Focus collar refines final optical peak crispness
      const collarFactor = 0.72 + this.displayFocus * 0.28;
      return clamp(apertureSharp * collarFactor, 0, 1);
    }

    // Signed split-image rangefinder offset (-1..+1) showing direction & distance to lock
    getAlignmentOffset() {
      if (this.target === null || this.completed) return 0;
      return clamp((this.displayAperture - this.target) / 0.38, -1, 1);
    }

    getFocusStateLabel() {
      if (this.target === null) return "REST";
      if (this.completed) return "CAPTURED";
      if (this.silhouette.captureReady) return "CAPTURE!";
      const c = this.getClarity();
      if (this.aligned) return "ALIGN…";
      if (c >= 0.62) return "SOFT";
      if (c >= 0.30) return "HAZY";
      return "BLUR";
    }

    pulseSelect() {
      this.selectPulse = 1.0;
    }

    pulseDial(dir = 0) {
      this.dialPulse = 1.0;
      if (dir !== 0) {
        this.lastAdjustDir = dir > 0 ? 1 : -1;
        this.lastAdjustTimer = 0.55;
      }
    }

    pulseFocus() {
      this.focusPulse = 1.0;
    }

    _getFocusDialLocalPos() {
      const half = this.radius * 1.02;
      return { x: half - 22, y: -half + 22 };
    }

    pluck(power = 1.0, isSuccess = false, isMiss = false) {
      for (let i = 0; i < this.strings.length; i++) {
        const s = this.strings[i];
        s.amp = (7.5 + i * 1.2) * power;
        s.phase = i * 0.4;
        s.glow = isSuccess ? 1.0 : (isMiss ? 0.2 : 0.65);
      }
      this.centerPress = 1.0;
      if (isSuccess) {
        this.flash = 1.0;
        this.shutterSnap = 1.0;
        this.silhouette.markCaptured();
      } else if (isMiss) {
        this.rejectFlash = 1.0;
      }
    }

    setFret(index, shiftAperture = true) {
      const clamped = clamp(Math.round(index), 0, Config.FRETS.length - 1);
      const spec = Config.FRETS[clamped];
      this.fret = clamped;
      this.fretPulse = 1.0;

      // Physically pluck the matching tuned string wire inside the soundhole!
      const s = this.strings[clamped];
      if (s) {
        s.amp = 9.5;
        s.phase = 0;
        s.glow = 1.0;
      }

      // Shift aperture smoothly toward this musical fret register preset
      if (shiftAperture) {
        this.setAperture(spec.aperturePreset);
        this.pulseDial(spec.aperturePreset >= this.displayAperture ? 1 : -1);
      }
      return spec;
    }

    getRecommendedFret() {
      if (this.target === null || this.completed) return -1;
      let bestIdx = 0;
      let bestDist = Infinity;
      for (const f of Config.FRETS) {
        const d = Math.abs(this.target - f.aperturePreset);
        if (d < bestDist) {
          bestDist = d;
          bestIdx = f.index;
        }
      }
      return bestIdx;
    }

    _getFretStripBounds() {
      const w = 132;
      const h = 24;
      return {
        x: -w * 0.5,
        y: this.radius - (this.id === 1 ? 26 : 24),
        w,
        h
      };
    }

    hitTestFret(wx, wy) {
      const dx = wx - this.x;
      const dy = wy - this.y;
      const b = this._getFretStripBounds();
      if (dx >= b.x && dx <= b.x + b.w && dy >= b.y - 3 && dy <= b.y + b.h + 3) {
        const rel = clamp((dx - b.x) / b.w, 0, 0.999);
        return Math.floor(rel * Config.FRETS.length);
      }
      return -1;
    }

    hitTest(wx, wy) {
      const dx = wx - this.x;
      const dy = wy - this.y;

      // Upper-right knurled brass Focus collar thumbwheel
      const fPos = this._getFocusDialLocalPos();
      if (Math.hypot(dx - fPos.x, dy - fPos.y) <= 26) return "focus";

      // Lower inlaid 4-fret soundboard selector strip
      if (this.hitTestFret(wx, wy) !== -1) return "fret";

      const dist = Math.hypot(dx, dy);
      if (dist <= this.innerMaxRadius * 0.72) return "center";
      if (dist <= this.radius + 14) return "ring";
      // Clicking the engraved brass nameplate below selects the machine cleanly
      if (Math.abs(dx) <= 102 && dy >= this.radius + 1 && dy <= this.radius + 58) return "plate";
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

      // Critically-damped spring animation tuned dynamically by active Fret register!
      const fretSpec = Config.FRETS[this.fret] || Config.FRETS[1];
      const stepDt = Math.min(0.05, dt);
      const apertureStiff = fretSpec.stiffness;
      const apertureDamp = fretSpec.damping;
      const aForce = (this.aperture - this.displayAperture) * apertureStiff - this.apertureVel * apertureDamp;
      this.apertureVel += aForce * stepDt;
      this.displayAperture = clamp(this.displayAperture + this.apertureVel * stepDt, 0.0, 1.0);

      // Smooth sliding brass capo interpolation across the 4-fret strip
      this.displayFret += (this.fret - this.displayFret) * (1 - Math.exp(-16 * dt));
      this.fretPulse = Math.max(0, this.fretPulse - dt * 3.0);

      // Smooth damped focus collar interpolation
      const fForce = (this.focus - this.displayFocus) * 240 - this.focusVel * 28;
      this.focusVel += fForce * stepDt;
      this.displayFocus = clamp(this.displayFocus + this.focusVel * stepDt, 0.0, 1.0);

      this.bezelAngle = this.displayAperture;

      // Glow & flash decay
      const targetGlow = this.aligned ? 1 : (this.completed ? 0.6 : 0);
      this.glowPulse += (targetGlow - this.glowPulse) * (1 - Math.exp(-9 * dt));
      this.flash = Math.max(0, this.flash - dt * 2.2);
      this.rejectFlash = Math.max(0, this.rejectFlash - dt * 2.8);
      this.shutterSnap = Math.max(0, this.shutterSnap - dt * 4.4);
      this.selectPulse = Math.max(0, this.selectPulse - dt * 2.8);
      this.dialPulse = Math.max(0, this.dialPulse - dt * 3.8);
      this.focusPulse = Math.max(0, this.focusPulse - dt * 3.6);
      this.centerPress = Math.max(0, this.centerPress - dt * 5.2);
      if (this.lastAdjustTimer > 0) {
        this.lastAdjustTimer = Math.max(0, this.lastAdjustTimer - dt);
        if (this.lastAdjustTimer === 0) this.lastAdjustDir = 0;
      }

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

      // Update moving silhouette target with exact optical containment check against open iris
      const clarity = this.getClarity();
      const openRadius = this.getOpenRadius();
      this.silhouette.update(dt, {
        clarity,
        focus: this.displayFocus,
        openRadius,
        apertureAligned: this.aligned,
        freeze: !canDrift
      });

      const justAligned = this.aligned && !this.wasAligned;
      const justCaptureReady = this.silhouette.captureReady && !this.wasCaptureReady;
      this.wasAligned = this.aligned;
      this.wasCaptureReady = this.silhouette.captureReady;
      return { justAligned, justCaptureReady };
    }

    render(ctx, timeSeconds = 0, options = {}) {
      const { x, y, radius } = this;
      const baseOpenR = this.innerMinRadius + (this.innerMaxRadius - this.innerMinRadius) * this.displayAperture;
      // Tactile circular shutter blink squeezes momentarily inward on capture snap
      const snapDip = this.shutterSnap > 0 ? Math.sin(this.shutterSnap * Math.PI) * 0.44 : 0;
      const openRadius = Math.max(this.innerMinRadius * 0.85, baseOpenR * (1 - snapDip));
      this.restingVisual = Boolean(options.showRestDim && this.target === null);
      this.sceneLightLevel = Number.isFinite(options.lightLevel) ? clamp(options.lightLevel, 0, 1) : 1.0;

      ctx.save();
      ctx.translate(x, y);
      if (this.centerPress > 0.01) {
        const s = 1 - Math.sin(this.centerPress * Math.PI) * 0.022;
        ctx.scale(s, s);
      }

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

      // Subtle inner brass label engraving & dynamic optical-acoustic focus reticle
      this._drawAcousticFocusLens(ctx, openRadius, timeSeconds);

      // 6b. Target Silhouette — blurred/split rangefinder ghosts snapping razor-sharp as iris focuses
      this._drawTargetSilhouette(ctx, openRadius, timeSeconds);

      // 7. True Circular 10-Blade Overlapping Camera-Iris Shutter
      this._drawIrisBlades(ctx, openRadius, this.innerMaxRadius + 6);

      // 7b. Rotating inner actuator bearing ring with sliding slot pins
      this._drawActuatorBarrel(ctx, this.innerMaxRadius + 2);

      // 8. Tuned Fret Wires / Vibrating Strings spanning across the aperture
      this._drawFretStrings(ctx, timeSeconds);

      // Inner ambient dusk veil inside cavity (reduces visibility fairly as light fades)
      if (!this.completed && this.sceneLightLevel < 0.96) {
        const cavDim = (1 - this.sceneLightLevel) * 0.46;
        ctx.fillStyle = `rgba(10, 5, 2, ${cavDim.toFixed(3)})`;
        ctx.fillRect(-this.innerMaxRadius - 6, -this.innerMaxRadius - 6, (this.innerMaxRadius + 6) * 2, (this.innerMaxRadius + 6) * 2);
      }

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

      // Subtle interactive center-pluck target ring when hovering soundhole
      if (this.hoverZone === "center") {
        ctx.save();
        ctx.strokeStyle = this.aligned ? "rgba(114, 227, 164, 0.92)" : "rgba(255, 224, 146, 0.78)";
        ctx.lineWidth = 2.6;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.arc(0, 0, this.innerMaxRadius * 0.70, timeSeconds * 0.8, timeSeconds * 0.8 + Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Outer ring hover cue when pointer is over the brass dial zone
      if (this.hoverZone === "ring" && !this.dragging) {
        ctx.save();
        ctx.strokeStyle = "rgba(255, 228, 158, 0.42)";
        ctx.lineWidth = 2.5;
        ctx.setLineDash([10, 6]);
        ctx.beginPath();
        ctx.arc(0, 0, this.radius + 10, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // 8b. Active Machine Corner Brackets, Focus Collar & Directional Tuning Chevron
      if (this.selected) {
        this._drawSelectionBrackets(ctx, bodyW * 0.5 + 10 + this.selectPulse * 8, timeSeconds);
      }
      this._drawMachineKeyBadge(ctx, -bodyW * 0.5 + 18, -bodyH * 0.5 + 18);
      const fPos = this._getFocusDialLocalPos();
      this._drawFocusDial(ctx, fPos.x, fPos.y, timeSeconds);
      if (this.target !== null && !this.completed && !this.aligned && (this.selected || this.hovered || this.dragging)) {
        this._drawDirectionCue(ctx, radius - 4, timeSeconds);
      }

      // 8c. Interactive Inlaid 4-Fret Soundboard Capo Strip
      this._drawFretStrip(ctx, timeSeconds);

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

      // Target Sweet Spot Arc Band (responds dynamically to Focus control)
      if (this.target !== null) {
        const effTol = this.getEffectiveTolerance();
        const tMin = clamp(this.target - effTol, 0, 1);
        const tMax = clamp(this.target + effTol, 0, 1);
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
      const knobR = this.dragging ? 12.2 : (9.5 + this.dialPulse * 2.2);
      ctx.beginPath();
      ctx.arc(kx, ky, knobR, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#3a2408";
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Tactile ripple ring when scrolling or dragging the dial
      if (this.dialPulse > 0.05 || this.dragging) {
        ctx.strokeStyle = this.aligned
          ? `rgba(114, 227, 164, ${(0.55 * Math.max(this.dialPulse, this.dragging ? 0.55 : 0)).toFixed(3)})`
          : `rgba(255, 222, 138, ${(0.62 * Math.max(this.dialPulse, this.dragging ? 0.55 : 0)).toFixed(3)})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(kx, ky, knobR + 4 + (1 - this.dialPulse) * 8, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Live floating % readout pill beside knob while adjusting
      if (this.dragging || this.dialPulse > 0.15 || this.activeKeyDir !== 0) {
        const lx = Math.cos(curAngle) * (r + 22);
        const ly = Math.sin(curAngle) * (r + 22);
        ctx.fillStyle = "rgba(22, 12, 6, 0.92)";
        ctx.strokeStyle = this.aligned ? "#72e3a4" : "#f6db96";
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.roundRect(lx - 21, ly - 10, 42, 20, 10);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = this.aligned ? "#b5ffd4" : "#fff1cf";
        ctx.font = '700 10.5px Consolas, "Courier New", monospace';
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(`${Math.round(this.aperture * 100)}%`, lx, ly + 0.5);
      }
      ctx.restore();
    }

    _drawAcousticFocusLens(ctx, openR, timeSeconds) {
      const f = this.displayFocus; // 0 = wide diffuse, 1 = razor-sharp
      const blurSpread = (1 - f) * 18;
      const ringAlpha = 0.14 + f * 0.34;
      const colorRGB = (this.aligned || this.completed) ? "114, 227, 164" : "246, 219, 150";

      ctx.save();
      // Subtle radial cavity depth cone responding to aperture openness
      const cone = ctx.createRadialGradient(0, 0, Math.max(4, openR * 0.15), 0, 0, Math.max(20, openR + blurSpread));
      cone.addColorStop(0, `rgba(${colorRGB}, ${(0.08 + f * 0.12).toFixed(3)})`);
      cone.addColorStop(0.7, `rgba(${colorRGB}, ${(0.03 + (1 - f) * 0.05).toFixed(3)})`);
      cone.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = cone;
      ctx.beginPath();
      ctx.arc(0, 0, this.innerMaxRadius + 4, 0, Math.PI * 2);
      ctx.fill();

      // Concentric focus lens rings snapping tight as focus sharpens
      const baseR = Math.max(12, openR * 0.62);
      for (let k = -1; k <= 1; k++) {
        const rr = Math.max(8, baseR + k * (4 + (1 - f) * 10));
        ctx.strokeStyle = `rgba(${colorRGB}, ${(ringAlpha * (k === 0 ? 1 : 0.42)).toFixed(3)})`;
        ctx.lineWidth = k === 0 ? (1.1 + f * 0.9) : (1.6 + (1 - f) * 2.2);
        ctx.beginPath();
        ctx.arc(0, 0, rr, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Fine optical reticle crosshairs fading in as focus sharpens above 45%
      if (f > 0.35) {
        const crossA = (f - 0.35) / 0.65 * (0.28 + Math.sin(timeSeconds * 4 + this.id) * 0.05);
        ctx.strokeStyle = `rgba(${colorRGB}, ${crossA.toFixed(3)})`;
        ctx.lineWidth = 1;
        const inner = Math.max(6, openR * 0.28);
        const outer = Math.max(inner + 8, openR * 0.92);
        for (let i = 0; i < 4; i++) {
          const a = i * Math.PI * 0.5 + (1 - f) * 0.35;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * inner, Math.sin(a) * inner);
          ctx.lineTo(Math.cos(a) * outer, Math.sin(a) * outer);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    _drawTargetSilhouette(ctx, openR, timeSeconds) {
      if (this.target === null) return;

      const clarity = this.getClarity();
      const alignOff = this.getAlignmentOffset(); // signed -1..+1
      const blurPx = this.completed ? 0 : Math.max(0, (1 - clarity) * 10.5);
      const ghostOffset = this.completed ? 0 : alignOff * 28;
      const scale = clamp((openR / 58), 0.52, 1.05) * (0.94 + clarity * 0.08);
      const isLocked = this.completed || (this.aligned && clarity >= 0.72);
      const primaryColor = isLocked ? "#9effc6" : (clarity >= 0.62 ? "#ffe89e" : "#e5ab5c");
      const supportsFilter = typeof ctx.filter === "string";

      const traceEmblem = (c) => {
        if (this.id === 0) {
          // Bass Spruce: Classical Luthier Tuning Fork Crest
          c.beginPath();
          c.moveTo(-11, -24);
          c.lineTo(-11, 2);
          c.quadraticCurveTo(-11, 14, 0, 14);
          c.quadraticCurveTo(11, 14, 11, 2);
          c.lineTo(11, -24);
          c.moveTo(0, 14);
          c.lineTo(0, 26);
          c.moveTo(-7, 26);
          c.lineTo(7, 26);
        } else if (this.id === 1) {
          // Tenor Cedar: Harmonic Star-Diamond Rosette
          c.beginPath();
          for (let i = 0; i < 8; i++) {
            const a = (i / 8) * Math.PI * 2 - Math.PI * 0.5;
            const r = i % 2 === 0 ? 25 : 10;
            const px = Math.cos(a) * r;
            const py = Math.sin(a) * r;
            if (i === 0) c.moveTo(px, py);
            else c.lineTo(px, py);
          }
          c.closePath();
          c.moveTo(6, 0);
          c.arc(0, 0, 6, 0, Math.PI * 2);
        } else {
          // Treble Maple: Acoustic Wave & Crescent Spire
          c.beginPath();
          c.moveTo(-22, 0);
          c.bezierCurveTo(-14, -22, -6, 22, 0, -24);
          c.bezierCurveTo(6, 22, 14, -22, 22, 0);
          c.moveTo(0, -24);
          c.arc(0, 0, 18, -Math.PI * 0.5, Math.PI * 1.5);
        }
      };

      // Subtle horizontal rangefinder alignment centerline + central Capture Reticle Ring
      ctx.save();
      ctx.strokeStyle = isLocked
        ? "rgba(114, 227, 164, 0.42)"
        : "rgba(246, 219, 150, 0.18)";
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(-openR * 0.85, 0);
      ctx.lineTo(openR * 0.85, 0);
      ctx.stroke();
      ctx.restore();

      // Central Capture Reticle Ring & moving target motion trail
      this.silhouette.renderReticle(ctx, this.displayFocus, timeSeconds);
      this.silhouette.renderTrail(ctx, primaryColor);

      // Translate entire moving silhouette target to its live cavity coordinates
      ctx.save();
      ctx.translate(this.silhouette.x, this.silhouette.y);

      // Capture-ready pulse highlight aura behind the moving silhouette
      if (this.silhouette.captureReady && !this.completed) {
        const capGlow = ctx.createRadialGradient(0, 0, 4, 0, 0, 34);
        capGlow.addColorStop(0, "rgba(124, 255, 182, 0.36)");
        capGlow.addColorStop(1, "rgba(124, 255, 182, 0)");
        ctx.fillStyle = capGlow;
        ctx.beginPath();
        ctx.arc(0, 0, 34, 0, Math.PI * 2);
        ctx.fill();
      }

      // Split-image rangefinder double-ghost silhouettes when defocused / misaligned
      if (Math.abs(ghostOffset) > 1.2) {
        const ghostAlpha = (0.28 + (1 - clarity) * 0.24) * clamp(1 - Math.abs(alignOff) * 0.25, 0.35, 1);
        const renderGhost = (ox, color) => {
          ctx.save();
          ctx.translate(ox, 0);
          ctx.scale(scale, scale);
          if (supportsFilter && blurPx >= 0.5) {
            ctx.filter = `blur(${(blurPx * 0.85 + 1.2).toFixed(1)}px)`;
          }
          ctx.strokeStyle = color;
          ctx.lineWidth = 3.2 + (1 - clarity) * 2.2;
          ctx.lineCap = "round";
          ctx.lineJoin = "round";
          ctx.globalAlpha = ghostAlpha;
          traceEmblem(ctx);
          ctx.stroke();
          ctx.restore();
        };
        renderGhost(-ghostOffset, "#ff9957");
        renderGhost(ghostOffset, "#a8e6ff");
      }

      // Main silhouette core transitioning smoothly from soft blurred halo to razor-sharp lock
      ctx.save();
      ctx.scale(scale, scale);
      if (supportsFilter && blurPx >= 0.4) {
        ctx.filter = `blur(${blurPx.toFixed(1)}px)`;
      }
      if (isLocked || this.silhouette.captureReady) {
        ctx.shadowColor = "#72e3a4";
        ctx.shadowBlur = 14 + Math.sin(timeSeconds * 8) * 4;
      } else if (clarity >= 0.65) {
        ctx.shadowColor = "#ffcf78";
        ctx.shadowBlur = 8;
      }

      // Soft outer halo fill when defocused (ensures unmistakable blur even without CSS filter support)
      if (clarity < 0.85 && !supportsFilter) {
        ctx.strokeStyle = primaryColor;
        ctx.globalAlpha = 0.22;
        ctx.lineWidth = 10 * (1 - clarity) + 3;
        traceEmblem(ctx);
        ctx.stroke();
      }

      ctx.strokeStyle = this.silhouette.captureReady ? "#b8ffd6" : primaryColor;
      ctx.lineWidth = isLocked ? 3.2 : (2.6 + (1 - clarity) * 1.8);
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.globalAlpha = 0.46 + clarity * 0.54;
      traceEmblem(ctx);
      ctx.stroke();

      // Razor-sharp inner specular core line emerging as focus locks
      if (clarity >= 0.55) {
        ctx.filter = "none";
        ctx.shadowBlur = 0;
        ctx.strokeStyle = isLocked || this.silhouette.captureReady ? "#ebfff3" : "#fff6d6";
        ctx.lineWidth = 1.2;
        ctx.globalAlpha = clamp((clarity - 0.55) / 0.45, 0, 1) * 0.92;
        traceEmblem(ctx);
        ctx.stroke();
      }
      ctx.restore();

      // Alignment corner lock brackets snapping tight around the moving silhouette when ready
      if (clarity >= 0.72 || this.silhouette.captureReady || this.completed) {
        const snap = this.silhouette.captureReady ? 1 : clamp((clarity - 0.72) / 0.28, 0, 1);
        const box = 26 + (1 - snap) * 12;
        const tick = 7;
        ctx.save();
        ctx.strokeStyle = this.silhouette.captureReady || this.completed ? "#8ef0b8" : "#ffe08a";
        ctx.lineWidth = this.silhouette.captureReady || this.completed ? 2.4 : 1.5;
        ctx.globalAlpha = 0.35 + snap * 0.65;
        [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([sx, sy]) => {
          ctx.beginPath();
          ctx.moveTo(sx * (box - tick), sy * box);
          ctx.lineTo(sx * box, sy * box);
          ctx.lineTo(sx * box, sy * (box - tick));
          ctx.stroke();
        });
        ctx.restore();
      }

      // End moving silhouette transform
      ctx.restore();
    }

    _drawIrisBlades(ctx, openR, outerR) {
      const bladeCount = Config.IRIS_BLADE_COUNT || 10;
      const clampedOpen = clamp(openR, 12, outerR - 4);
      const openness = (clampedOpen - this.innerMinRadius) / Math.max(1, this.innerMaxRadius - this.innerMinRadius);
      // Smoothly rotates all shutter blades together as iris opens/closes
      const globalTwist = openness * 0.88;
      // Tangent sweep creates authentic circular camera-iris overlapping spiral
      const innerSpan = (Math.PI * 2) / bladeCount * 1.18;
      const outerSpan = (Math.PI * 2) / bladeCount * 1.56;
      const edgeAngle = 0.42 + (1 - openness) * 0.56;

      // Render in two passes: subtle inter-blade contact shadow first, then machined brass leaf
      for (let i = 0; i < bladeCount; i++) {
        const baseA = (i / bladeCount) * Math.PI * 2 + globalTwist;
        const p1x = Math.cos(baseA) * outerR;
        const p1y = Math.sin(baseA) * outerR;
        const p2x = Math.cos(baseA + outerSpan) * outerR;
        const p2y = Math.sin(baseA + outerSpan) * outerR;
        const p3x = Math.cos(baseA + edgeAngle + innerSpan) * clampedOpen;
        const p3y = Math.sin(baseA + edgeAngle + innerSpan) * clampedOpen;
        const p4x = Math.cos(baseA + edgeAngle) * clampedOpen;
        const p4y = Math.sin(baseA + edgeAngle) * clampedOpen;

        const ctrlR = clampedOpen + (outerR - clampedOpen) * 0.44;
        const ctrlLeadA = baseA + edgeAngle * 0.55;
        const ctrlTrailA = baseA + edgeAngle + innerSpan + 0.32;

        ctx.save();
        // Trace authentic crescent iris leaf
        ctx.beginPath();
        ctx.moveTo(p1x, p1y);
        ctx.arc(0, 0, outerR, baseA, baseA + outerSpan, false);
        ctx.quadraticCurveTo(Math.cos(ctrlTrailA) * ctrlR, Math.sin(ctrlTrailA) * ctrlR, p3x, p3y);
        // Inner edge curves tightly along circular aperture radius
        ctx.arc(0, 0, clampedOpen, baseA + edgeAngle + innerSpan, baseA + edgeAngle, true);
        ctx.quadraticCurveTo(Math.cos(ctrlLeadA) * ctrlR, Math.sin(ctrlLeadA) * ctrlR, p1x, p1y);
        ctx.closePath();

        // Warm alternating brushed bronze-brass finish catching overhead pendant light
        const lightAngle = Math.cos(baseA + 0.9);
        const shade = (i % 2 === 0 ? 1.0 : 0.90) * (0.86 + lightAngle * 0.14);
        const grad = ctx.createLinearGradient(p1x, p1y, p4x, p4y);
        grad.addColorStop(0, `rgb(${Math.round(126 * shade)}, ${Math.round(86 * shade)}, ${Math.round(30 * shade)})`);
        grad.addColorStop(0.52, `rgb(${Math.round(212 * shade)}, ${Math.round(162 * shade)}, ${Math.round(70 * shade)})`);
        grad.addColorStop(1, `rgb(${Math.round(108 * shade)}, ${Math.round(72 * shade)}, ${Math.round(24 * shade)})`);
        ctx.fillStyle = grad;
        ctx.fill();

        // Overlapping edge drop line for stacked metal thickness
        ctx.strokeStyle = "rgba(32, 18, 6, 0.82)";
        ctx.lineWidth = 1.6;
        ctx.stroke();

        // Machined chamfer specular rim along leading edge opening the circle
        ctx.strokeStyle = this.aligned
          ? "rgba(182, 255, 214, 0.72)"
          : "rgba(255, 236, 178, 0.48)";
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.arc(0, 0, clampedOpen + 0.6, baseA + edgeAngle + innerSpan, baseA + edgeAngle, true);
        ctx.stroke();

        // Brass pivot rivet near outer actuator ring
        const pinR = outerR - 11;
        const pinX = Math.cos(baseA + 0.16) * pinR;
        const pinY = Math.sin(baseA + 0.16) * pinR;
        ctx.fillStyle = "#3f2709";
        ctx.beginPath();
        ctx.arc(pinX, pinY, 3.0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#f4d892";
        ctx.beginPath();
        ctx.arc(pinX - 0.6, pinY - 0.6, 1.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    _drawActuatorBarrel(ctx, r) {
      const slotCount = Config.IRIS_BLADE_COUNT || 10;
      const twist = this.displayAperture * 0.88;
      ctx.save();
      ctx.strokeStyle = "rgba(44, 28, 10, 0.78)";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();

      // Rotating fine brass gear notches along outer inner-ring barrel
      ctx.strokeStyle = this.aligned ? "rgba(170, 255, 206, 0.65)" : "rgba(246, 219, 150, 0.46)";
      ctx.lineWidth = 1.8;
      for (let i = 0; i < slotCount; i++) {
        const a = (i / slotCount) * Math.PI * 2 + twist;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * (r - 2.5), Math.sin(a) * (r - 2.5));
        ctx.lineTo(Math.cos(a) * (r + 2.5), Math.sin(a) * (r + 2.5));
        ctx.stroke();
      }
      ctx.restore();
    }

    _drawFocusDial(ctx, fx, fy, timeSeconds) {
      const r = 17;
      const f = this.displayFocus;
      const isHover = this.hoverZone === "focus";
      const isActive = this.draggingFocus || this.focusPulse > 0.08 || this.activeFocusKeyDir !== 0;

      ctx.save();
      ctx.translate(fx, fy);

      // Subtle dark recessed bezel seat
      ctx.fillStyle = "rgba(14, 7, 3, 0.68)";
      ctx.beginPath();
      ctx.arc(0, 1.5, r + 4, 0, Math.PI * 2);
      ctx.fill();

      // Micro focus arc track around the brass thumbwheel
      const a0 = Math.PI * 0.78;
      const sweep = Math.PI * 1.44;
      ctx.strokeStyle = "rgba(46, 28, 12, 0.85)";
      ctx.lineWidth = 3.5;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.arc(0, 0, r + 4, a0, a0 + sweep);
      ctx.stroke();

      ctx.strokeStyle = f > 0.72 ? "#72e3a4" : "#ffd27a";
      ctx.beginPath();
      ctx.arc(0, 0, r + 4, a0, a0 + sweep * f);
      ctx.stroke();

      // Rotating knurled brass focus thumbwheel
      ctx.save();
      ctx.rotate(f * Math.PI * 1.85);
      const knobGrad = ctx.createRadialGradient(-4, -4, 1, 0, 0, r);
      knobGrad.addColorStop(0, isHover || isActive ? "#fff2c2" : "#e8c474");
      knobGrad.addColorStop(0.65, "#9c6d24");
      knobGrad.addColorStop(1, "#4d310d");
      ctx.fillStyle = knobGrad;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = isHover || isActive ? "#fff6d6" : "#3a2408";
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Knurl teeth around rim
      ctx.strokeStyle = "rgba(58, 34, 10, 0.72)";
      ctx.lineWidth = 1.3;
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * (r - 4), Math.sin(a) * (r - 4));
        ctx.lineTo(Math.cos(a) * (r - 0.8), Math.sin(a) * (r - 0.8));
        ctx.stroke();
      }

      // Indicator dot on top of thumbwheel
      ctx.fillStyle = f > 0.72 ? "#e6fff0" : "#fff5d2";
      ctx.beginPath();
      ctx.arc(0, -r + 6.5, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Micro "F" engraving inside thumbwheel center
      ctx.fillStyle = "#2b1708";
      ctx.font = '700 9.5px Consolas, "Courier New", monospace';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("F", 0, 0.5);

      // Hover dashed ring cue
      if (isHover && !this.draggingFocus) {
        ctx.strokeStyle = "rgba(255, 232, 166, 0.75)";
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.arc(0, 0, r + 9, timeSeconds * 0.9, timeSeconds * 0.9 + Math.PI * 2);
        ctx.stroke();
      }

      // Live Focus % pill beside knob when adjusting
      if (isActive) {
        ctx.fillStyle = "rgba(22, 12, 6, 0.94)";
        ctx.strokeStyle = f > 0.72 ? "#72e3a4" : "#f6db96";
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.roundRect(-24, r + 9, 48, 17, 8);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = f > 0.72 ? "#b5ffd4" : "#fff1cf";
        ctx.font = '700 9.5px Consolas, "Courier New", monospace';
        ctx.fillText(`F:${Math.round(f * 100)}%`, 0, r + 18);
      }

      ctx.restore();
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

    _drawSelectionBrackets(ctx, dist, timeSeconds) {
      const len = 18;
      const pulse = 0.72 + Math.sin(timeSeconds * 5) * 0.28;
      ctx.save();
      ctx.strokeStyle = this.aligned
        ? `rgba(114, 227, 164, ${(0.88 * pulse).toFixed(3)})`
        : `rgba(246, 219, 150, ${(0.85 * pulse).toFixed(3)})`;
      ctx.lineWidth = 3;
      ctx.lineCap = "round";
      const signs = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
      for (const [sx, sy] of signs) {
        const bx = sx * dist;
        const by = sy * dist;
        ctx.beginPath();
        ctx.moveTo(bx - sx * len, by);
        ctx.lineTo(bx, by);
        ctx.lineTo(bx, by - sy * len);
        ctx.stroke();
      }
      ctx.restore();
    }

    _drawMachineKeyBadge(ctx, bx, by) {
      const lit = this.selected || this.hovered;
      ctx.save();
      ctx.fillStyle = lit ? "#e6be6c" : "rgba(42, 26, 14, 0.9)";
      ctx.strokeStyle = lit ? "#fff5d2" : "#a87a30";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(bx - 13, by - 13, 26, 26, 6);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = lit ? "#221106" : "#f6db96";
      ctx.font = '700 13px Consolas, "Courier New", monospace';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(this.spec.keyLabel, bx, by + 0.5);
      ctx.restore();
    }

    _drawDirectionCue(ctx, r, timeSeconds) {
      const dir = this.target > this.aperture ? 1 : -1;
      const curAngle = this._valueToAngle(this.displayAperture);
      const cueAngle = curAngle + dir * 0.24;
      const bob = Math.sin(timeSeconds * 7) * 3;
      const cx = Math.cos(cueAngle) * (r - 6) + Math.cos(cueAngle + dir * Math.PI * 0.5) * bob;
      const cy = Math.sin(cueAngle) * (r - 6) + Math.sin(cueAngle + dir * Math.PI * 0.5) * bob;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(cueAngle + (dir > 0 ? Math.PI * 0.5 : -Math.PI * 0.5));
      ctx.fillStyle = "#ffe08a";
      ctx.strokeStyle = "#3a2408";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(8, 0);
      ctx.lineTo(-5, -6);
      ctx.lineTo(-2, 0);
      ctx.lineTo(-5, 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    _drawFretStrip(ctx, timeSeconds) {
      const b = this._getFretStripBounds();
      const segW = b.w / Config.FRETS.length;
      const recFret = this.getRecommendedFret();

      ctx.save();
      // Recessed rosewood/ebony fingerboard strip
      ctx.fillStyle = "rgba(18, 10, 6, 0.92)";
      ctx.strokeStyle = this.fretPulse > 0.1 ? "#f6db96" : "#8f6528";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(b.x, b.y, b.w, b.h, 6);
      ctx.fill();
      ctx.stroke();

      // Draw each inlaid fret slot & brass fret wire divider
      for (let i = 0; i < Config.FRETS.length; i++) {
        const f = Config.FRETS[i];
        const sx = b.x + i * segW;
        const isCurrent = this.fret === i;
        const isRec = recFret === i && !this.completed;
        const isHover = this.hoveredFret === i;

        if (isHover && !isCurrent) {
          ctx.fillStyle = "rgba(246, 219, 150, 0.16)";
          ctx.fillRect(sx + 1, b.y + 1, segW - 2, b.h - 2);
        }

        // Subtle glowing amber sweet-spot dot indicating nearest fret to target silhouette
        if (isRec) {
          const pulse = 0.65 + Math.sin(timeSeconds * 7) * 0.35;
          ctx.fillStyle = `rgba(255, 198, 92, ${(0.88 * pulse).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(sx + segW * 0.5, b.y + 5, 2.5, 0, Math.PI * 2);
          ctx.fill();
        }

        // Brass fret divider wire
        if (i > 0) {
          ctx.strokeStyle = "rgba(224, 184, 104, 0.65)";
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(sx, b.y + 2);
          ctx.lineTo(sx, b.y + b.h - 2);
          ctx.stroke();
        }

        // Roman numeral inlay label
        ctx.fillStyle = isCurrent
          ? "#241306"
          : (isRec ? "#ffdf8c" : (isHover ? "#fff1cf" : "#b89c6c"));
        ctx.font = '700 10px "Palatino Linotype", Georgia, serif';
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(f.roman, sx + segW * 0.5, b.y + b.h * 0.56);
      }

      // Smooth sliding brass capo marker highlighting the active fret
      const capoX = b.x + this.displayFret * segW + 2;
      const capoGrad = ctx.createLinearGradient(0, b.y, 0, b.y + b.h);
      capoGrad.addColorStop(0, this.fretPulse > 0.15 ? "#fff0be" : "#f0cd78");
      capoGrad.addColorStop(1, "#a67022");
      ctx.fillStyle = capoGrad;
      ctx.globalAlpha = 0.88;
      ctx.beginPath();
      ctx.roundRect(capoX, b.y + 2, segW - 4, b.h - 4, 4);
      ctx.fill();
      ctx.globalAlpha = 1;

      // Redraw active Roman numeral crisply atop the sliding brass capo
      const activeSpec = Config.FRETS[this.fret];
      ctx.fillStyle = "#221105";
      ctx.font = '700 10.5px "Palatino Linotype", Georgia, serif';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(activeSpec.roman, capoX + (segW - 4) * 0.5, b.y + b.h * 0.54);

      ctx.restore();
    }

    _drawNameplate(ctx) {
      const py = this.radius + 29;
      const pw = 200;
      const ph = 54;
      const clarity = this.getClarity();
      const focusState = this.getFocusStateLabel();

      ctx.save();
      ctx.fillStyle = "rgba(12, 6, 3, 0.6)";
      ctx.beginPath();
      ctx.roundRect(-pw * 0.5 + 2, py - ph * 0.5 + 3, pw, ph, 7);
      ctx.fill();

      const plateGrad = ctx.createLinearGradient(0, py - ph * 0.5, 0, py + ph * 0.5);
      plateGrad.addColorStop(0, this.selected ? "#75521a" : "#442b14");
      plateGrad.addColorStop(1, "#26160a");
      ctx.fillStyle = plateGrad;
      ctx.strokeStyle = this.aligned ? "#72e3a4" : (this.selected ? "#f6db96" : "#a87a30");
      ctx.lineWidth = this.aligned || this.selected ? 2.4 : 1.6;
      ctx.beginPath();
      ctx.roundRect(-pw * 0.5, py - ph * 0.5, pw, ph, 7);
      ctx.fill();
      ctx.stroke();

      // Machine title + ACTIVE dot indicator
      ctx.fillStyle = "#f7e7c4";
      ctx.font = '700 13px "Palatino Linotype", Georgia, serif';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const label = `${this.spec.roman} · ${this.spec.name}`;
      ctx.fillText(label, this.selected ? 6 : 0, py - 14);
      if (this.selected) {
        ctx.fillStyle = this.aligned ? "#8ef0b8" : "#ffd87a";
        ctx.beginPath();
        ctx.arc(-pw * 0.5 + 18, py - 14, 4, 0, Math.PI * 2);
        ctx.fill();
      }

      // Live dual keycap pills + focus sharpness status readout
      const [openKey, closeKey] = this.spec.dialKeys.split(" / ");

      const drawKeyChip = (kx, text, active) => {
        ctx.fillStyle = active ? "#f0cb78" : "rgba(28, 16, 8, 0.8)";
        ctx.strokeStyle = active ? "#fff7dc" : "rgba(214, 168, 86, 0.5)";
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.roundRect(kx - 10, py - 4, 20, 14, 3);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = active ? "#221106" : "#ebd4a6";
        ctx.font = '700 9.5px Consolas, "Courier New", monospace';
        ctx.fillText(text, kx, py + 3.5);
      };

      drawKeyChip(-pw * 0.5 + 22, openKey, this.activeKeyDir > 0);
      drawKeyChip(-pw * 0.5 + 46, closeKey, this.activeKeyDir < 0);

      ctx.fillStyle = this.aligned || this.completed
        ? "#8ef0b8"
        : (clarity >= 0.62 ? "#ffe396" : "#dfc28a");
      ctx.font = '700 10.5px Consolas, "Courier New", monospace';
      ctx.textAlign = "right";
      ctx.fillText(`${this.spec.noteName} · ${focusState}`, pw * 0.5 - 12, py + 3.5);

      // Dedicated Target Clarity / Sharpness meter bar across lower edge of nameplate
      const barX = -pw * 0.5 + 12;
      const barY = py + 15;
      const barW = pw - 24;
      const barH = 6;

      ctx.fillStyle = "rgba(18, 10, 5, 0.85)";
      ctx.beginPath();
      ctx.roundRect(barX, barY, barW, barH, 3);
      ctx.fill();

      if (this.target !== null) {
        const fillW = Math.max(4, barW * (this.completed ? 1 : clarity));
        const fillGrad = ctx.createLinearGradient(barX, 0, barX + barW, 0);
        if (this.aligned || this.completed) {
          fillGrad.addColorStop(0, "#3bc47d");
          fillGrad.addColorStop(1, "#a8ffce");
        } else {
          fillGrad.addColorStop(0, "#a84a2a");
          fillGrad.addColorStop(0.55, "#e09d38");
          fillGrad.addColorStop(1, "#ffe799");
        }
        ctx.fillStyle = fillGrad;
        ctx.beginPath();
        ctx.roundRect(barX, barY, fillW, barH, 3);
        ctx.fill();

        // Crisp alignment notch pip showing rangefinder position centered when locked
        if (!this.completed) {
          const alignNorm = 0.5 + this.getAlignmentOffset() * 0.45;
          const pipX = barX + barW * alignNorm;
          ctx.fillStyle = this.aligned ? "#ffffff" : "#fff1c2";
          ctx.beginPath();
          ctx.arc(pipX, barY + barH * 0.5, 3.6, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.restore();
    }
  }

  LG.ApertureMachine = ApertureMachine;
})(window.LuthierGame);
