/* ==========================================================================
   Procedural Texture Cache — Offscreen Wood Grain, Plaster & Workshop Finishes
   ========================================================================== */
window.LuthierGame = window.LuthierGame || {};

(function (LG) {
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
      const waveFreq = 0.008 + rand() * 0.014;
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

    // Optional plank joinery seams (great for butcher-block benches & wainscoting)
    if (options.planks && options.planks > 1) {
      for (let p = 1; p < options.planks; p++) {
        const y = Math.round((p / options.planks) * height);
        ctx.fillStyle = "rgba(18, 8, 3, 0.34)";
        ctx.fillRect(0, y - 1, width, 2);
        ctx.fillStyle = "rgba(255, 214, 152, 0.09)";
        ctx.fillRect(0, y + 1, width, 1);
      }
    }

    // Subtle lacquer patina & radial sheen
    const sheen = ctx.createRadialGradient(
      width * 0.32, height * 0.25, 10,
      width * 0.5, height * 0.5, Math.max(width, height) * 0.72
    );
    sheen.addColorStop(0, "rgba(255, 232, 188, 0.14)");
    sheen.addColorStop(1, "rgba(18, 9, 4, 0.20)");
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, width, height);

    // Optional subtle workbench scuffs/tool wear
    if (options.patina) {
      ctx.save();
      ctx.strokeStyle = "rgba(255, 218, 168, 0.06)";
      ctx.lineWidth = 1;
      for (let i = 0; i < 42; i++) {
        const sx = rand() * width;
        const sy = rand() * height;
        const len = 14 + rand() * 58;
        const ang = (rand() - 0.5) * 0.35;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + Math.cos(ang) * len, sy + Math.sin(ang) * len);
        ctx.stroke();
      }
      ctx.restore();
    }

    return c;
  }

  function buildPlasterCanvas(width, height, seed = 707) {
    const c = document.createElement("canvas");
    c.width = width;
    c.height = height;
    const ctx = c.getContext("2d");
    const rand = seededRandom(seed);

    const grad = ctx.createLinearGradient(0, 0, 0, height);
    grad.addColorStop(0, "#24160f");
    grad.addColorStop(0.55, "#3a2518");
    grad.addColorStop(1, "#2a1910");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    // Soft aged limewash mottling
    for (let i = 0; i < 90; i++) {
      const x = rand() * width;
      const y = rand() * height;
      const r = 36 + rand() * 110;
      const light = rand() > 0.48;
      const g = ctx.createRadialGradient(x, y, 4, x, y, r);
      g.addColorStop(0, light ? "rgba(138, 92, 54, 0.075)" : "rgba(14, 7, 3, 0.09)");
      g.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    return c;
  }

  class TextureCache {
    constructor() {
      this.surfaces = {};
      this.buildAll();
    }

    buildAll() {
      // Tonewood soundboard textures (high clarity for interactive hero machines)
      this.surfaces.spruce = buildWoodCanvas(340, 340, {
        seed: 101,
        baseLight: "#dfb072",
        baseMid: "#c0894f",
        baseDark: "#8c5c2f",
        orientation: "vertical",
        grainCount: 115,
        grainAlpha: 0.21,
        waveAmp: 1.9
      });

      this.surfaces.cedar = buildWoodCanvas(360, 360, {
        seed: 202,
        baseLight: "#c4794d",
        baseMid: "#9f5932",
        baseDark: "#6e361b",
        orientation: "vertical",
        grainCount: 110,
        grainAlpha: 0.24,
        waveAmp: 2.8
      });

      this.surfaces.maple = buildWoodCanvas(340, 340, {
        seed: 303,
        baseLight: "#e4c895",
        baseMid: "#c39d66",
        baseDark: "#916b3f",
        orientation: "horizontal",
        grainCount: 100,
        grainAlpha: 0.19,
        waveAmp: 5.4
      });

      // Heavy foreground walnut workbench (multi-plank butcher block with patina)
      this.surfaces.bench = buildWoodCanvas(1280, 400, {
        seed: 404,
        baseLight: "#653f24",
        baseMid: "#4d2d18",
        baseDark: "#2c170b",
        orientation: "horizontal",
        grainCount: 165,
        grainAlpha: 0.30,
        waveAmp: 4.2,
        planks: 6,
        patina: true
      });

      // Secondary rear timber table (darker, lower contrast for depth)
      this.surfaces.backBench = buildWoodCanvas(1280, 120, {
        seed: 455,
        baseLight: "#3b2314",
        baseMid: "#2c1a0e",
        baseDark: "#1d1008",
        orientation: "horizontal",
        grainCount: 70,
        grainAlpha: 0.22,
        waveAmp: 3.0,
        planks: 2
      });

      // Lower wainscoting wall timber
      this.surfaces.wall = buildWoodCanvas(1280, 420, {
        seed: 505,
        baseLight: "#3a2518",
        baseMid: "#2b1a10",
        baseDark: "#1b0f09",
        orientation: "vertical",
        grainCount: 120,
        grainAlpha: 0.18,
        waveAmp: 1.5
      });

      // Upper limewash plaster wall
      this.surfaces.plaster = buildPlasterCanvas(1280, 320, 707);

      // Aged dark oak for structural rafters & shelves
      this.surfaces.darkOak = buildWoodCanvas(640, 140, {
        seed: 808,
        baseLight: "#351f12",
        baseMid: "#25140b",
        baseDark: "#160b06",
        orientation: "horizontal",
        grainCount: 65,
        grainAlpha: 0.28,
        waveAmp: 2.2
      });
    }

    get(name) {
      return this.surfaces[name];
    }
  }

  LG.TextureCache = TextureCache;
})(window.LuthierGame);
