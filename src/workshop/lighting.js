/* ==========================================================================
   Workshop Atmospheric Lighting — Sunbeams, Brass Pendant Lamps & Haze Wisps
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
    }

    // Renders behind interactive heroes (volumetric shafts & ambient bench pools)
    renderBehind(ctx, timeSeconds = 0, machines = null, parallaxX = 0) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";

      const breathe = 0.88 + Math.sin(timeSeconds * 0.42) * 0.12;

      // 1. Diagonal golden afternoon sunbeams pouring from the arched window
      const shift = parallaxX * 4;
      const beam1 = ctx.createLinearGradient(110 + shift, 84, 580 + shift, 700);
      beam1.addColorStop(0, `rgba(255, 228, 164, ${(0.15 * breathe).toFixed(3)})`);
      beam1.addColorStop(0.55, `rgba(255, 204, 126, ${(0.055 * breathe).toFixed(3)})`);
      beam1.addColorStop(1, "rgba(255, 198, 112, 0)");

      ctx.fillStyle = beam1;
      ctx.beginPath();
      ctx.moveTo(64 + shift, 96);
      ctx.lineTo(250 + shift, 96);
      ctx.lineTo(760 + shift, Config.WORLD_HEIGHT);
      ctx.lineTo(280 + shift, Config.WORLD_HEIGHT);
      ctx.closePath();
      ctx.fill();

      const beam2 = ctx.createLinearGradient(150 + shift, 90, 960 + shift, 660);
      beam2.addColorStop(0, `rgba(255, 220, 148, ${(0.075 * breathe).toFixed(3)})`);
      beam2.addColorStop(1, "rgba(255, 202, 120, 0)");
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
        const isAligned = m ? (m.aligned || m.completed) : false;
        const isSelected = m ? (m.selected || m.hovered) : false;

        const targetInt = isAligned ? 0.92 : (isTarget ? (isSelected ? 0.78 : 0.62) : 0.24);
        const targetEm = isAligned ? 1.0 : 0.0;
        lamp.intensity += (targetInt - lamp.intensity) * 0.09;
        lamp.emeraldMix += (targetEm - lamp.emeraldMix) * 0.09;

        const r = Math.round(255 - lamp.emeraldMix * 115);
        const g = Math.round(212 + lamp.emeraldMix * 28);
        const b = Math.round(132 + lamp.emeraldMix * 48);

        const cone = ctx.createLinearGradient(lamp.x, lamp.y, lamp.x, lamp.targetY + 145);
        cone.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${(0.20 * lamp.intensity).toFixed(3)})`);
        cone.addColorStop(0.55, `rgba(${r}, ${g}, ${b}, ${(0.08 * lamp.intensity).toFixed(3)})`);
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
        pool.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${(0.12 * lamp.intensity).toFixed(3)})`);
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
        haze.addColorStop(0, "rgba(255, 224, 168, 0.038)");
        haze.addColorStop(1, "rgba(255, 224, 168, 0)");
        ctx.fillStyle = haze;
        ctx.beginPath();
        ctx.ellipse(drift, wy, 190, 56, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Renders physical brass lamp shades tucked under the overhead beam + outer vignette
    renderFront(ctx, _timeSeconds = 0) {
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

        // Warm filament bulb glow at shade mouth
        const bulb = ctx.createRadialGradient(lamp.x, lamp.y + 13, 1, lamp.x, lamp.y + 13, 16);
        bulb.addColorStop(0, "rgba(255, 248, 214, 0.92)");
        bulb.addColorStop(0.5, "rgba(255, 206, 116, 0.45)");
        bulb.addColorStop(1, "rgba(255, 192, 92, 0)");
        ctx.fillStyle = bulb;
        ctx.beginPath();
        ctx.arc(lamp.x, lamp.y + 13, 16, 0, Math.PI * 2);
        ctx.fill();
      });

      // Soft warm woodsmoke perimeter vignette framing the single-screen workshop
      const W = Config.WORLD_WIDTH;
      const H = Config.WORLD_HEIGHT;
      const vig = ctx.createRadialGradient(W * 0.5, H * 0.52, 310, W * 0.5, H * 0.5, 790);
      vig.addColorStop(0, "rgba(0, 0, 0, 0)");
      vig.addColorStop(0.72, "rgba(18, 9, 4, 0.16)");
      vig.addColorStop(1, "rgba(10, 5, 2, 0.62)");
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }
  }

  LG.WorkshopLighting = WorkshopLighting;
})(window.LuthierGame);
