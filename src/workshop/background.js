/* ==========================================================================
   Workshop Background Renderer — Offscreen Cached Sunlit Luthier Bench
   ========================================================================== */
window.LuthierGame = window.LuthierGame || {};

(function (LG) {
  const { Config } = LG;

  class WorkshopBackground {
    constructor(textures) {
      this.textures = textures;
      this.cache = document.createElement("canvas");
      this.cache.width = Config.WORLD_WIDTH;
      this.cache.height = Config.WORLD_HEIGHT;
      this._buildStaticScene();
    }

    _buildStaticScene() {
      const ctx = this.cache.getContext("2d");
      const W = Config.WORLD_WIDTH;
      const H = Config.WORLD_HEIGHT;

      // 1. Timber-paneled back wall
      const wallTex = this.textures.get("wall");
      ctx.drawImage(wallTex, 0, 0, W, 380);

      // Vertical wainscoting battens
      for (let x = 0; x <= W; x += 128) {
        ctx.fillStyle = "rgba(18, 10, 6, 0.34)";
        ctx.fillRect(x - 3, 0, 6, 360);
        ctx.fillStyle = "rgba(186, 134, 84, 0.08)";
        ctx.fillRect(x + 3, 0, 2, 360);
      }

      // 2. Warm arched workshop window on upper left & subtle shelf on upper right
      this._drawWindow(ctx, 76, 36, 180, 240);
      this._drawToolRack(ctx, 998, 76, 224, 186);

      // 3. Overhead dark walnut acoustic beam rail
      const beamGrad = ctx.createLinearGradient(0, 0, 0, 124);
      beamGrad.addColorStop(0, "#1c1009");
      beamGrad.addColorStop(0.65, "#3a2214");
      beamGrad.addColorStop(1, "#24140b");
      ctx.fillStyle = beamGrad;
      ctx.fillRect(0, 0, W, 122);

      // Brass trim rail along bottom of overhead beam
      const railGrad = ctx.createLinearGradient(0, 118, 0, 127);
      railGrad.addColorStop(0, "#f6db96");
      railGrad.addColorStop(0.5, "#b98432");
      railGrad.addColorStop(1, "#5c3f14");
      ctx.fillStyle = railGrad;
      ctx.fillRect(0, 118, W, 8);

      // 4. Brass Acoustic Sound-Bridge arcing behind the three aperture machines
      ctx.save();
      ctx.strokeStyle = "#4b3010";
      ctx.lineWidth = 26;
      ctx.beginPath();
      ctx.moveTo(270, 432);
      ctx.quadraticCurveTo(640, 210, 1010, 432);
      ctx.stroke();

      const bridgeGrad = ctx.createLinearGradient(250, 260, 1030, 440);
      bridgeGrad.addColorStop(0, "#8f6422");
      bridgeGrad.addColorStop(0.35, "#f0cf80");
      bridgeGrad.addColorStop(0.5, "#c99238");
      bridgeGrad.addColorStop(0.65, "#f0cf80");
      bridgeGrad.addColorStop(1, "#8f6422");
      ctx.strokeStyle = bridgeGrad;
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.moveTo(270, 432);
      ctx.quadraticCurveTo(640, 210, 1010, 432);
      ctx.stroke();

      // Secondary hollow brass acoustic conduit tubes
      ctx.strokeStyle = "rgba(255, 224, 152, 0.45)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(270, 427);
      ctx.quadraticCurveTo(640, 205, 1010, 427);
      ctx.stroke();

      // Decorative rivets along bridge
      for (let i = 0; i <= 14; i++) {
        const t = i / 14;
        const inv = 1 - t;
        const rx = inv * inv * 270 + 2 * inv * t * 640 + t * t * 1010;
        const ry = inv * inv * 432 + 2 * inv * t * 210 + t * t * 432;
        ctx.fillStyle = "#543710";
        ctx.beginPath();
        ctx.arc(rx, ry, 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#f9e3a8";
        ctx.beginPath();
        ctx.arc(rx - 1, ry - 1, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // 5. Shadow trough behind workbench lip
      const trough = ctx.createLinearGradient(0, 260, 0, 326);
      trough.addColorStop(0, "rgba(10, 5, 2, 0)");
      trough.addColorStop(1, "rgba(10, 5, 2, 0.65)");
      ctx.fillStyle = trough;
      ctx.fillRect(0, 260, W, 66);

      // 6. Rich Walnut Workbench Surface
      const benchTex = this.textures.get("bench");
      ctx.drawImage(benchTex, 0, 316, W, H - 316);

      // Beveled front edge of the workbench
      const bevelGrad = ctx.createLinearGradient(0, 316, 0, 328);
      bevelGrad.addColorStop(0, "#b07b4a");
      bevelGrad.addColorStop(0.45, "#7e502d");
      bevelGrad.addColorStop(1, "rgba(42, 24, 12, 0)");
      ctx.fillStyle = bevelGrad;
      ctx.fillRect(0, 316, W, 12);

      // Subtle inlaid brass workbench drafting lines
      ctx.save();
      ctx.strokeStyle = "rgba(246, 219, 150, 0.14)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(72, 608);
      ctx.lineTo(1208, 608);
      ctx.stroke();

      ctx.strokeStyle = "rgba(246, 219, 150, 0.10)";
      ctx.beginPath();
      ctx.moveTo(72, 344);
      ctx.lineTo(1208, 344);
      ctx.stroke();
      ctx.restore();

      // 7. Ambient workshop props resting on far edges of the bench
      this._drawCornerProps(ctx);

      // 8. Soft perimeter vignette for cozy depth
      const vig = ctx.createRadialGradient(W * 0.5, H * 0.48, 280, W * 0.5, H * 0.5, 760);
      vig.addColorStop(0, "rgba(255, 214, 140, 0.05)");
      vig.addColorStop(0.7, "rgba(18, 10, 5, 0.14)");
      vig.addColorStop(1, "rgba(12, 6, 3, 0.62)");
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, W, H);
    }

    _drawWindow(ctx, x, y, w, h) {
      ctx.save();
      const sky = ctx.createLinearGradient(x, y, x, y + h);
      sky.addColorStop(0, "#ffe4a8");
      sky.addColorStop(0.55, "#e6a75a");
      sky.addColorStop(1, "#8f5b2f");

      ctx.beginPath();
      ctx.moveTo(x, y + h);
      ctx.lineTo(x, y + w * 0.5);
      ctx.arc(x + w * 0.5, y + w * 0.5, w * 0.5, Math.PI, 0, false);
      ctx.lineTo(x + w, y + h);
      ctx.closePath();
      ctx.fillStyle = sky;
      ctx.fill();

      // Dark wood mullions
      ctx.strokeStyle = "#2b1a0e";
      ctx.lineWidth = 10;
      ctx.stroke();
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(x + w * 0.5, y);
      ctx.lineTo(x + w * 0.5, y + h);
      ctx.moveTo(x, y + h * 0.58);
      ctx.lineTo(x + w, y + h * 0.58);
      ctx.stroke();
      ctx.restore();
    }

    _drawToolRack(ctx, x, y, w, h) {
      ctx.save();
      // Back pegboard panel
      ctx.fillStyle = "rgba(22, 12, 7, 0.55)";
      ctx.strokeStyle = "#6c4526";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 8);
      ctx.fill();
      ctx.stroke();

      // Brass tuning fork silhouette
      ctx.strokeStyle = "#d9a952";
      ctx.lineWidth = 5;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(x + 42, y + 48);
      ctx.lineTo(x + 42, y + 104);
      ctx.arc(x + 56, y + 104, 14, Math.PI, 0, true);
      ctx.lineTo(x + 70, y + 48);
      ctx.moveTo(x + 56, y + 118);
      ctx.lineTo(x + 56, y + 150);
      ctx.stroke();

      // Hanging chisels
      const chiselX = [108, 134, 160];
      chiselX.forEach((cx, i) => {
        ctx.fillStyle = "#8a522a";
        ctx.fillRect(x + cx - 6, y + 42, 12, 46);
        ctx.fillStyle = "#c9973e";
        ctx.fillRect(x + cx - 7, y + 86, 14, 7);
        ctx.fillStyle = "#b8bcc0";
        ctx.fillRect(x + cx - 4 + i * 0.2, y + 93, 8, 52 - i * 4);
      });

      // Small caliper / compass
      ctx.strokeStyle = "#c9973e";
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(x + 194, y + 48);
      ctx.lineTo(x + 178, y + 146);
      ctx.moveTo(x + 194, y + 48);
      ctx.lineTo(x + 210, y + 146);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x + 194, y + 52, 5, 0, Math.PI * 2);
      ctx.fillStyle = "#f2d182";
      ctx.fill();
      ctx.restore();
    }

    _drawCornerProps(ctx) {
      // Bottom-left wooden shavings curl & spare brass pins tray
      ctx.save();
      ctx.fillStyle = "rgba(18, 10, 5, 0.45)";
      ctx.beginPath();
      ctx.ellipse(98, 634, 58, 22, -0.08, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = "#8d6332";
      ctx.fillStyle = "#3a2313";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(44, 608, 104, 48, 14);
      ctx.fill();
      ctx.stroke();

      // Coiled spruce shavings accent
      ctx.strokeStyle = "#d9a96c";
      ctx.lineWidth = 3;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.arc(76 + i * 18, 632, 9, 0.2, Math.PI * 1.7);
        ctx.stroke();
      }

      // Bottom-right brass rosin puck
      ctx.fillStyle = "rgba(14, 7, 3, 0.48)";
      ctx.beginPath();
      ctx.ellipse(1192, 646, 36, 18, 0.1, 0, Math.PI * 2);
      ctx.fill();

      const puckGrad = ctx.createRadialGradient(1182, 630, 4, 1190, 638, 30);
      puckGrad.addColorStop(0, "#ffd584");
      puckGrad.addColorStop(0.7, "#b66820");
      puckGrad.addColorStop(1, "#5c2c0a");
      ctx.fillStyle = puckGrad;
      ctx.beginPath();
      ctx.ellipse(1190, 636, 28, 16, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#e0b35e";
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();
    }

    render(ctx, timeSeconds = 0) {
      ctx.drawImage(this.cache, 0, 0);

      // Animated diagonal sunlit shafts softly breathing across the bench
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      const breathe = 0.85 + Math.sin(timeSeconds * 0.45) * 0.15;

      const beam1 = ctx.createLinearGradient(120, 40, 560, 680);
      beam1.addColorStop(0, `rgba(255, 224, 152, ${(0.12 * breathe).toFixed(3)})`);
      beam1.addColorStop(0.55, `rgba(255, 206, 128, ${(0.045 * breathe).toFixed(3)})`);
      beam1.addColorStop(1, "rgba(255, 198, 112, 0)");

      ctx.fillStyle = beam1;
      ctx.beginPath();
      ctx.moveTo(86, 80);
      ctx.lineTo(260, 80);
      ctx.lineTo(740, Config.WORLD_HEIGHT);
      ctx.lineTo(310, Config.WORLD_HEIGHT);
      ctx.closePath();
      ctx.fill();

      const beam2 = ctx.createLinearGradient(190, 60, 920, 620);
      beam2.addColorStop(0, `rgba(255, 218, 146, ${(0.06 * breathe).toFixed(3)})`);
      beam2.addColorStop(1, "rgba(255, 202, 120, 0)");
      ctx.fillStyle = beam2;
      ctx.beginPath();
      ctx.moveTo(160, 120);
      ctx.lineTo(255, 120);
      ctx.lineTo(1060, Config.WORLD_HEIGHT);
      ctx.lineTo(840, Config.WORLD_HEIGHT);
      ctx.closePath();
      ctx.fill();

      ctx.restore();
    }
  }

  LG.WorkshopBackground = WorkshopBackground;
})(window.LuthierGame);
