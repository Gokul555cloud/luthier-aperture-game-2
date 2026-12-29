/* ==========================================================================
   Collision & Interaction Detection — Single Source of Truth Hit-Testing,
   Shutter-to-Silhouette Containment & Capture Validation
   ========================================================================== */
window.LuthierGame = window.LuthierGame || {};

(function (LG) {
  const { Config } = LG;

  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  function pointInCircle(px, py, cx, cy, r) {
    const dx = px - cx;
    const dy = py - cy;
    return dx * dx + dy * dy <= r * r;
  }

  function pointInRect(px, py, rx, ry, rw, rh) {
    return px >= rx && px <= rx + rw && py >= ry && py <= ry + rh;
  }

  function pointInCenteredRect(px, py, cx, cy, w, h) {
    return Math.abs(px - cx) <= w * 0.5 && Math.abs(py - cy) <= h * 0.5;
  }

  function circleDistance(ax, ay, bx, by) {
    return Math.hypot(bx - ax, by - ay);
  }

  // Exact circle-in-circle optical containment check between moving silhouette and iris opening
  function evaluateSilhouetteContainment(silhouette, openRadius, focus = 0.68) {
    const boundR = Config.SILHOUETTE_BOUND_RADIUS || 16;
    const dist = Math.hypot(silhouette.x, silhouette.y);
    const captureR = silhouette.getCaptureRadius(focus);

    // Distance from silhouette outer edge to closed iris blade rim
    const outerReach = dist + boundR * 0.78;
    const overflow = Math.max(0, outerReach - openRadius);
    const occlusionRatio = clamp(overflow / Math.max(1, boundR), 0, 1);

    const insideAperture = occlusionRatio < 0.68;
    const insideReticle = dist <= captureR * 1.12;
    const spatialAlign = clamp(1 - dist / (captureR * 1.38), 0, 1);

    return {
      dist,
      boundR,
      openRadius,
      captureR,
      occlusionRatio,
      insideAperture,
      insideReticle,
      spatialAlign,
      occluded: !insideAperture
    };
  }

  // Strict multi-gate capture validator preventing invalid captures
  function validateCaptureAttempt(machine) {
    if (!machine || machine.target === null) {
      return { valid: false, code: "REST", reason: "Machine is resting" };
    }
    if (machine.completed || machine.silhouette.captured) {
      return { valid: false, code: "ALREADY_CAPTURED", reason: "Silhouette already captured" };
    }
    if (machine.shutterSnap > 0.25) {
      return { valid: false, code: "SHUTTER_BUSY", reason: "Shutter is mid-snap" };
    }

    const openR = machine.getOpenRadius();
    const cont = evaluateSilhouetteContainment(machine.silhouette, openR, machine.displayFocus);
    const clarity = machine.getClarity();

    if (cont.occluded && !machine.aligned) {
      return { valid: false, code: "OCCLUDED", reason: "Iris blades are clipping the silhouette — open wider!" };
    }

    const sharpEnough = machine.aligned || clarity >= Config.CAPTURE_MIN_CLARITY;
    if (!sharpEnough) {
      return { valid: false, code: "BLURRED", reason: "Silhouette out of focus — tune aperture until sharp!" };
    }

    if (cont.spatialAlign < Config.CAPTURE_MIN_ALIGNMENT) {
      return { valid: false, code: "MISALIGNED", reason: "Wait for silhouette to cross the center reticle" };
    }

    return {
      valid: true,
      code: "VALID",
      reason: "Capture valid",
      clarity,
      spatialAlign: cont.spatialAlign,
      containment: cont
    };
  }

  // Strict z-order pointer resolver ensuring zero overlapping double-triggers
  function resolvePointerTarget(wx, wy, { buttons = [], lever = null, machines = [] } = {}) {
    // 1. Top-most HUD circular buttons (hints, mute, pause)
    for (const btn of buttons) {
      if (pointInCircle(wx, wy, btn.x, btn.y, btn.r)) {
        return { kind: "button", id: btn.id, btn, cursor: "pointer" };
      }
    }

    // 2. Master bench PLUCK / SNAP lever
    if (lever && pointInCenteredRect(wx, wy, lever.x, lever.y, lever.width, lever.height)) {
      return { kind: "lever", id: "pluck_lever", cursor: "pointer" };
    }

    // 3. Aperture machine interactive controls (inner priority before outer ring)
    for (const m of machines) {
      const dx = wx - m.x;
      const dy = wy - m.y;

      // 3a. Upper-right knurled brass Focus collar thumbwheel
      const fPos = m._getFocusDialLocalPos();
      if (pointInCircle(dx, dy, fPos.x, fPos.y, 26)) {
        return { kind: "machine", machineId: m.id, zone: "focus", cursor: "ns-resize" };
      }

      // 3b. Lower inlaid 4-fret soundboard selector strip
      const fIdx = m.hitTestFret(wx, wy);
      if (fIdx !== -1) {
        return { kind: "machine", machineId: m.id, zone: "fret", fretIndex: fIdx, cursor: "pointer" };
      }

      // 3c. Lower engraved brass nameplate
      if (Math.abs(dx) <= 102 && dy >= m.radius + 1 && dy <= m.radius + 58) {
        return { kind: "machine", machineId: m.id, zone: "plate", cursor: "pointer" };
      }

      // 3d. Soundhole center capture zone
      const centerR = m.innerMaxRadius * 0.72;
      if (pointInCircle(dx, dy, 0, 0, centerR)) {
        return { kind: "machine", machineId: m.id, zone: "center", cursor: "pointer" };
      }

      // 3e. Outer brass vernier dial bezel ring
      if (pointInCircle(dx, dy, 0, 0, m.radius + 14)) {
        return { kind: "machine", machineId: m.id, zone: "ring", cursor: "ns-resize" };
      }
    }

    return { kind: "none", cursor: "default" };
  }

  // Non-overlapping physical separation helper for aperture rig placement sanity
  function checkRigSeparation(machines) {
    const overlaps = [];
    for (let i = 0; i < machines.length; i++) {
      for (let j = i + 1; j < machines.length; j++) {
        const a = machines[i];
        const b = machines[j];
        const minDist = a.radius + b.radius + 18;
        const d = circleDistance(a.x, a.y, b.x, b.y);
        if (d < minDist) {
          overlaps.push({ a: a.id, b: b.id, dist: d, minDist });
        }
      }
    }
    return overlaps;
  }

  // Crisp wireframe hitbox visualizer shown when F3 telemetry HUD is active
  function renderDebug(ctx, { buttons = [], lever = null, machines = [] } = {}) {
    ctx.save();
    ctx.lineWidth = 1.4;

    // HUD buttons
    ctx.strokeStyle = "#52d1ff";
    for (const btn of buttons) {
      ctx.beginPath();
      ctx.arc(btn.x, btn.y, btn.r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Master lever rect
    if (lever) {
      ctx.strokeStyle = "#ffe066";
      ctx.strokeRect(lever.x - lever.width * 0.5, lever.y - lever.height * 0.5, lever.width, lever.height);
    }

    // Machine hitboxes & silhouette containment bounds
    for (const m of machines) {
      // Outer dial ring
      ctx.strokeStyle = "rgba(255, 224, 102, 0.55)";
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.radius + 14, 0, Math.PI * 2);
      ctx.stroke();

      // Center capture click circle
      ctx.strokeStyle = "rgba(114, 227, 164, 0.75)";
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.innerMaxRadius * 0.72, 0, Math.PI * 2);
      ctx.stroke();

      // Focus collar circle
      const fPos = m._getFocusDialLocalPos();
      ctx.strokeStyle = "#ff9f66";
      ctx.beginPath();
      ctx.arc(m.x + fPos.x, m.y + fPos.y, 26, 0, Math.PI * 2);
      ctx.stroke();

      // Fret strip rect
      const fb = m._getFretStripBounds();
      ctx.strokeStyle = "#d99bff";
      ctx.strokeRect(m.x + fb.x, m.y + fb.y, fb.w, fb.h);

      // Nameplate rect
      ctx.strokeStyle = "rgba(82, 209, 255, 0.65)";
      ctx.strokeRect(m.x - 102, m.y + m.radius + 1, 204, 57);

      // Moving silhouette bounding circle & live iris opening radius
      if (m.silhouette && m.silhouette.active) {
        const cont = evaluateSilhouetteContainment(m.silhouette, m.getOpenRadius(), m.displayFocus);
        ctx.strokeStyle = cont.occluded ? "#ff5242" : "#72e3a4";
        ctx.beginPath();
        ctx.arc(m.x + m.silhouette.x, m.y + m.silhouette.y, cont.boundR, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = "rgba(255, 255, 255, 0.45)";
        ctx.beginPath();
        ctx.arc(m.x, m.y, cont.openRadius, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  LG.Collision = {
    pointInCircle,
    pointInRect,
    pointInCenteredRect,
    circleDistance,
    evaluateSilhouetteContainment,
    validateCaptureAttempt,
    resolvePointerTarget,
    checkRigSeparation,
    renderDebug
  };
})(window.LuthierGame);
