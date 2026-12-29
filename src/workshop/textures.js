/* ==========================================================================
   Procedural Texture Cache — Offscreen Wood Grain & Workshop Materials
   ========================================================================== */
window.LuthierGame = window.LuthierGame || {};

(function (LG) {
  // Deterministic PRNG for consistent handcrafted wood grain
  function seededRandom(seed) {
    let s = seed >>> 0;
    return () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  function buildWoodCanvas(width, height, options) {
    const c = document.createElement("canvas");
    c.width = width;
    c.height = height;
    const ctx = c.getContext("2d");
    const rand = seededRandom(options.seed || 42);

    const grad = ctx.createLinearGradient(0, 0, width, height);
    grad.addColorStop(0, options.baseLight);
    grad.addColorStop(0.5, options.baseMid);
    grad.addColorStop(1, options.baseDark);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    const horizontal = options.orientation !== "vertical";
    const count = options.grainCount || 85;
    for (let i = 0; i < count; i++) {
      const pos = (i / count) * (horizontal ? height : width) + (rand() - 0.5) * 4;
      const alpha = options.grainAlpha * (0.35 + rand() * 0.65);
      ctx.strokeStyle = rand() > 0.35
        ? `rgba(38, 18, 6, ${alpha.toFixed(3)})`
        : `rgba(255, 224, 172, ${(alpha * 0.45).toFixed(3)})`;
      ctx.lineWidth = 0.6 + rand() * 1.9;
      ctx.beginPath();

      const waveAmp = options.waveAmp || 3.2;
      const waveFreq = (0.008 + rand() * 0.014);
      const phase = rand() * Math.PI * 2;

      if (horizontal) {
        ctx.moveTo(0, pos);
        for (let x = 0; x <= width; x += 24) {
          const y = pos + Math.sin(x * waveFreq + phase) * waveAmp;
          ctx.lineTo(x, y);
        }
      } else {
        ctx.moveTo(pos, 0);
        for (let y = 0; y <= height; y += 24) {
          const x = pos + Math.sin(y * waveFreq + phase) * waveAmp;
          ctx.lineTo(x, y);
        }
      }
      ctx.stroke();
    }

    // Subtle fine pores / lacquer satin sheen
    const sheen = ctx.createRadialGradient(
      width * 0.32, height * 0.25, 10,
      width * 0.5, height * 0.5, Math.max(width, height) * 0.72
    );
    sheen.addColorStop(0, "rgba(255, 232, 188, 0.14)");
    sheen.addColorStop(1, "rgba(18, 9, 4, 0.18)");
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, width, height);

    return c;
  }

  class TextureCache {
    constructor() {
      this.surfaces = {};
      this.buildAll();
    }

    buildAll() {
      // Tonewood soundboard textures
      this.surfaces.spruce = buildWoodCanvas(340, 340, {
        seed: 101,
        baseLight: "#d9a96c",
        baseMid: "#bc854b",
        baseDark: "#8a5a2d",
        orientation: "vertical",
        grainCount: 110,
        grainAlpha: 0.20,
        waveAmp: 2.0
      });

      this.surfaces.cedar = buildWoodCanvas(360, 360, {
        seed: 202,
        baseLight: "#be764a",
        baseMid: "#9b5630",
        baseDark: "#6a341a",
        orientation: "vertical",
        grainCount: 105,
        grainAlpha: 0.24,
        waveAmp: 2.8
      });

      this.surfaces.maple = buildWoodCanvas(340, 340, {
        seed: 303,
        baseLight: "#dfc28f",
        baseMid: "#bf9963",
        baseDark: "#8d673c",
        orientation: "horizontal",
        grainCount: 95,
        grainAlpha: 0.18,
        waveAmp: 5.2
      });

      this.surfaces.bench = buildWoodCanvas(1280, 360, {
        seed: 404,
        baseLight: "#72492a",
        baseMid: "#57341b",
        baseDark: "#382010",
        orientation: "horizontal",
        grainCount: 140,
        grainAlpha: 0.28,
        waveAmp: 4.5
      });

      this.surfaces.wall = buildWoodCanvas(1280, 420, {
        seed: 505,
        baseLight: "#442c1d",
        baseMid: "#331f14",
        baseDark: "#22130c",
        orientation: "vertical",
        grainCount: 120,
        grainAlpha: 0.16,
        waveAmp: 1.5
      });
    }

    get(name) {
      return this.surfaces[name];
    }
  }

  LG.TextureCache = TextureCache;
})(window.LuthierGame);
