/* ==========================================================================
   Canvas Scaling — DPR-Aware Responsive Fit with Exact Pointer Mapping
   ========================================================================== */
window.LuthierGame = window.LuthierGame || {};

(function (LG) {
  const { Config } = LG;

  class ViewportScaler {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d", { alpha: false });

      this.worldWidth = Config.WORLD_WIDTH;
      this.worldHeight = Config.WORLD_HEIGHT;

      this.cssWidth = 1280;
      this.cssHeight = 720;
      this.dpr = 1;

      // Active transform mapping world space -> CSS pixel space
      this.scale = 1;
      this.offsetX = 0;
      this.offsetY = 0;

      // Visible world bounds (may extend beyond 1280x720 for full-bleed backdrop)
      this.visibleMinX = 0;
      this.visibleMinY = 0;
      this.visibleMaxX = this.worldWidth;
      this.visibleMaxY = this.worldHeight;

      this.resize();
    }

    resize() {
      const rect = this.canvas.getBoundingClientRect();
      const width = Math.max(1, Math.round(rect.width || window.innerWidth));
      const height = Math.max(1, Math.round(rect.height || window.innerHeight));
      const dpr = Math.min(Config.MAX_DPR, window.devicePixelRatio || 1);

      this.cssWidth = width;
      this.cssHeight = height;
      this.dpr = dpr;

      const backingWidth = Math.round(width * dpr);
      const backingHeight = Math.round(height * dpr);

      if (this.canvas.width !== backingWidth || this.canvas.height !== backingHeight) {
        this.canvas.width = backingWidth;
        this.canvas.height = backingHeight;
      }

      // Uniform fit scaling keeps entire single-screen workshop visible
      this.scale = Math.min(width / this.worldWidth, height / this.worldHeight);
      this.offsetX = (width - this.worldWidth * this.scale) * 0.5;
      this.offsetY = (height - this.worldHeight * this.scale) * 0.5;

      this.visibleMinX = -this.offsetX / this.scale;
      this.visibleMinY = -this.offsetY / this.scale;
      this.visibleMaxX = (width - this.offsetX) / this.scale;
      this.visibleMaxY = (height - this.offsetY) / this.scale;

      return { width, height, dpr, scale: this.scale };
    }

    beginFrame(shakeX = 0, shakeY = 0) {
      const ctx = this.ctx;
      ctx.save();
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

      // Full-bleed warm timber surround so letterbox regions feel like workshop walls
      ctx.fillStyle = Config.PALETTE.bgDeep;
      ctx.fillRect(0, 0, this.cssWidth, this.cssHeight);

      ctx.translate(this.offsetX + shakeX * this.scale, this.offsetY + shakeY * this.scale);
      ctx.scale(this.scale, this.scale);
    }

    endFrame() {
      this.ctx.restore();
    }

    screenToWorld(clientX, clientY) {
      const rect = this.canvas.getBoundingClientRect();
      const sx = clientX - rect.left;
      const sy = clientY - rect.top;
      return {
        x: (sx - this.offsetX) / this.scale,
        y: (sy - this.offsetY) / this.scale
      };
    }

    worldToScreen(wx, wy) {
      return {
        x: this.offsetX + wx * this.scale,
        y: this.offsetY + wy * this.scale
      };
    }
  }

  LG.ViewportScaler = ViewportScaler;
})(window.LuthierGame);
