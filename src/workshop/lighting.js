/* ==========================================================================
   Workshop Atmospheric Lighting — Sunbeams, Fading Dusk & Brass Pendant Lamps
   ========================================================================== */
window.LuthierGame = window.LuthierGame || {};

(function (LG) {
  const { Config } = LG;

  class WorkshopLighting {
    constructor() {
      // Three hanging brass gooseneck pendant lamps aligned over the 3 rigs
      this.lamps = Config.MACHINES.map((m) => ({
        id: m.id,
        x: m.x,
        y: 126,
        targetY: m.y,
        intensity: 0.55,
        emeraldMix: 0
      }));

      // Phase 07: Dynamic light availability & surge flare feedback
      this.displayLight = 1.0;
      this.surgeFlash = 0; // brief golden lamp surge on successful capture / new order
    }

    triggerSurge(strength = 0.85) {
      this.surgeFlash = Math.min(1.0, Math.max(this.surgeFlash, strength));
    }

    _computeFlicker(timeSeconds, lightLevel) {
      if (lightLevel >= Config.LIGHT_LOW_THRESHOLD) return 1.0;
      const urgency = 1 - lightLevel / Config.LIGHT_LOW_THRESHOLD;
      const wave =
        Math.sin(timeSeconds * 19.0) * 0.5 +
        Math.sin(timeSeconds * 31.3 + 1.2) * 0.35 +
        Math.sin(timeSeconds * 7.7) * 0.15;
      return Math.max(0.48, 1.0 - urgency * 0.34 * (0.55 + wave * 0.45));
    }

    // Renders behind interactive heroes (volumetric shafts & ambient bench pools)
    renderBehind(ctx, timeSeconds = 0, machines = null, parallaxX = 0, lightLevel = 1.0) {
      this.displayLight += (Math.max(0, Math.min(1, lightLevel)) - this.displayLight) * 0.12;
      this.surgeFlash = Math.max(0, this.surgeFlash - 0.032);

      const lv = Math.min(1, this.displayLight + this.surgeFlash * 0.38);
      const flicker = this._computeFlicker(timeSeconds, this.displayLight);
      const effectiveLight = Math.min(1, lv * flicker);
      const warmthShift = 1 - lv; // shifts beams from bright gold toward deep amber-crimson at dusk

      ctx.save();
      ctx.globalCompositeOperation = "lighter";

      const breathe = 0.88 + Math.sin(timeSeconds * 0.42) * 0.12;

      // 1. Diagonal afternoon sunbeams dimming and warming as available light fades
      const shift = parallaxX * 4;
      const br = 255;
      const bg = Math.round(228 - warmthShift * 88);
      const bb = Math.round(164 - warmthShift * 108);

      const beam1 = ctx.createLinearGradient(110 + shift, 84, 580 + shift, 700);
      beam1.addColorStop(0, `rgba(${br}, ${bg}, ${bb}, ${(0.17 * breathe * effectiveLight).toFixed(3)})`);
      beam1.addColorStop(0.55, `rgba(${br}, ${Math.max(80, bg - 22)}, ${Math.max(30, bb - 36)}, ${(0.062 * breathe * effectiveLight).toFixed(3)})`);
      beam1.addColorStop(1, `rgba(${br}, ${Math.max(80, bg - 28)}, 60, 0)`);

      ctx.fillStyle = beam1;
      ctx.beginPath();
      ctx.moveTo(64 + shift, 96);
      ctx.lineTo(250 + shift, 96);
      ctx.lineTo(760 + shift, Config.WORLD_HEIGHT);
      ctx.lineTo(280 + shift, Config.WORLD_HEIGHT);
      ctx.closePath();
      ctx.fill();

      const beam2 = ctx.createLinearGradient(150 + shift, 90, 960 + shift, 660);
      beam2.addColorStop(0, `rgba(${br}, ${Math.max(96, bg - 8)}, ${Math.max(40, bb - 16)}, ${(0.08 * breathe * effectiveLight).toFixed(3)})`);
      beam2.addColorStop(1, "rgba(255, 192, 100, 0)");
      ctx.fillStyle = beam2;
      ctx.beginPath();
      ctx.moveTo(150 + shift, 120);
      ctx.lineTo(252 + shift, 120);
      ctx.lineTo(1080 + shift, Config.WORLD_HEIGHT);
      ctx.lineTo(840 + shift, Config.WORLD_HEIGHT);
      ctx.closePath();
      ctx.fill();

      // 2. Focused hanging brass pendant lamp cones over each aperture rig
      this.lamps.forEach((lamp, i) => {
        const m = machines && machines[i];
        const isTarget = m ? m.target !== null : true;
        const isAligned = m ? (m.aligned || m.completed || (m.isCaptureReady && m.isCaptureReady())) : false;
        const isSelected = m ? (m.selected || m.hovered) : false;

        const targetInt = isAligned ? 0.96 : (isTarget ? (isSelected ? 0.80 : 0.64) : 0.24);
        const targetEm = isAligned ? 1.0 : 0.0;
        lamp.intensity += (targetInt - lamp.intensity) * 0.09;
        lamp.emeraldMix += (targetEm - lamp.emeraldMix) * 0.09;

        // Pendant lamps stay gently lit longer than window sunbeams, then dim & turn warm amber
        const lampFactor = (0.34 + 0.66 * effectiveLight);
        const r = Math.round(255 - lamp.emeraldMix * 115);
        const g = Math.round((212 - warmthShift * 42) + lamp.emeraldMix * 32);
        const b = Math.round((132 - warmthShift * 68) + lamp.emeraldMix * 56);

        const cone = ctx.createLinearGradient(lamp.x, lamp.y, lamp.x, lamp.targetY + 145);
        cone.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${(0.22 * lamp.intensity * lampFactor).toFixed(3)})`);
        cone.addColorStop(0.55, `rgba(${r}, ${g}, ${b}, ${(0.088 * lamp.intensity * lampFactor).toFixed(3)})`);
        cone.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);

        ctx.fillStyle = cone;
        ctx.beginPath();
        ctx.moveTo(lamp.x - 16, lamp.y + 8);
        ctx.lineTo(lamp.x + 16, lamp.y + 8);
        ctx.lineTo(lamp.x + 188, lamp.targetY + 150);
        ctx.lineTo(lamp.x - 188, lamp.targetY + 150);
        ctx.closePath();
        ctx.fill();

        // Warm tabletop specular reflection pool around the rig
        const pool = ctx.createRadialGradient(
          lamp.x, lamp.targetY + 16, 20,
          lamp.x, lamp.targetY + 16, 210
        );
        pool.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${(0.13 * lamp.intensity * lampFactor).toFixed(3)})`);
        pool.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = pool;
        ctx.beginPath();
        ctx.ellipse(lamp.x, lamp.targetY + 16, 210, 140, 0, 0, Math.PI * 2);
        ctx.fill();
      });

      ctx.restore();

      // Subtle drifting warm haze wisps across the mid-wall plane
      ctx.save();
      for (let i = 0; i < 3; i++) {
        const drift = ((timeSeconds * (12 + i * 5) + i * 420) % (Config.WORLD_WIDTH + 460)) - 230;
        const wy = 210 + i * 42 + Math.sin(timeSeconds * 0.4 + i) * 14;
        const haze = ctx.createRadialGradient(drift, wy, 10, drift, wy, 190);
        haze.addColorStop(0, `rgba(255, 216, 152, ${(0.038 * (0.3 + effectiveLight * 0.7)).toFixed(3)})`);
        haze.addColorStop(1, "rgba(255, 216, 152, 0)");
        ctx.fillStyle = haze;
        ctx.beginPath();
        ctx.ellipse(drift, wy, 190, 56, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Renders physical brass lamp shades, dusk visibility fade veil & golden surge bloom
    renderFront(ctx, timeSeconds = 0, lightLevel = 1.0) {
      const W = Config.WORLD_WIDTH;
      const H = Config.WORLD_HEIGHT;
      const lv = Math.max(0, Math.min(1, this.displayLight));
      const flicker = this._computeFlicker(timeSeconds, lv);
      const bulbScale = Math.min(1, (0.28 + 0.72 * lv) * flicker + this.surgeFlash * 0.45);
      const warmthShift = 1 - lv;

      ctx.save();
      this.lamps.forEach((lamp) => {
        // Short pendant stem
        ctx.fillStyle = "#3a2510";
        ctx.fillRect(lamp.x - 3, 118, 6, 12);

        // Conical brushed-brass workshop lamp shade
        const shade = ctx.createLinearGradient(lamp.x - 24, lamp.y, lamp.x + 24, lamp.y);
        shade.addColorStop(0, "#694717");
        shade.addColorStop(0.5, "#f0ce7c");
        shade.addColorStop(1, "#5c3c11");
        ctx.fillStyle = shade;
        ctx.beginPath();
        ctx.moveTo(lamp.x - 9, lamp.y);
        ctx.lineTo(lamp.x + 9, lamp.y);
        ctx.lineTo(lamp.x + 24, lamp.y + 13);
        ctx.lineTo(lamp.x - 24, lamp.y + 13);
        ctx.closePath();
        ctx.fill();

        // Warm filament bulb glow dims & flickers as dusk closes in
        const bg = Math.round(206 - warmthShift * 68);
        const bb = Math.round(116 - warmthShift * 72);
        const bulbR = 12 + bulbScale * 10;
        const bulb = ctx.createRadialGradient(lamp.x, lamp.y + 13, 1, lamp.x, lamp.y + 13, bulbR);
        bulb.addColorStop(0, `rgba(255, ${Math.min(255, bg + 46)}, ${Math.min(255, bb + 86)}, ${(0.95 * bulbScale).toFixed(3)})`);
        bulb.addColorStop(0.5, `rgba(255, ${bg}, ${bb}, ${(0.46 * bulbScale).toFixed(3)})`);
        bulb.addColorStop(1, `rgba(255, ${bg}, ${bb}, 0)`);
        ctx.fillStyle = bulb;
        ctx.beginPath();
        ctx.arc(lamp.x, lamp.y + 13, bulbR, 0, Math.PI * 2);
        ctx.fill();
      });

      // Dynamic Dusk Visibility Veil (gradually reduces workshop visibility as light fades)
      const fadeProgress = Math.max(0, 1 - lightLevel * 0.98);
      const duskAlpha = Math.pow(fadeProgress, 1.25) * Config.LIGHT_MAX_DARKNESS * (0.9 + (1 - flicker) * 0.25);
      const innerClearR = 320 - fadeProgress * 95;
      const outerR = 790 - fadeProgress * 120;

      const vig = ctx.createRadialGradient(W * 0.5, H * 0.54, innerClearR, W * 0.5, H * 0.54, outerR);
      vig.addColorStop(0, `rgba(14, 7, 3, ${(duskAlpha * 0.26).toFixed(3)})`);
      vig.addColorStop(0.62, `rgba(16, 8, 4, ${(0.16 + duskAlpha * 0.62).toFixed(3)})`);
      vig.addColorStop(1, `rgba(8, 4, 2, ${Math.min(0.90, 0.58 + duskAlpha * 0.55).toFixed(3)})`);
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, W, H);

      // Subtle warm golden light-surge flash on successful capture before dusk!
      if (this.surgeFlash > 0.02) {
        ctx.globalCompositeOperation = "lighter";
        ctx.fillStyle = `rgba(255, 226, 152, ${(this.surgeFlash * 0.14).toFixed(3)})`;
        ctx.fillRect(0, 0, W, H);
      }

      ctx.restore();
    }
  }

  LG.WorkshopLighting = WorkshopLighting;
})(window.LuthierGame);
