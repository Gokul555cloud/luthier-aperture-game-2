/* ==========================================================================
   Layered Acoustic Workshop Environment — Offscreen Multi-Plane Architecture
   ==========================================================================
   Layer 0 (farLayer)   : Plaster wall, rafters, arched window + courtyard,
                          clerestory transom, deep shelves, drying tonewood
   Layer 1 (midLayer)   : Wall-mounted musical instruments (acoustic guitar,
                          violin + bow, mandolin, soundboard mold), tool rack,
                          blueprints, rear timber table & hanging cam clamps
   Layer 2 (benchLayer) : Foreground multi-plank walnut workbench, brass ruler
                          inlay, dog holes, bench wings, low-contrast edge props
   Layer 3 (rigLayer)   : Engineered iron & turned-brass aperture rig stanchions,
                          bolted plinths, acoustic conduit bridge & manifold
   ========================================================================== */
window.LuthierGame = window.LuthierGame || {};

(function (LG) {
  const { Config } = LG;

  class WorkshopBackground {
    constructor(textures) {
      this.textures = textures;
      this.farLayer = this._createCanvas();
      this.midLayer = this._createCanvas();
      this.benchLayer = this._createCanvas();
      this.rigLayer = this._createCanvas();

      this._buildFarLayer();
      this._buildMidLayer();
      this._buildBenchLayer();
      this._buildRigLayer();
    }

    _createCanvas() {
      const c = document.createElement("canvas");
      c.width = Config.WORLD_WIDTH;
      c.height = Config.WORLD_HEIGHT;
      return c;
    }

    /* ----------------------------------------------------------------------
       LAYER 0: Far Wall, Exposed Rafters, Windows, Courtyard & Lumber Shelves
       ---------------------------------------------------------------------- */
    _buildFarLayer() {
      const ctx = this.farLayer.getContext("2d");
      const W = Config.WORLD_WIDTH;

      // Limewash upper wall + timber wainscoting lower wall
      ctx.drawImage(this.textures.get("plaster"), 0, 0, W, 246);
      ctx.drawImage(this.textures.get("wall"), 0, 210, W, 175);

      // Chair-rail molding separating plaster and wainscoting
      ctx.fillStyle = "#1d110a";
      ctx.fillRect(0, 206, W, 12);
      ctx.fillStyle = "rgba(218, 168, 98, 0.16)";
      ctx.fillRect(0, 206, W, 2);

      // Subtle wainscoting vertical battens
      for (let x = 0; x <= W; x += 96) {
        ctx.fillStyle = "rgba(14, 7, 3, 0.36)";
        ctx.fillRect(x - 3, 218, 6, 160);
        ctx.fillStyle = "rgba(196, 142, 88, 0.07)";
        ctx.fillRect(x + 3, 218, 2, 160);
      }

      // Exposed diagonal roof rafters / ceiling oak beams
      const oak = this.textures.get("darkOak");
      ctx.save();
      ctx.globalAlpha = 0.92;
      ctx.drawImage(oak, 0, 0, W, 126);
      ctx.restore();

      // Overhead heavy cross-beam brackets
      [180, 480, 800, 1100].forEach((bx) => {
        ctx.fillStyle = "rgba(12, 6, 2, 0.55)";
        ctx.fillRect(bx - 14, 0, 28, 146);
        ctx.strokeStyle = "rgba(148, 102, 54, 0.16)";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(bx - 14, 0, 28, 146);
      });

      // Warm tall arched mullioned workshop window (left)
      this._drawArchedWindow(ctx, 56, 76, 198, 224);

      // Secondary small arched transom window (upper right)
      this._drawTransomWindow(ctx, 1068, 108, 152, 92);

      // Deep shelves holding ageing spruce/maple billets & amber varnish bottles
      this._drawLumberShelf(ctx, 286, 146, 228);
      this._drawVarnishShelf(ctx, 766, 150, 218);

      // Overhead dark walnut acoustic beam rail + inlaid brass molding
      const beamGrad = ctx.createLinearGradient(0, 0, 0, 122);
      beamGrad.addColorStop(0, "#190e08");
      beamGrad.addColorStop(0.68, "#331e11");
      beamGrad.addColorStop(1, "#1e1109");
      ctx.fillStyle = beamGrad;
      ctx.fillRect(0, 0, W, 118);

      const railGrad = ctx.createLinearGradient(0, 116, 0, 126);
      railGrad.addColorStop(0, "#e9cb83");
      railGrad.addColorStop(0.5, "#ad7a2d");
      railGrad.addColorStop(1, "#4f3410");
      ctx.fillStyle = railGrad;
      ctx.fillRect(0, 116, W, 8);

      // Atmospheric warm depth haze softening the far wall plane
      const haze = ctx.createLinearGradient(0, 120, 0, 340);
      haze.addColorStop(0, "rgba(255, 214, 148, 0.05)");
      haze.addColorStop(0.65, "rgba(42, 24, 14, 0.22)");
      haze.addColorStop(1, "rgba(18, 9, 4, 0.56)");
      ctx.fillStyle = haze;
      ctx.fillRect(0, 120, W, 220);
    }

    _drawArchedWindow(ctx, x, y, w, h) {
      ctx.save();
      const archR = w * 0.5;
      const trace = () => {
        ctx.beginPath();
        ctx.moveTo(x, y + h);
        ctx.lineTo(x, y + archR);
        ctx.arc(x + archR, y + archR, archR, Math.PI, 0, false);
        ctx.lineTo(x + w, y + h);
        ctx.closePath();
      };

      // Deep stone/timber recessed reveal
      ctx.fillStyle = "#1c1009";
      ctx.beginPath();
      ctx.roundRect(x - 12, y - 10, w + 24, h + 18, [archR + 12, archR + 12, 6, 6]);
      ctx.fill();

      // Golden afternoon sky outside
      trace();
      ctx.save();
      ctx.clip();
      const sky = ctx.createLinearGradient(x, y, x, y + h);
      sky.addColorStop(0, "#fff0c4");
      sky.addColorStop(0.45, "#f0bd6f");
      sky.addColorStop(0.85, "#b87439");
      sky.addColorStop(1, "#6b3f1f");
      ctx.fillStyle = sky;
      ctx.fillRect(x, y, w, h);

      // Soft distant rooftop gables & courtyard foliage silhouettes
      ctx.fillStyle = "rgba(86, 48, 22, 0.42)";
      ctx.beginPath();
      ctx.moveTo(x, y + h);
      ctx.lineTo(x, y + 162);
      ctx.lineTo(x + 42, y + 134);
      ctx.lineTo(x + 88, y + 160);
      ctx.lineTo(x + 124, y + 146);
      ctx.lineTo(x + 164, y + 122);
      ctx.lineTo(x + w, y + 148);
      ctx.lineTo(x + w, y + h);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = "rgba(74, 46, 22, 0.28)";
      ctx.beginPath();
      ctx.arc(x + 34, y + 190, 42, 0, Math.PI * 2);
      ctx.arc(x + 168, y + 196, 36, 0, Math.PI * 2);
      ctx.fill();

      // Subtle glass warm glare
      const glare = ctx.createLinearGradient(x, y, x + w, y + h);
      glare.addColorStop(0, "rgba(255, 248, 224, 0.25)");
      glare.addColorStop(0.5, "rgba(255, 232, 180, 0)");
      ctx.fillStyle = glare;
      ctx.fillRect(x, y, w, h);
      ctx.restore();

      // Dark wood arched frame & mullions
      trace();
      ctx.strokeStyle = "#29180d";
      ctx.lineWidth = 10;
      ctx.stroke();

      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(x + archR, y);
      ctx.lineTo(x + archR, y + h);
      ctx.moveTo(x, y + h * 0.45);
      ctx.lineTo(x + w, y + h * 0.45);
      ctx.moveTo(x, y + h * 0.72);
      ctx.lineTo(x + w, y + h * 0.72);
      ctx.stroke();

      // Inner warm window sill
      ctx.fillStyle = "#4d2f1a";
      ctx.fillRect(x - 16, y + h - 4, w + 32, 14);
      ctx.fillStyle = "rgba(255, 224, 152, 0.28)";
      ctx.fillRect(x - 16, y + h - 4, w + 32, 2);
      ctx.restore();
    }

    _drawTransomWindow(ctx, x, y, w, h) {
      ctx.save();
      ctx.fillStyle = "#190e08";
      ctx.beginPath();
      ctx.roundRect(x - 8, y - 8, w + 16, h + 16, 10);
      ctx.fill();

      const g = ctx.createLinearGradient(x, y, x, y + h);
      g.addColorStop(0, "rgba(255, 234, 180, 0.65)");
      g.addColorStop(1, "rgba(182, 114, 54, 0.35)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 5);
      ctx.fill();

      ctx.strokeStyle = "#2b190d";
      ctx.lineWidth = 6;
      ctx.stroke();
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(x + w * 0.33, y);
      ctx.lineTo(x + w * 0.33, y + h);
      ctx.moveTo(x + w * 0.66, y);
      ctx.lineTo(x + w * 0.66, y + h);
      ctx.stroke();
      ctx.restore();
    }

    _drawLumberShelf(ctx, x, y, w) {
      ctx.save();
      // Shelf plank + shadow
      ctx.fillStyle = "rgba(10, 5, 2, 0.45)";
      ctx.fillRect(x, y + 6, w, 12);
      ctx.fillStyle = "#3f2616";
      ctx.fillRect(x, y, w, 10);
      ctx.fillStyle = "rgba(220, 174, 112, 0.16)";
      ctx.fillRect(x, y, w, 2);

      // Corbel brackets
      [x + 22, x + w - 28].forEach((bx) => {
        ctx.fillStyle = "#28170c";
        ctx.beginPath();
        ctx.moveTo(bx, y + 10);
        ctx.lineTo(bx + 10, y + 10);
        ctx.lineTo(bx, y + 32);
        ctx.closePath();
        ctx.fill();
      });

      // Drying tonewood billet stacks (spruce & maple)
      const billets = [
        { ox: 14, oy: -10, bw: 92, bh: 9, col: "#7c5531" },
        { ox: 18, oy: -20, bw: 86, bh: 8, col: "#8c653a" },
        { ox: 12, oy: -29, bw: 94, bh: 7, col: "#6e492a" },
        { ox: 124, oy: -12, bw: 82, bh: 11, col: "#6b3e24" },
        { ox: 130, oy: -24, bw: 76, bh: 10, col: "#825232" }
      ];
      for (const b of billets) {
        ctx.fillStyle = b.col;
        ctx.fillRect(x + b.ox, y + b.oy, b.bw, b.bh);
        ctx.strokeStyle = "rgba(24, 12, 6, 0.55)";
        ctx.lineWidth = 1;
        ctx.strokeRect(x + b.ox, y + b.oy, b.bw, b.bh);
      }
      ctx.restore();
    }

    _drawVarnishShelf(ctx, x, y, w) {
      ctx.save();
      ctx.fillStyle = "rgba(10, 5, 2, 0.45)";
      ctx.fillRect(x, y + 6, w, 12);
      ctx.fillStyle = "#3f2616";
      ctx.fillRect(x, y, w, 10);

      // Amber varnish bottles & glue pot
      const bottles = [
        { ox: 26, bw: 18, bh: 30, col: "#8c4a16", neck: 8 },
        { ox: 54, bw: 22, bh: 38, col: "#703610", neck: 10 },
        { ox: 88, bw: 16, bh: 26, col: "#a15c1f", neck: 7 },
        { ox: 124, bw: 26, bh: 22, col: "#544132", neck: 0 } // glue pot
      ];
      for (const b of bottles) {
        ctx.fillStyle = b.col;
        ctx.beginPath();
        ctx.roundRect(x + b.ox, y - b.bh, b.bw, b.bh, [6, 6, 2, 2]);
        ctx.fill();
        if (b.neck > 0) {
          ctx.fillStyle = "#3d220e";
          ctx.fillRect(x + b.ox + b.bw * 0.28, y - b.bh - b.neck, b.bw * 0.44, b.neck);
          ctx.fillStyle = "rgba(255, 210, 126, 0.28)";
          ctx.fillRect(x + b.ox + 3, y - b.bh + 4, 3, b.bh - 8);
        } else {
          // Glue brush handle leaning out
          ctx.strokeStyle = "#9c6e42";
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(x + b.ox + 16, y - b.bh + 4);
          ctx.lineTo(x + b.ox + 28, y - b.bh - 16);
          ctx.stroke();
        }
      }

      // Rolled parchment blueprint resting beside bottles
      ctx.fillStyle = "#a89069";
      ctx.beginPath();
      ctx.roundRect(x + 164, y - 13, 44, 12, 5);
      ctx.fill();
      ctx.fillStyle = "#5c4223";
      ctx.beginPath();
      ctx.ellipse(x + 165, y - 7, 3, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    /* ----------------------------------------------------------------------
       LAYER 1: Midground Instruments, Tool Rack, Blueprints & Rear Table
       ---------------------------------------------------------------------- */
    _buildMidLayer() {
      const ctx = this.midLayer.getContext("2d");
      const W = Config.WORLD_WIDTH;

      // Soft lower-contrast rear workbench behind the foreground bench
      ctx.drawImage(this.textures.get("backBench"), 0, 290, W, 62);
      ctx.fillStyle = "rgba(220, 168, 102, 0.10)";
      ctx.fillRect(0, 290, W, 2);

      // Hanging wooden cam clamps lined beneath the rear table lip
      [96, 134, 172, 1106, 1144, 1182].forEach((cx, i) => {
        ctx.fillStyle = "#4d3019";
        ctx.fillRect(cx - 4, 298, 8, 28 + (i % 2) * 4);
        ctx.fillStyle = "#6e4626";
        ctx.fillRect(cx - 9, 304, 18, 5);
        ctx.fillRect(cx - 9, 318, 18, 5);
      });

      // Left-mid pinned parchment luthiery blueprint
      this._drawBlueprint(ctx, 292, 198, 108, 82);

      // Hanging musical instruments (muted contrast so foreground machines pop)
      ctx.save();
      ctx.globalAlpha = 0.86;
      this._drawAcousticGuitar(ctx, 466, 206, 0.72, -0.06);
      this._drawViolinAndBow(ctx, 818, 208, 0.76, 0.08);
      this._drawMandolin(ctx, 922, 224, 0.64, -0.10);
      ctx.restore();

      // Secondary craftsman tool rack on right wall
      this._drawToolRack(ctx, 1004, 212, 224, 98);

      // Soft atmospheric veil pulling midground instruments gracefully behind bench
      const veil = ctx.createLinearGradient(0, 120, 0, 345);
      veil.addColorStop(0, "rgba(28, 16, 9, 0.18)");
      veil.addColorStop(0.7, "rgba(28, 16, 9, 0.24)");
      veil.addColorStop(1, "rgba(18, 10, 5, 0.50)");
      ctx.fillStyle = veil;
      ctx.fillRect(0, 120, W, 225);
    }

    _drawBlueprint(ctx, x, y, w, h) {
      ctx.save();
      ctx.translate(x + w * 0.5, y + h * 0.5);
      ctx.rotate(-0.04);
      ctx.fillStyle = "rgba(10, 5, 2, 0.36)";
      ctx.fillRect(-w * 0.5 + 3, -h * 0.5 + 4, w, h);
      ctx.fillStyle = "#b89f74";
      ctx.fillRect(-w * 0.5, -h * 0.5, w, h);

      // Fine sepia guitar rosette schematic
      ctx.strokeStyle = "rgba(58, 36, 18, 0.52)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(-14, 2, 20, 0, Math.PI * 2);
      ctx.arc(-14, 2, 12, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-40, 2);
      ctx.lineTo(42, 2);
      ctx.moveTo(16, -24);
      ctx.lineTo(16, 26);
      ctx.stroke();

      // Brass tacks
      ctx.fillStyle = "#c9973e";
      ctx.beginPath();
      ctx.arc(-w * 0.5 + 7, -h * 0.5 + 7, 2.5, 0, Math.PI * 2);
      ctx.arc(w * 0.5 - 7, -h * 0.5 + 7, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    _drawAcousticGuitar(ctx, x, y, scale, rot) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.scale(scale, scale);

      // Cast wall shadow
      ctx.fillStyle = "rgba(10, 5, 2, 0.42)";
      ctx.beginPath();
      ctx.ellipse(6, 54, 44, 52, 0, 0, Math.PI * 2);
      ctx.fill();

      // Neck & dark rosewood headstock
      ctx.fillStyle = "#3c2312";
      ctx.fillRect(-6, -92, 12, 108);
      ctx.fillStyle = "#261409";
      ctx.beginPath();
      ctx.roundRect(-10, -114, 20, 26, 3);
      ctx.fill();

      // Figure-8 spruce body
      const bodyGrad = ctx.createLinearGradient(-44, 0, 44, 96);
      bodyGrad.addColorStop(0, "#b88248");
      bodyGrad.addColorStop(0.55, "#936031");
      bodyGrad.addColorStop(1, "#5c3618");
      ctx.fillStyle = bodyGrad;
      ctx.strokeStyle = "#341c0c";
      ctx.lineWidth = 3;

      ctx.beginPath();
      ctx.ellipse(0, 20, 31, 28, 0, 0, Math.PI * 2);
      ctx.ellipse(0, 62, 42, 38, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Soundhole + rosette
      ctx.fillStyle = "#1a0e07";
      ctx.beginPath();
      ctx.arc(0, 36, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(232, 198, 132, 0.55)";
      ctx.lineWidth = 2;
      ctx.stroke();

      // Bridge
      ctx.fillStyle = "#2d170a";
      ctx.fillRect(-16, 68, 32, 7);

      // Subtle strings
      ctx.strokeStyle = "rgba(236, 214, 174, 0.36)";
      ctx.lineWidth = 0.8;
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.moveTo(i * 2.2, -104);
        ctx.lineTo(i * 2.6, 70);
        ctx.stroke();
      }
      ctx.restore();
    }

    _drawViolinAndBow(ctx, x, y, scale, rot) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.scale(scale, scale);

      // Wall shadow
      ctx.fillStyle = "rgba(10, 5, 2, 0.42)";
      ctx.beginPath();
      ctx.ellipse(5, 42, 32, 48, 0, 0, Math.PI * 2);
      ctx.fill();

      // Neck & scroll
      ctx.fillStyle = "#2b160a";
      ctx.fillRect(-4, -74, 8, 86);
      ctx.beginPath();
      ctx.arc(0, -78, 7, 0, Math.PI * 2);
      ctx.fill();

      // Amber-varnished violin body
      const vg = ctx.createLinearGradient(-28, 0, 28, 80);
      vg.addColorStop(0, "#a85624");
      vg.addColorStop(0.55, "#7d3814");
      vg.addColorStop(1, "#4a1d08");
      ctx.fillStyle = vg;
      ctx.strokeStyle = "#2c1105";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(0, 18, 22, 22, 0, 0, Math.PI * 2);
      ctx.ellipse(0, 56, 29, 28, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // F-holes
      ctx.strokeStyle = "#1c0a03";
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-12, 30);
      ctx.quadraticCurveTo(-8, 42, -13, 52);
      ctx.moveTo(12, 30);
      ctx.quadraticCurveTo(8, 42, 13, 52);
      ctx.stroke();

      // Tailpiece
      ctx.fillStyle = "#1a0d06";
      ctx.beginPath();
      ctx.moveTo(-5, 62);
      ctx.lineTo(5, 62);
      ctx.lineTo(2, 82);
      ctx.lineTo(-2, 82);
      ctx.closePath();
      ctx.fill();

      // Resting wooden bow angled lightly behind violin
      ctx.strokeStyle = "#7a441d";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(32, -52);
      ctx.lineTo(40, 82);
      ctx.stroke();
      ctx.strokeStyle = "rgba(242, 228, 198, 0.45)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(35, -48);
      ctx.lineTo(43, 78);
      ctx.stroke();

      ctx.restore();
    }

    _drawMandolin(ctx, x, y, scale, rot) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.scale(scale, scale);

      ctx.fillStyle = "rgba(10, 5, 2, 0.36)";
      ctx.beginPath();
      ctx.ellipse(5, 42, 28, 36, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#331c0e";
      ctx.fillRect(-4, -56, 8, 70);

      const mg = ctx.createRadialGradient(-6, 30, 6, 0, 42, 34);
      mg.addColorStop(0, "#b87c42");
      mg.addColorStop(1, "#5c3014");
      ctx.fillStyle = mg;
      ctx.beginPath();
      ctx.moveTo(0, -4);
      ctx.bezierCurveTo(26, 2, 32, 34, 24, 58);
      ctx.quadraticCurveTo(0, 76, -24, 58);
      ctx.bezierCurveTo(-32, 34, -26, 2, 0, -4);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#2b160a";
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = "#170b05";
      ctx.beginPath();
      ctx.ellipse(0, 30, 8, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    _drawToolRack(ctx, x, y, w, h) {
      ctx.save();
      ctx.fillStyle = "rgba(18, 10, 5, 0.60)";
      ctx.strokeStyle = "#54341c";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 7);
      ctx.fill();
      ctx.stroke();

      // Brass tuning fork
      ctx.strokeStyle = "#b8893c";
      ctx.lineWidth = 4;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(x + 30, y + 20);
      ctx.lineTo(x + 30, y + 54);
      ctx.arc(x + 41, y + 54, 11, Math.PI, 0, true);
      ctx.lineTo(x + 52, y + 20);
      ctx.moveTo(x + 41, y + 65);
      ctx.lineTo(x + 41, y + 84);
      ctx.stroke();

      // Three chisels / gouges
      [88, 114, 140].forEach((cx, i) => {
        ctx.fillStyle = "#704222";
        ctx.fillRect(x + cx - 5, y + 18, 10, 28);
        ctx.fillStyle = "#a87a30";
        ctx.fillRect(x + cx - 6, y + 46, 12, 5);
        ctx.fillStyle = "#95999e";
        ctx.fillRect(x + cx - 3.5, y + 51, 7, 34 - i * 3);
      });

      // Caliper compass
      ctx.strokeStyle = "#b38436";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x + 188, y + 18);
      ctx.lineTo(x + 174, y + 82);
      ctx.moveTo(x + 188, y + 18);
      ctx.lineTo(x + 202, y + 82);
      ctx.stroke();
      ctx.restore();
    }

    /* ----------------------------------------------------------------------
       LAYER 2: Foreground Butcher-Block Workbench, Ruler Inlay & Edge Props
       ---------------------------------------------------------------------- */
    _buildBenchLayer() {
      const ctx = this.benchLayer.getContext("2d");
      const W = Config.WORLD_WIDTH;
      const H = Config.WORLD_HEIGHT;

      // Ambient occlusion shadow trough separating rear wall/table from main bench
      const trough = ctx.createLinearGradient(0, 286, 0, 336);
      trough.addColorStop(0, "rgba(8, 4, 2, 0)");
      trough.addColorStop(1, "rgba(8, 4, 2, 0.72)");
      ctx.fillStyle = trough;
      ctx.fillRect(0, 286, W, 50);

      // Main multi-plank walnut workbench surface
      ctx.drawImage(this.textures.get("bench"), 0, 326, W, H - 326);

      // Beveled front chamfer lip catching overhead workshop light
      const bevelGrad = ctx.createLinearGradient(0, 326, 0, 340);
      bevelGrad.addColorStop(0, "#9e6b3d");
      bevelGrad.addColorStop(0.35, "#6e4524");
      bevelGrad.addColorStop(1, "rgba(28, 15, 7, 0)");
      ctx.fillStyle = bevelGrad;
      ctx.fillRect(0, 326, W, 14);

      // Subtle inlaid brass workbench drafting lines & front edge ruler ticks
      ctx.save();
      ctx.strokeStyle = "rgba(246, 219, 150, 0.14)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(64, 354);
      ctx.lineTo(1216, 354);
      ctx.moveTo(64, 608);
      ctx.lineTo(1216, 608);
      ctx.stroke();

      // Brass measurement ruler ticks along lower drafting edge
      for (let rx = 180; rx <= 1100; rx += 16) {
        if (rx > 500 && rx < 780) continue; // Keep clear beneath center pluck lever
        const major = (rx - 180) % 64 === 0;
        ctx.strokeStyle = major ? "rgba(246, 219, 150, 0.24)" : "rgba(246, 219, 150, 0.11)";
        ctx.lineWidth = major ? 1.5 : 1;
        ctx.beginPath();
        ctx.moveTo(rx, 608);
        ctx.lineTo(rx, 608 + (major ? 10 : 5));
        ctx.stroke();
      }

      // Recessed square bench dog holes near far corners
      [[64, 520], [1216, 520], [64, 412], [1216, 412]].forEach(([dx, dy]) => {
        ctx.fillStyle = "rgba(12, 6, 3, 0.65)";
        ctx.fillRect(dx - 8, dy - 6, 16, 12);
        ctx.strokeStyle = "rgba(186, 134, 72, 0.18)";
        ctx.lineWidth = 1;
        ctx.strokeRect(dx - 8, dy - 6, 16, 12);
      });
      ctx.restore();

      // Grounded, low-contrast edge props keeping interactive zones completely open
      this._drawEdgeProps(ctx);
    }

    _drawEdgeProps(ctx) {
      ctx.save();
      // LEFT WING: Shaving tray + curled spruce plane shavings + brass block plane
      ctx.fillStyle = "rgba(10, 5, 2, 0.48)";
      ctx.beginPath();
      ctx.ellipse(98, 650, 62, 20, -0.05, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#362011";
      ctx.strokeStyle = "#7a5328";
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.roundRect(40, 616, 114, 46, 12);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = "#cfa064";
      ctx.lineWidth = 2.6;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.arc(72 + i * 20, 640, 8.5, 0.2, Math.PI * 1.72);
        ctx.stroke();
      }

      // Miniature wooden mallet resting top-left corner of bench apron
      ctx.save();
      ctx.translate(64, 372);
      ctx.rotate(0.45);
      ctx.fillStyle = "rgba(10, 5, 2, 0.40)";
      ctx.fillRect(-10, -2, 62, 12);
      ctx.fillStyle = "#5c391f";
      ctx.fillRect(0, 0, 52, 8);
      ctx.fillStyle = "#7a4d2b";
      ctx.beginPath();
      ctx.roundRect(-14, -10, 22, 28, 4);
      ctx.fill();
      ctx.restore();

      // RIGHT WING: Amber rosin puck + brass oil can + coiled bronze fret wire
      ctx.fillStyle = "rgba(10, 5, 2, 0.50)";
      ctx.beginPath();
      ctx.ellipse(1192, 652, 36, 16, 0.08, 0, Math.PI * 2);
      ctx.fill();

      const puckGrad = ctx.createRadialGradient(1182, 636, 4, 1190, 644, 28);
      puckGrad.addColorStop(0, "#e6b462");
      puckGrad.addColorStop(0.7, "#9e591c");
      puckGrad.addColorStop(1, "#4d2408");
      ctx.fillStyle = puckGrad;
      ctx.beginPath();
      ctx.ellipse(1190, 644, 26, 14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#c99a4d";
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // Brass oil can near far right edge
      ctx.fillStyle = "rgba(10, 5, 2, 0.45)";
      ctx.beginPath();
      ctx.ellipse(1214, 386, 20, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      const oilGrad = ctx.createLinearGradient(1196, 360, 1230, 385);
      oilGrad.addColorStop(0, "#e0b768");
      oilGrad.addColorStop(0.5, "#9c6e24");
      oilGrad.addColorStop(1, "#4f340e");
      ctx.fillStyle = oilGrad;
      ctx.beginPath();
      ctx.ellipse(1212, 376, 16, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#d9b060";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(1212, 365);
      ctx.lineTo(1204, 342);
      ctx.stroke();

      ctx.restore();
    }

    /* ----------------------------------------------------------------------
       LAYER 3: Engineered Brass & Iron Aperture Rig Stanchions + Manifold Bridge
       ---------------------------------------------------------------------- */
    _buildRigLayer() {
      const ctx = this.rigLayer.getContext("2d");

      // Overhead arched brass acoustic manifold connecting all 3 rigs
      ctx.save();
      ctx.strokeStyle = "#2b1a0b";
      ctx.lineWidth = 30;
      ctx.beginPath();
      ctx.moveTo(270, 432);
      ctx.quadraticCurveTo(640, 206, 1010, 432);
      ctx.stroke();

      const bridgeGrad = ctx.createLinearGradient(250, 240, 1030, 440);
      bridgeGrad.addColorStop(0, "#6e4b1a");
      bridgeGrad.addColorStop(0.28, "#e6c373");
      bridgeGrad.addColorStop(0.5, "#b37e2e");
      bridgeGrad.addColorStop(0.72, "#e6c373");
      bridgeGrad.addColorStop(1, "#6e4b1a");
      ctx.strokeStyle = bridgeGrad;
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.moveTo(270, 432);
      ctx.quadraticCurveTo(640, 206, 1010, 432);
      ctx.stroke();

      // Secondary hollow copper-brass resonance conduit
      ctx.strokeStyle = "rgba(255, 224, 152, 0.36)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(270, 426);
      ctx.quadraticCurveTo(640, 200, 1010, 426);
      ctx.stroke();

      // Tensioned guy wires from center dome peak to outer stanchions
      ctx.strokeStyle = "rgba(246, 219, 150, 0.25)";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(270, 310);
      ctx.lineTo(640, 250);
      ctx.lineTo(1010, 310);
      ctx.stroke();

      // Ornate rivets along the brass acoustic bridge
      for (let i = 0; i <= 16; i++) {
        const t = i / 16;
        const inv = 1 - t;
        const rx = inv * inv * 270 + 2 * inv * t * 640 + t * t * 1010;
        const ry = inv * inv * 432 + 2 * inv * t * 206 + t * t * 432;
        ctx.fillStyle = "#3f270a";
        ctx.beginPath();
        ctx.arc(rx, ry, 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#f2d68d";
        ctx.beginPath();
        ctx.arc(rx - 1, ry - 1, 1.7, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Individual wrought-iron & turned-brass A-frame stanchions for each machine
      Config.MACHINES.forEach((m) => {
        this._drawRigStanchion(ctx, m);
      });
    }

    _drawRigStanchion(ctx, m) {
      const { x, y, radius } = m;
      ctx.save();

      // Grounding recessed contact plinth shadow on the walnut bench
      ctx.fillStyle = "rgba(8, 4, 2, 0.56)";
      ctx.beginPath();
      ctx.ellipse(x + 2, y + radius + 30, radius * 0.92, 26, 0, 0, Math.PI * 2);
      ctx.fill();

      // Angled cast-iron A-frame support legs anchoring rig to bench
      ctx.strokeStyle = "#261a14";
      ctx.lineWidth = 14;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(x - radius * 0.62, y + radius * 0.55);
      ctx.lineTo(x - radius * 0.78, y + radius + 24);
      ctx.moveTo(x + radius * 0.62, y + radius * 0.55);
      ctx.lineTo(x + radius * 0.78, y + radius + 24);
      ctx.stroke();

      // Turned brass tension struts echoing inner diagonal
      ctx.strokeStyle = "#9c7029";
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(x - radius * 0.62, y + radius * 0.55);
      ctx.lineTo(x - radius * 0.78, y + radius + 24);
      ctx.moveTo(x + radius * 0.62, y + radius * 0.55);
      ctx.lineTo(x + radius * 0.78, y + radius + 24);
      ctx.stroke();

      // Top brass mounting yoke entering overhead manifold
      const yokeGrad = ctx.createLinearGradient(x - 16, y - radius - 34, x + 16, y - radius - 34);
      yokeGrad.addColorStop(0, "#664516");
      yokeGrad.addColorStop(0.5, "#edd082");
      yokeGrad.addColorStop(1, "#5c3d12");
      ctx.fillStyle = yokeGrad;
      ctx.fillRect(x - 11, y - radius - 34, 22, 36);

      // Flanged bench mounting shoes + brass bolts
      [-radius * 0.78, radius * 0.78].forEach((ox) => {
        ctx.fillStyle = "#332218";
        ctx.strokeStyle = "#9c7029";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.roundRect(x + ox - 14, y + radius + 16, 28, 12, 4);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = "#f2d68d";
        ctx.beginPath();
        ctx.arc(x + ox, y + radius + 22, 2.5, 0, Math.PI * 2);
        ctx.fill();
      });

      // Subtle dark grounding isolation halo behind the interactive soundboard
      // (Creates crisp figure-ground contrast against the detailed workshop)
      const halo = ctx.createRadialGradient(x, y, radius * 0.72, x, y, radius + 36);
      halo.addColorStop(0, "rgba(12, 6, 2, 0.54)");
      halo.addColorStop(0.65, "rgba(12, 6, 2, 0.24)");
      halo.addColorStop(1, "rgba(12, 6, 2, 0)");
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(x, y, radius + 36, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    // Layered render API with subtle pointer-driven depth parallax
    render(ctx, timeSeconds = 0, parallaxX = 0, parallaxY = 0, machines = null) {
      // Layer 0: Far wall & window (strongest subtle parallax)
      ctx.save();
      ctx.translate(parallaxX * 6, parallaxY * 3);
      ctx.drawImage(this.farLayer, -10, -6, Config.WORLD_WIDTH + 20, Config.WORLD_HEIGHT + 12);
      ctx.restore();

      // Layer 1: Midground instruments & rear table
      ctx.save();
      ctx.translate(parallaxX * 3, parallaxY * 1.5);
      ctx.drawImage(this.midLayer, -6, -3, Config.WORLD_WIDTH + 12, Config.WORLD_HEIGHT + 6);
      ctx.restore();

      // Layer 2: Foreground workbench (locked to interactive coordinate space)
      ctx.drawImage(this.benchLayer, 0, 0);

      // Layer 3: Structural aperture rig stanchions & overhead bridge
      ctx.drawImage(this.rigLayer, 0, 0);

      // Dynamic acoustic bridge status nodes pulsing gently above each rig
      if (machines) {
        this._drawBridgeIndicators(ctx, machines, timeSeconds);
      }
    }

    _drawBridgeIndicators(ctx, machines, timeSeconds) {
      ctx.save();
      machines.forEach((m) => {
        const bx = m.x;
        const by = m.y - m.radius - 28;
        const active = m.aligned || m.completed;
        const pulse = 0.72 + Math.sin(timeSeconds * 6 + m.id) * 0.28;

        ctx.fillStyle = active ? "#72e3a4" : (m.target !== null ? "#ffbe4f" : "#5e4327");
        if (active) {
          ctx.shadowColor = "#72e3a4";
          ctx.shadowBlur = 12 * pulse;
        }
        ctx.beginPath();
        ctx.arc(bx, by, active ? 5.5 : 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = "#2b190b";
        ctx.lineWidth = 1.4;
        ctx.stroke();
      });
      ctx.restore();
    }
  }

  LG.WorkshopBackground = WorkshopBackground;
})(window.LuthierGame);
