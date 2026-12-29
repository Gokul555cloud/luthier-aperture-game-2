/* ==========================================================================
   Workshop Scene — Core Single-Screen Gameplay Loop, Orders, Tuning & HUD
   ========================================================================== */
window.LuthierGame = window.LuthierGame || {};

(function (LG) {
  const { BaseScene, Config, ApertureMachine } = LG;

  class WorkshopScene extends BaseScene {
    constructor(context) {
      super("workshop", context);
      this.time = 0;
      this.machines = Config.MACHINES.map((spec) => new ApertureMachine(spec, context.textures));

      // Active pointer drag target
      this.dragState = null; // { machineId, mode: "ring"|"center"|"focus", startAperture, startY, startFocus }

      // Phase 08: Central Brass Acoustic Pressure Gauge mounted atop manifold bridge
      this.pressureGauge = new LG.PressureGauge(640, 176, 52);

      // Gameplay timing
      this.orderTimer = 0;
      this.orderDuration = Config.BASE_ORDER_TIME;
      this.nextOrderDelay = 0;
      this.pluckCooldown = 0;
      this.leverPressed = 0;
      this.leverHovered = false;
      this.stageBanner = { text: "", timer: 0 };
      this.achievementBanner = { title: "", reward: 0, timer: 0 };
      this.unlockedAchievements = new Set();
      this.streakSinceRestore = 0;

      // Overhead HUD buttons (id field used by Collision.resolvePointerTarget)
      this.hintsBtn = { id: "hints", x: 1126, y: 58, r: 20, hovered: false };
      this.muteBtn = { id: "mute", x: 1174, y: 58, r: 20, hovered: false };
      this.pauseBtn = { id: "pause", x: 1222, y: 58, r: 20, hovered: false };

      // Pause overlay buttons
      this.pauseMenuBtns = [
        { id: "resume", label: "RESUME BENCH", x: 640, y: 344, w: 250, h: 52, hovered: false },
        { id: "restart", label: "RESTART SHIFT", x: 640, y: 412, w: 250, h: 52, hovered: false },
        { id: "title", label: "TITLE SCREEN", x: 640, y: 480, w: 250, h: 52, hovered: false }
      ];
    }

    enter(params = {}) {
      const { store, particles, playerUI } = this.context;
      const startStage = params.startStage || 1;
      const keepScore = Boolean(params.keepScore);

      if (!keepScore) {
        store.resetRun();
      } else {
        store.setPhase(Config.PHASES.PLAYING);
      }
      particles.resetEffects();
      playerUI.reset();
      this.pressureGauge.reset();
      store.updatePressure(this.pressureGauge.pressure, this.pressureGauge.getZone());

      this.time = 0;
      this.dragState = null;
      this.pluckCooldown = 0;
      this.leverPressed = 0;
      this.nextOrderDelay = 0;
      this.pendingLevelComplete = false;
      this.achievementBanner = { title: "", reward: 0, timer: 0 };
      if (!keepScore) {
        this.unlockedAchievements.clear();
      }
      this.streakSinceRestore = 0;
      const s = store.get();
      this.stageBanner = { text: `Stage ${s.stage} · ${s.stageName}`, timer: 2.2 };

      // Phase 12: Guided Level 1 starter progression (0..3 steps on first commission)
      this.introStep = 0;
      this.introActive = startStage === 1 && s.ordersCompleted === 0;

      // Phase 15: Multi-node station repositioning in Level 2+
      this.repositionTimer = 0;
      this.stationPos = this.machines[store.get().selectedMachineId].x;

      // Dynamic string tension obstacles blocking bench routes in Level 2+
      this.tensionObstacles = [];
      this.tensionSpawnTimer = 4.5;

      this.machines.forEach((m, i) => {
        m.reset(Config.MACHINES[i].initialAperture);
        m.selected = i === store.get().selectedMachineId;
      });

      this._spawnNextOrder();
    }

    exit() {
      this.dragState = null;
      this.machines.forEach((m) => {
        m.hovered = false;
        m.hoverZone = null;
        m.hoveredFret = -1;
        m.dragging = false;
        m.draggingFocus = false;
        m.activeKeyDir = 0;
        m.activeFocusKeyDir = 0;
      });
      this.context.scaler.canvas.style.cursor = "default";
    }

    _spawnNextOrder() {
      const state = this.context.store.get();
      const stage = state.stage;
      const orderNum = state.ordersCompleted + 1;

      // Phase 12 & 13: Progressive Level 1 onboarding (1 -> 2 -> 3 machines) with generous light timing
      const isStarter = orderNum === 1;
      this.introActive = isStarter;
      if (isStarter) {
        this.introStep = 0;
      }

      const requireCount = isStarter
        ? 1
        : (stage === 1 ? (orderNum === 2 ? 2 : 3) : (stage >= 2 || orderNum % 2 === 0 ? 3 : 2));
      const ids = [0, 1, 2];
      for (let i = ids.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [ids[i], ids[j]] = [ids[j], ids[i]];
      }
      const requiredIds = isStarter ? [1] : ids.slice(0, requireCount).sort((a, b) => a - b);

      const tolerance = Math.max(
        Config.MIN_TOLERANCE,
        Config.BASE_TOLERANCE - (stage - 1) * 0.009
      );
      const baseDur = Math.max(
        Config.MIN_ORDER_TIME,
        Config.BASE_ORDER_TIME - (stage - 1) * 1.45
      );
      const stage1TimeMult = isStarter ? 1.45 : (orderNum === 2 ? 1.28 : 1.20);
      const duration = stage === 1 ? baseDur * stage1TimeMult : baseDur;
      const driftRate = stage >= Config.DRIFT_START_STAGE
        ? Math.min(0.085, (stage - 1) * 0.019)
        : (orderNum === 2 ? 0.008 : (orderNum === 3 ? 0.012 : 0));

      const targets = {};
      requiredIds.forEach((id) => {
        // Place target comfortably away from current aperture so player actively tunes it
        const cur = this.machines[id].aperture;
        let t = 0.16 + Math.random() * 0.68;
        let guard = 0;
        while (Math.abs(t - cur) < tolerance * 1.8 && guard < 8) {
          t = 0.16 + Math.random() * 0.68;
          guard += 1;
        }
        targets[id] = Number(t.toFixed(3));
      });

      this.machines.forEach((m) => {
        if (Object.prototype.hasOwnProperty.call(targets, m.id)) {
          m.setOrderTarget(targets[m.id], tolerance, driftRate, stage, state.ordersCompleted);
        } else {
          m.clearTarget();
        }
        this.context.store.syncMachine(m.id, {
          aperture: m.aperture,
          focus: m.focus,
          clarity: m.getClarity(),
          spatialAlign: m.silhouette.spatialAlign,
          captureReady: m.isCaptureReady(),
          target: m.target,
          tolerance: m.tolerance,
          aligned: m.aligned,
          locked: m.completed
        });
      });

      const chordNames = requireCount === 3
        ? ["Grand Triad", "Cathedral Chord", "Spruce Crown", "Golden Resonance"]
        : ["Warm Fifth", "Luthier Dyad", "Octave Pair", "Cedar Harmony"];
      const orderTitle = chordNames[Math.floor(Math.random() * chordNames.length)];

      this.orderDuration = duration;
      this.orderTimer = duration;
      this.context.lighting.triggerSurge(0.75);
      this.context.store.setActiveOrder(
        { title: orderTitle, requiredIds, targets, tolerance },
        duration
      );
      this.context.store.updateOrderTimer(duration, 1.0);
    }

    _applyFret(machineId, fretIndex) {
      const { store, audio, particles, playerUI } = this.context;
      const m = this.machines[machineId];
      if (!m) return;
      const fretSpec = m.setFret(fretIndex, true);
      this._selectMachine(machineId, false);
      const freq = m.spec.stringFreqs[fretSpec.index];
      audio.playFretSlide(freq, fretSpec.index);
      particles.spawnWaveRing(m.x, m.y, m.innerMaxRadius - 18, m.radius + 8, "rgba(255, 224, 146, 0.58)", 2.2, 0.42);
      particles.spawnFloatingText(m.x, m.y + m.radius - 46, `FRET ${fretSpec.roman} · ${fretSpec.name}`, "#ffe8a3", 15);
      store.syncMachine(m.id, {
        aperture: m.aperture,
        fret: m.fret,
        clarity: m.getClarity()
      });
      playerUI.notify(
        `${m.spec.roman} · ${m.spec.name} shifted to Fret ${fretSpec.roman} (${fretSpec.name}) — ${Math.round(fretSpec.aperturePreset * 100)}%`,
        "select",
        2.0
      );
    }

    _isRouteBlocked(fromId, toId) {
      if (fromId === toId) return false;
      const minId = Math.min(fromId, toId);
      const maxId = Math.max(fromId, toId);
      for (const ob of this.tensionObstacles) {
        if (ob.phase === "active") {
          // Divider 0 (x=455) sits between 0 and 1; Divider 1 (x=825) sits between 1 and 2
          if (ob.dividerIdx === 0 && minId === 0 && maxId >= 1) return true;
          if (ob.dividerIdx === 1 && minId <= 1 && maxId === 2) return true;
        }
      }
      return false;
    }

    _selectMachine(id, announce = true) {
      const { store, audio, playerUI, engine, particles } = this.context;
      const prev = store.get().selectedMachineId;
      if (store.get().stage >= 2 && this._isRouteBlocked(prev, id)) {
        audio.playMissThud();
        engine.addShake(3.2);
        const divX = (prev === 0 || id === 0) ? 455 : 825;
        particles.spawnFloatingText(divX, 420, "ROUTE BLOCKED!", "#ff745c", 18);
        playerUI.notify("High-tension string blocking that bench route! Wait for it to slacken", "warn", 1.8);
        return;
      }
      store.selectMachine(id);
      this.machines.forEach((m) => {
        m.selected = m.id === id;
      });
      const chosen = this.machines[id];
      if (chosen) {
        chosen.pulseSelect();
        if (prev !== id && store.get().stage >= 2) {
          this.repositionTimer = 0.16;
          audio.playLeverClick();
        }
        if (announce && prev !== id) {
          audio.playIrisTick(0.88);
          const status = chosen.target === null
            ? "REST"
            : (chosen.completed ? "CAPTURED" : (chosen.isCaptureReady() ? "CAPTURE!" : `${Math.round(chosen.aperture * 100)}%`));
          playerUI.notify(
            store.get().stage >= 2
              ? `Moved to Bench ${chosen.spec.roman} · ${chosen.spec.name} (${status})`
              : `Selected ${chosen.spec.roman} · ${chosen.spec.name} (${status})`,
            "select",
            1.8
          );
        }
      }
    }

    _triggerPluck(specificMachineId = null) {
      const { store, audio, particles, engine, playerUI } = this.context;
      if (store.get().phase !== Config.PHASES.PLAYING) return;
      if (this.pluckCooldown > 0 || this.nextOrderDelay > 0) return;

      this.pluckCooldown = Config.PLUCK_COOLDOWN;
      this.leverPressed = 1.0;
      audio.playLeverClick();
      playerUI.pulseKey("Space", 0.24);

      const targetsToCheck = specificMachineId !== null
        ? [this.machines[specificMachineId]]
        : this.machines.filter((m) => m.target !== null && !m.completed);

      // Phase 10: Validate every capture strictly through Collision.validateCaptureAttempt!
      const validations = targetsToCheck.map((m) => ({
        machine: m,
        result: LG.Collision.validateCaptureAttempt(m)
      }));
      const alignedNow = validations.filter((v) => v.result.valid).map((v) => v.machine);
      const order = store.get().activeOrder;
      if (!order) return;

      // Helpful non-punishing feedback when occluded by iris blades or sharp-but-misaligned
      if (alignedNow.length === 0) {
        const occludedHit = validations.find((v) => v.result.code === "OCCLUDED");
        if (occludedHit) {
          this._applyPressureSpike(Config.PRESSURE_PREMATURE_SPIKE, false);
          playerUI.notify(occludedHit.result.reason, "dial", 2.0);
          return;
        }
        const waitingAlign = validations.find((v) => v.result.code === "MISALIGNED");
        if (waitingAlign) {
          this._applyPressureSpike(Config.PRESSURE_PREMATURE_SPIKE, false);
          playerUI.notify(waitingAlign.result.reason, "dial", 1.8);
          return;
        }
      }

      // Tapping an already-ringing or resting machine plays a gentle musical note without penalty
      if (specificMachineId !== null) {
        const targetM = this.machines[specificMachineId];
        if (targetM.completed || targetM.target === null) {
          targetM.pluck(0.7, false, false);
          audio.playPluck(targetM.spec.stringFreqs[2], targetM.aperture, true);
          particles.spawnWaveRing(targetM.x, targetM.y, 44, targetM.radius + 18, "rgba(246, 219, 150, 0.55)", 2, 0.45);
          playerUI.notify(`Previewed ${targetM.spec.roman} · ${targetM.spec.name} (${targetM.spec.noteName})`, "select", 1.6);
          return;
        }
      }

      if (alignedNow.length > 0) {
        // Check if this strike completes multiple simultaneously for Chord bonus!
        let strikePoints = 0;
        let isPerfectAny = false;
        const struckFreqs = [];

        alignedNow.forEach((m) => {
          const acc = m.getAccuracy();
          const isPerfect = acc >= 0.72;
          if (isPerfect) isPerfectAny = true;

          m.completed = true;
          m.aligned = false;
          m.wasAligned = false;
          m.pluck(1.15, true, false);

          const base = Math.round((isPerfect ? 140 : 95) * m.getFocusBonus());
          strikePoints += base;
          struckFreqs.push(m.spec.stringFreqs[1]);

          particles.spawnRosinBurst(m.x, m.y, "#ffe59c", isPerfect ? 24 : 15, isPerfect ? 210 : 155);
          particles.spawnWaveRing(m.x, m.y, 46, m.radius + 78, "#72e3a4", isPerfect ? 5 : 3.5, 0.72);
          particles.spawnFloatingText(
            m.x,
            m.y - 64,
            isPerfect ? "PERFECT CAPTURE!" : "CAPTURED!",
            isPerfect ? "#fff0b0" : "#8ef0b8",
            isPerfect ? 24 : 21
          );
          store.syncMachine(m.id, { aligned: false, captureReady: false, locked: true });
        });

        // Sympathetic golden arcs between simultaneously struck machines
        if (alignedNow.length >= 2) {
          for (let i = 0; i < alignedNow.length - 1; i++) {
            particles.spawnResonanceArc(
              alignedNow[i].x,
              alignedNow[i].y,
              alignedNow[i + 1].x,
              alignedNow[i + 1].y,
              alignedNow.length === 3 ? "#fff0a8" : "#8ef0b8",
              0.82
            );
          }
          const chordBonus = alignedNow.length === 3 ? 280 : 110;
          strikePoints += chordBonus;
          particles.spawnFloatingText(
            640,
            232,
            alignedNow.length === 3 ? "GRAND CHORD!" : "HARMONIC DUET!",
            "#ffea9a",
            32
          );
          audio.playChordBloom(struckFreqs, alignedNow.length);
          engine.triggerHitStop(alignedNow.length === 3 ? 0.055 : 0.03);
          engine.addShake(alignedNow.length === 3 ? 6.5 : 3.5);
        } else {
          audio.playPluck(struckFreqs[0], alignedNow[0].aperture, true);
          engine.addShake(1.8);
        }

        // Check if whole commission is now fulfilled
        const remaining = this.machines.filter((m) => m.target !== null && !m.completed);
        const orderDone = remaining.length === 0;
        const mult = store.getMultiplier();
        const lightFrac = this.orderDuration > 0 ? Math.max(0, Math.min(1, this.orderTimer / this.orderDuration)) : 0;

        // Phase 07: Reward capturing before available light fades!
        const lightBonus = Math.round(lightFrac * (orderDone ? 240 : 95) * alignedNow.length);
        const totalAward = (strikePoints + lightBonus) * mult;

        // Partial capture briefly restores workshop light & vents pressure!
        const ventAmount = Config.PRESSURE_CAPTURE_VENT * alignedNow.length + (orderDone ? 0.14 : 0);
        this.pressureGauge.releasePressure(ventAmount);
        store.updatePressure(this.pressureGauge.pressure, this.pressureGauge.getZone());

        this.context.lighting.triggerSurge(orderDone ? 0.95 : 0.65);
        if (!orderDone) {
          this.orderTimer = Math.min(
            this.orderDuration,
            this.orderTimer + this.orderDuration * Config.LIGHT_CAPTURE_BOOST
          );
          particles.spawnFloatingText(640, 212, `+LIGHT`, "#ffe799", 20);
        }

        const prevStage = store.get().stage;
        store.recordScore(totalAward, {
          comboDelta: alignedNow.length,
          isChord: alignedNow.length >= 2,
          isPerfect: isPerfectAny,
          orderDone,
          capturedCount: alignedNow.length
        });

        if (orderDone) {
          this.streakSinceRestore += 1;
          if (this.streakSinceRestore >= 5 && store.get().pinsRemaining < store.get().maxPins) {
            this.streakSinceRestore = 0;
            store.restorePin();
            particles.spawnFloatingText(640, 178, "+1 TUNING PIN", "#8ef0b8", 24);
          }

          if (store.get().stage > prevStage) {
            const st = store.get();
            if (prevStage === 1) {
              this.pendingLevelComplete = true;
              this.nextOrderDelay = 0.78;
            } else {
              this.stageBanner = { text: `Stage ${st.stage} · ${st.stageName}`, timer: 2.5 };
            }
          }
          const lightTag = lightFrac >= 0.62 ? "GOLDEN LIGHT " : (lightFrac >= 0.30 ? "DUSK " : "LAST LIGHT ");
          particles.spawnFloatingText(640, 274, `${lightTag}+${totalAward.toLocaleString()}`, "#fff4d2", 24);
          playerUI.notify(`Captured in ${lightTag.trim()}! +${totalAward.toLocaleString()} pts`, "good", 2.2);
          if (!this.pendingLevelComplete) {
            this.nextOrderDelay = 0.72;
          }
        } else {
          playerUI.notify(
            alignedNow.length >= 2
              ? `Chord capture! +Light restored · ${remaining.length} left`
              : `Captured ${alignedNow[0].spec.roman} · +Light restored · ${remaining.length} left`,
            "good",
            1.9
          );
        }

        // Achievement checks: Perfect Focus, Consecutive Captures & Pressure Management
        if (isPerfectAny && alignedNow.some((m) => m.focus >= 0.75)) {
          this._unlockAchievement("razor_focus", "RAZOR FOCUS", 350);
        }
        if (store.get().combo >= 5) {
          this._unlockAchievement("virtuoso_streak", "VIRTUOSO STREAK (5×)", 500);
        }
        if (orderDone && store.get().stage >= 2 && this.pressureGauge.getZone() === "SAFE") {
          this._unlockAchievement("pressure_master", "PRESSURE MASTER", 600);
        }
      } else {
        // Off-tune pluck feedback + significant pressure spike!
        const missTargets = targetsToCheck.length > 0 ? targetsToCheck : [this.machines[store.get().selectedMachineId]];
        missTargets.forEach((m) => {
          m.pluck(0.75, false, true);
          audio.playPluck(m.spec.stringFreqs[0] * 0.94, m.aperture, false);
        });
        audio.playMissThud();
        store.breakCombo();
        engine.addShake(4.8);
        const fx = specificMachineId !== null ? this.machines[specificMachineId].x : 640;
        const fy = specificMachineId !== null ? this.machines[specificMachineId].y - 68 : 265;
        particles.spawnFloatingText(fx, fy, "OFF TUNE +PRESSURE", "#ff8773", 20);
        const pRes = this._applyPressureSpike(Config.PRESSURE_MISS_SPIKE, true);
        if (!pRes.overpressure) {
          playerUI.notify(
            pRes.zone === "CRITICAL"
              ? "CRITICAL PRESSURE! Focus & capture accurately to vent steam!"
              : "Incorrect capture — pressure spiked! Match silhouette before snapping",
            "warn",
            2.4
          );
        }
      }
    }

    _applyPressureSpike(amount, loud = true) {
      const { store, audio, particles, engine, playerUI } = this.context;
      // Low pressure growth during Level 1 so players can focus on light & alignment
      const scaledAmount = store.get().stage === 1 ? amount * 0.55 : amount;
      const res = this.pressureGauge.addPressure(scaledAmount);
      store.updatePressure(this.pressureGauge.pressure, res.zone);

      const isWarn = res.zone === "CRITICAL" || res.enteredCritical;
      audio.playPressureHiss(amount >= 0.18 ? 0.95 : 0.45, isWarn);

      if (res.enteredCritical && !res.overpressure) {
        engine.addShake(5.5);
        particles.spawnFloatingText(640, 232, "REDLINE WARNING!", "#ff6652", 26);
        if (loud) {
          playerUI.notify("PRESSURE CRITICAL! Capture sharply to vent!", "warn", 2.4);
        }
      }

      if (res.overpressure) {
        engine.addShake(11);
        audio.playMissThud();
        particles.spawnFloatingText(640, 240, "OVERPRESSURE BLOWOUT!", "#ff5442", 30);
        particles.spawnRosinBurst(640, 176, "#ffb899", 26, 220);
        playerUI.notify("OVERPRESSURE! Valve blew — tuning pin lost!", "warn", 2.6);
        const gameOver = store.losePin("overpressure");
        this.pressureGauge.setPostBlowout();
        store.updatePressure(this.pressureGauge.pressure, this.pressureGauge.getZone());
        if (gameOver) {
          this.context.sceneManager.switchTo("summary");
        }
      }
      return res;
    }

    _unlockAchievement(id, title, bonus) {
      if (this.unlockedAchievements.has(id)) return;
      this.unlockedAchievements.add(id);
      const { store, audio, particles } = this.context;
      store.recordScore(bonus, { comboDelta: 0 });
      this.achievementBanner = { title, reward: bonus, timer: 2.8 };
      audio.playChordBloom([440, 554.37, 659.25], 3);
      particles.spawnRosinBurst(640, 128, "#ffe78a", 24, 210);
    }

    _handleOrderExpired() {
      const { store, audio, particles, engine } = this.context;
      this.streakSinceRestore = 0;
      audio.playMissThud();
      engine.addShake(9);
      particles.spawnFloatingText(640, 250, "LIGHT FADED!", "#ff745c", 30);
      this.context.playerUI.notify("The light faded before capture — stay quick!", "warn", 2.4);

      this.machines.forEach((m) => {
        if (m.target !== null && !m.completed) {
          m.pluck(0.9, false, true);
        }
      });

      const gameOver = store.losePin("pins_depleted");
      if (gameOver) {
        this.context.sceneManager.switchTo("summary");
      } else {
        this._applyPressureSpike(Config.PRESSURE_EXPIRE_SPIKE, false);
        this.nextOrderDelay = 0.95;
      }
    }

    update(dt) {
      const { store, input, audio, particles, playerUI } = this.context;
      const phase = store.get().phase;

      this.time += dt;
      particles.update(dt);
      playerUI.update(dt);

      if (phase === Config.PHASES.PAUSED) {
        return;
      }

      this.pressureGauge.update(dt, this.nextOrderDelay <= 0);
      store.updatePressure(this.pressureGauge.pressure, this.pressureGauge.getZone());

      if (this.pluckCooldown > 0) this.pluckCooldown = Math.max(0, this.pluckCooldown - dt);
      if (this.repositionTimer > 0) this.repositionTimer = Math.max(0, this.repositionTimer - dt);
      if (this.leverPressed > 0) this.leverPressed = Math.max(0, this.leverPressed - dt * 5.2);
      if (this.stageBanner.timer > 0) this.stageBanner.timer = Math.max(0, this.stageBanner.timer - dt);
      if (this.achievementBanner.timer > 0) this.achievementBanner.timer = Math.max(0, this.achievementBanner.timer - dt);

      // Smoothly glide Luthier station marker to active bench node
      const activeM = this.machines[store.get().selectedMachineId];
      if (activeM) {
        this.stationPos += (activeM.x - this.stationPos) * (1 - Math.exp(-18 * dt));
      }

      // Reset live keyboard indicator states before polling
      for (const m of this.machines) {
        m.activeKeyDir = 0;
        m.activeFocusKeyDir = 0;
      }

      const fineMod = input.isKeyDown("ShiftLeft") || input.isKeyDown("ShiftRight");
      const speed = Config.KEY_DIAL_SPEED * (fineMod ? Config.FINE_DIAL_MULT : 1);
      const focusSpeed = Config.KEY_FOCUS_SPEED * (fineMod ? Config.FINE_DIAL_MULT : 1);

      // Keyboard continuous aperture dialing: Q/A (M1), W/S (M2), E/D (M3)
      const dialBindings = [
        { id: 0, open: "KeyQ", close: "KeyA" },
        { id: 1, open: "KeyW", close: "KeyS" },
        { id: 2, open: "KeyE", close: "KeyD" }
      ];
      for (const bind of dialBindings) {
        const up = input.isKeyDown(bind.open);
        const down = input.isKeyDown(bind.close);
        if (up !== down) {
          const dir = up ? 1 : -1;
          const m = this.machines[bind.id];
          m.adjustAperture(dir * speed * dt);
          m.activeKeyDir = dir;
          m.pulseDial(dir);
          this._selectMachine(bind.id, false);
          audio.playIrisTick(m.aperture);
        }
      }

      // Arrow key adjusts currently selected machine aperture
      const arrowUp = input.isKeyDown("ArrowUp") || input.isKeyDown("ArrowRight");
      const arrowDown = input.isKeyDown("ArrowDown") || input.isKeyDown("ArrowLeft");
      if (arrowUp !== arrowDown) {
        const dir = arrowUp ? 1 : -1;
        const m = this.machines[store.get().selectedMachineId];
        if (m) {
          m.adjustAperture(dir * speed * dt);
          m.activeKeyDir = dir;
          m.pulseDial(dir);
          audio.playIrisTick(m.aperture);
        }
      }

      // Z / X keys adjust optical-acoustic Focus collar on currently selected machine
      const focusUp = input.isKeyDown("KeyX");
      const focusDown = input.isKeyDown("KeyZ");
      if (focusUp !== focusDown) {
        const dir = focusUp ? 1 : -1;
        const m = this.machines[store.get().selectedMachineId];
        if (m) {
          m.adjustFocus(dir * focusSpeed * dt);
          m.activeFocusKeyDir = dir;
          m.pulseFocus();
          audio.playIrisTick(0.25 + m.focus * 0.65);
        }
      }

      // Update each aperture machine & check sweet-spot / capture-ready lock chimes
      for (const m of this.machines) {
        const res = m.update(dt, this.time, this.nextOrderDelay <= 0);
        if (res.justCaptureReady) {
          audio.playSweetSpotLock(m.spec.stringFreqs[2]);
          particles.spawnWaveRing(m.x, m.y, m.innerMaxRadius - 14, m.radius + 14, "rgba(114, 227, 164, 0.80)", 2.8, 0.38);
          playerUI.notify(`${m.spec.roman} · ${m.spec.name} CAPTURE READY — press [SPACE] or click center!`, "good", 1.5);
        } else if (res.justAligned) {
          audio.playIrisTick(0.92);
        }
        store.syncMachine(m.id, {
          aperture: m.aperture,
          focus: m.focus,
          fret: m.fret,
          clarity: m.getClarity(),
          spatialAlign: m.silhouette.spatialAlign,
          captureReady: m.isCaptureReady(),
          target: m.target,
          tolerance: m.tolerance,
          aligned: m.aligned,
          locked: m.completed
        });
      }

      // Phase 12: Advance guided Level 1 steps naturally from player actions
      if (this.introActive) {
        const primary = this.machines[1];
        if (this.introStep === 0 && (primary.dragging || primary.activeKeyDir !== 0 || primary.dialPulse > 0.2 || primary.fretPulse > 0.2)) {
          this.introStep = 1;
        }
        if (this.introStep <= 1 && (primary.aligned || primary.getClarity() >= Config.CAPTURE_MIN_CLARITY)) {
          this.introStep = 2;
        }
        if (this.introStep <= 2 && primary.isCaptureReady()) {
          this.introStep = 3;
        }
      }

      // Dynamic string tension obstacles in Level 2+
      if (store.get().stage >= 2 && this.nextOrderDelay <= 0) {
        this.tensionSpawnTimer -= dt;
        if (this.tensionSpawnTimer <= 0 && this.tensionObstacles.length < 1) {
          this.tensionSpawnTimer = Math.max(3.8, 6.8 - store.get().stage * 0.5);
          const divIdx = Math.random() < 0.5 ? 0 : 1;
          this.tensionObstacles.push({
            dividerIdx: divIdx,
            x: divIdx === 0 ? 455 : 825,
            phase: "warning", // "warning" -> "active"
            timer: 1.6
          });
          audio.playIrisTick(0.95);
          playerUI.notify("Tension wire warning! Reposition before route locks!", "warn", 1.6);
        }
      }
      for (let i = this.tensionObstacles.length - 1; i >= 0; i--) {
        const ob = this.tensionObstacles[i];
        ob.timer -= dt;
        if (ob.timer <= 0) {
          if (ob.phase === "warning") {
            ob.phase = "active";
            ob.timer = 3.0;
            audio.playPluck(164.81, 0.9, false);
          } else {
            this.tensionObstacles.splice(i, 1);
          }
        }
      }

      // Commission timer countdown or brief inter-commission breath
      if (this.nextOrderDelay > 0) {
        this.nextOrderDelay -= dt;
        store.updateOrderTimer(this.orderTimer, 1.0);
        if (this.nextOrderDelay <= 0) {
          this.nextOrderDelay = 0;
          if (this.pendingLevelComplete) {
            this.pendingLevelComplete = false;
            this.context.sceneManager.switchTo("summary", {
              mode: "level_complete",
              completedStage: 1,
              nextStage: 2
            });
            return;
          }
          this._spawnNextOrder();
        }
      } else if (phase === Config.PHASES.PLAYING) {
        this.orderTimer -= dt;
        const lv = this.orderDuration > 0 ? Math.max(0, Math.min(1, this.orderTimer / this.orderDuration)) : 0;
        store.updateOrderTimer(this.orderTimer, lv);

        // Delayed capture pressure creep as light fades below 55%
        if (lv < 0.55) {
          const creepRate = (0.55 - lv) * (store.get().stage === 1 ? 0.025 : 0.055);
          const creepRes = this.pressureGauge.addPressure(creepRate * dt);
          store.updatePressure(this.pressureGauge.pressure, creepRes.zone);
          if (creepRes.overpressure) {
            this._applyPressureSpike(0.01, true);
          }
        }

        if (this.orderTimer <= 0) {
          this.orderTimer = 0;
          this._handleOrderExpired();
        }
      }
    }

    render(ctx) {
      const { store, background, lighting, particles, input } = this.context;
      const state = store.get();
      const px = ((input.pointer.x / Config.WORLD_WIDTH) - 0.5) * 2;
      const py = ((input.pointer.y / Config.WORLD_HEIGHT) - 0.5) * 2;

      const lightLv = this.nextOrderDelay > 0
        ? 1.0
        : (this.orderDuration > 0 ? Math.max(0, Math.min(1, this.orderTimer / this.orderDuration)) : 0);

      // 1. Multi-layer acoustic workshop background, instruments & aperture rigs
      background.render(ctx, this.time, px, py, this.machines);

      // 2. Atmospheric window sunbeams, per-rig pendant lamp cones & haze wisps
      lighting.renderBehind(ctx, this.time, this.machines, px, lightLv);

      // 3. Sympathetic resonance arcs behind machines
      particles.renderBehind(ctx);

      // 3b. Central Brass Pressure Gauge (mounted atop acoustic manifold bridge)
      this.pressureGauge.render(ctx, this.time);

      // 3c. Level 2+ Multi-Bench Dividers & Active Station Marker
      if (state.stage >= 2) {
        this._drawExpandedBenches(ctx, state);
        this._drawTensionObstacles(ctx);
      }

      // 4. The 3 Soundboard-Fret Aperture Machines (REST dimmed + subtle cavity dusk fade)
      for (const m of this.machines) {
        m.render(ctx, this.time, { showRestDim: true, lightLevel: lightLv });
      }

      // 5. Physical brass lamp shades, dusk visibility fade veil & surge flash
      lighting.renderFront(ctx, this.time, lightLv);

      // 6. Overhead brass commission rail & diegetic HUD
      this._drawTopHud(ctx, state);

      // 7. Lower bench master brass PLUCK / RESONATE lever
      this._drawPluckLever(ctx, state);

      // 8. Particles, soundwaves & floating callouts
      particles.renderFront(ctx);

      // 8b. Player Interface — Active hover hints, action feedback, guided intro & control strip
      if (state.phase === Config.PHASES.PLAYING) {
        this.context.playerUI.render(ctx, this.time, this.machines, state, this.leverHovered, {
          introActive: this.introActive,
          introStep: this.introStep
        });
      }

      // 7. Brief stage-up workshop ribbon
      if (this.stageBanner.timer > 0) {
        const a = Math.min(1, this.stageBanner.timer < 0.5 ? this.stageBanner.timer / 0.5 : 1);
        ctx.save();
        ctx.globalAlpha = a;
        ctx.fillStyle = "rgba(38, 22, 12, 0.88)";
        ctx.strokeStyle = "#f0cb78";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(450, 266, 380, 42, 21);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#fff1c7";
        ctx.font = '700 18px "Palatino Linotype", Georgia, serif';
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(this.stageBanner.text, 640, 288);
        ctx.restore();
      }

      // 7b. Achievement notification banner
      if (this.achievementBanner.timer > 0) {
        const a = Math.min(1, this.achievementBanner.timer < 0.5 ? this.achievementBanner.timer / 0.5 : 1);
        ctx.save();
        ctx.globalAlpha = a;
        ctx.fillStyle = "rgba(32, 22, 10, 0.92)";
        ctx.strokeStyle = "#8ef0b8";
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.roundRect(960, 114, 296, 46, 12);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#8ef0b8";
        ctx.font = '700 10px Consolas, "Courier New", monospace';
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillText(`★ ACHIEVEMENT UNLOCKED`, 976, 128);
        ctx.fillStyle = "#fff4d2";
        ctx.font = '700 13px "Palatino Linotype", Georgia, serif';
        ctx.fillText(`${this.achievementBanner.title}  +${this.achievementBanner.reward}`, 976, 146);
        ctx.restore();
      }

      // 8. Pause Overlay
      if (state.phase === Config.PHASES.PAUSED) {
        this._drawPauseOverlay(ctx);
      }

      // 9. F3 Collision & Containment Hitbox Debug Overlay
      if (state.showDebugHud) {
        LG.Collision.renderDebug(ctx, {
          buttons: [this.hintsBtn, this.muteBtn, this.pauseBtn],
          lever: Config.PLUCK_LEVER,
          machines: this.machines
        });
      }
    }

    _drawExpandedBenches(ctx, state) {
      ctx.save();
      // Distinct acoustic bench joinery dividers separating West, Center & East benches
      [455, 825].forEach((bx) => {
        ctx.fillStyle = "rgba(14, 7, 3, 0.72)";
        ctx.fillRect(bx - 5, 328, 10, 260);
        ctx.strokeStyle = "rgba(218, 174, 88, 0.32)";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(bx - 5, 328, 10, 260);
      });

      // Active Luthier Station brass rail indicator gliding between benches
      const sx = this.stationPos;
      ctx.fillStyle = "rgba(246, 219, 150, 0.16)";
      ctx.strokeStyle = "#f6db96";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(sx - 56, 566, 112, 20, 10);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#fff1cf";
      ctx.font = '700 9.5px Consolas, "Courier New", monospace';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(`STATION ${state.selectedMachineId + 1}`, sx, 576.5);
      ctx.restore();
    }

    _drawTensionObstacles(ctx) {
      for (const ob of this.tensionObstacles) {
        const isWarn = ob.phase === "warning";
        const pulse = 0.6 + Math.sin(this.time * (isWarn ? 16 : 28)) * 0.4;
        ctx.save();
        ctx.strokeStyle = isWarn
          ? `rgba(255, 190, 79, ${(0.55 + pulse * 0.35).toFixed(3)})`
          : `rgba(255, 86, 68, ${(0.78 + pulse * 0.22).toFixed(3)})`;
        ctx.lineWidth = isWarn ? 2.5 : 4.2;
        if (isWarn) ctx.setLineDash([8, 6]);
        ctx.shadowColor = isWarn ? "#ffbe4f" : "#ff4c38";
        ctx.shadowBlur = isWarn ? 8 : 16;

        // Vibrating high-tension string spanning across the bench route
        ctx.beginPath();
        const amp = isWarn ? 2.5 : 5.5;
        ctx.moveTo(ob.x, 328);
        ctx.quadraticCurveTo(ob.x + Math.sin(this.time * 42) * amp, 458, ob.x, 588);
        ctx.stroke();

        // Warning / Blocked badge
        ctx.setLineDash([]);
        ctx.shadowBlur = 0;
        ctx.fillStyle = "rgba(24, 12, 8, 0.9)";
        ctx.strokeStyle = isWarn ? "#ffbe4f" : "#ff6b57";
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.roundRect(ob.x - 42, 344, 84, 20, 8);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = isWarn ? "#ffe08a" : "#ff9b8f";
        ctx.font = '700 9.5px Consolas, "Courier New", monospace';
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(isWarn ? "TENSION!" : "BLOCKED", ob.x, 354.5);
        ctx.restore();
      }
    }

    _drawTopHud(ctx, state) {
      // Left: Level, Score, Captured Silhouettes & Streak Multiplier
      ctx.save();
      ctx.fillStyle = "rgba(26, 15, 8, 0.72)";
      ctx.strokeStyle = "rgba(218, 174, 88, 0.52)";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(22, 16, 298, 86, 10);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#dfbc78";
      ctx.font = '700 11px Consolas, "Courier New", monospace';
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillText(`LVL ${state.stage} · ${state.stageName.toUpperCase()}`, 36, 26);

      ctx.fillStyle = "#fff0cc";
      ctx.font = '700 30px "Palatino Linotype", Georgia, serif';
      ctx.fillText(state.score.toLocaleString(), 36, 42);

      // Captured Silhouettes badge
      ctx.fillStyle = "#8ef0b8";
      ctx.font = '700 11px Consolas, "Courier New", monospace';
      ctx.fillText(`CAPTURED: ${state.silhouettesCaptured}`, 36, 80);

      const mult = this.context.store.getMultiplier();
      ctx.fillStyle = state.combo >= 2 ? "#8ef0b8" : "#d9b77c";
      ctx.font = '700 14px Consolas, "Courier New", monospace';
      ctx.textAlign = "right";
      ctx.fillText(`×${mult}`, 306, 48);
      ctx.font = '600 11px Consolas, "Courier New", monospace';
      ctx.fillText(`${state.combo} STREAK`, 306, 70);
      ctx.restore();

      // Center: Active Commission Scroll & Timer Bar
      const order = state.activeOrder;
      ctx.save();
      ctx.fillStyle = "rgba(232, 212, 174, 0.94)";
      ctx.strokeStyle = "#8c6124";
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.roundRect(354, 16, 572, 86, 10);
      ctx.fill();
      ctx.stroke();

      // Inner decorative parchment frame
      ctx.strokeStyle = "rgba(92, 58, 24, 0.35)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(362, 22, 556, 74, 7);
      ctx.stroke();

      if (order) {
        ctx.fillStyle = "#4b2c14";
        ctx.font = '700 13px Consolas, "Courier New", monospace';
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillText(`COMMISSION #${state.ordersCompleted + 1}`, 378, 39);

        ctx.fillStyle = "#2b1709";
        ctx.font = '700 22px "Palatino Linotype", Georgia, serif';
        ctx.fillText(order.title, 378, 66);

        // Mini target aperture indicators on right side of commission scroll
        order.requiredIds.forEach((id, idx) => {
          const m = this.machines[id];
          const cx = 736 + idx * 66;
          const cy = 48;
          const done = m.completed;
          const ok = m.aligned;

          ctx.fillStyle = done ? "#267048" : (ok ? "#318c5a" : "#3b2313");
          ctx.strokeStyle = done || ok ? "#72e3a4" : "#b88234";
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(cx, cy, 20, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          // Target iris dot size preview
          const dotR = done ? 10 : 5 + (order.targets[id] || 0.5) * 12;
          ctx.fillStyle = done || ok ? "#b7ffd4" : "#ffd684";
          ctx.beginPath();
          ctx.arc(cx, cy, done ? 5 : dotR * 0.65, 0, Math.PI * 2);
          ctx.fill();

          // Live sharpness clarity ring wrapping each commission scroll indicator
          const mClarity = m.getClarity();
          ctx.strokeStyle = done || ok ? "#72e3a4" : "rgba(255, 212, 122, 0.9)";
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(cx, cy, 23, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * (done ? 1 : mClarity));
          ctx.stroke();

          ctx.fillStyle = "#4a2c15";
          ctx.font = '700 10px Consolas, "Courier New", monospace';
          ctx.textAlign = "center";
          ctx.fillText(m.spec.roman, cx, cy + 30);
        });

        // Sunburst / Available Light Gauge along bottom edge of commission scroll
        const frac = this.orderDuration > 0 ? Math.max(0, Math.min(1, this.orderTimer / this.orderDuration)) : 0;
        const lightPct = Math.round(frac * 100);
        const lowPulse = frac < Config.LIGHT_LOW_THRESHOLD
          ? 0.72 + Math.sin(this.time * 12) * 0.28
          : 1.0;

        // Engraved miniature sun/lamp emblem on left of light bar
        const sunX = 381;
        const sunY = 89.5;
        ctx.save();
        ctx.globalAlpha = lowPulse;
        ctx.fillStyle = frac > 0.5 ? "#d9821e" : (frac > 0.25 ? "#c9621a" : "#c83b2b");
        ctx.beginPath();
        ctx.arc(sunX, sunY, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = ctx.fillStyle;
        ctx.lineWidth = 1.2;
        for (let r = 0; r < 6; r++) {
          const a = (r / 6) * Math.PI * 2 + this.time * 0.6;
          ctx.beginPath();
          ctx.moveTo(sunX + Math.cos(a) * 6.8, sunY + Math.sin(a) * 6.8);
          ctx.lineTo(sunX + Math.cos(a) * 8.6, sunY + Math.sin(a) * 8.6);
          ctx.stroke();
        }
        ctx.restore();

        // Track
        const barX = 396;
        const barW = 434;
        ctx.fillStyle = "rgba(58, 34, 16, 0.28)";
        ctx.beginPath();
        ctx.roundRect(barX, 85, barW, 9, 4.5);
        ctx.fill();

        // Warm golden-hour -> amber-dusk -> crimson-dim gradient fill
        if (frac > 0.005) {
          const lg = ctx.createLinearGradient(barX, 0, barX + barW, 0);
          if (frac > 0.45) {
            lg.addColorStop(0, "#d98b1e");
            lg.addColorStop(1, "#ffdc6b");
          } else if (frac > 0.22) {
            lg.addColorStop(0, "#b84f18");
            lg.addColorStop(1, "#f09c35");
          } else {
            lg.addColorStop(0, "#8f2218");
            lg.addColorStop(1, "#e8543a");
          }
          ctx.save();
          ctx.globalAlpha = lowPulse;
          ctx.fillStyle = lg;
          ctx.beginPath();
          ctx.roundRect(barX, 85, barW * frac, 9, 4.5);
          ctx.fill();
          ctx.restore();
        }

        // Light status + percentage readout beside bar
        ctx.fillStyle = frac < Config.LIGHT_LOW_THRESHOLD ? "#a62418" : "#4b2c14";
        ctx.font = '700 10px Consolas, "Courier New", monospace';
        ctx.textAlign = "right";
        ctx.textBaseline = "middle";
        ctx.fillText(`LIGHT ${lightPct}% · ${state.lightState}`, 908, 90);
      }
      ctx.restore();

      // Right: Tuning Pins (lives) + Live Pressure Readout + Hints, Mute & Pause buttons
      ctx.save();
      ctx.fillStyle = "rgba(26, 15, 8, 0.72)";
      ctx.strokeStyle = state.pressureZone === "CRITICAL"
        ? "rgba(255, 92, 74, 0.85)"
        : "rgba(218, 174, 88, 0.52)";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(948, 16, 146, 86, 10);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#dfbc78";
      ctx.font = '700 10px Consolas, "Courier New", monospace';
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.fillText("TUNING PINS", 1021, 24);

      for (let i = 0; i < state.maxPins; i++) {
        const px = 979 + i * 28;
        const py = 50;
        const active = i < state.pinsRemaining;
        ctx.fillStyle = active ? "#f4d27e" : "rgba(92, 62, 34, 0.45)";
        ctx.strokeStyle = active ? "#5e3c10" : "rgba(180, 140, 88, 0.35)";
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(px, py, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        if (active) {
          ctx.fillStyle = "#fff8e0";
          ctx.beginPath();
          ctx.arc(px - 2.5, py - 2.5, 2.6, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Compact live Pressure readout & mini bar at bottom of right HUD card
      const pPct = Math.round(state.pressure * 100);
      const pColor = state.pressureZone === "CRITICAL"
        ? "#ff7a6b"
        : (state.pressureZone === "WARNING" ? "#ffd27a" : "#8ef0b8");
      ctx.fillStyle = pColor;
      ctx.font = '700 10px Consolas, "Courier New", monospace';
      ctx.fillText(`PRES ${pPct}% · ${state.pressureZone}`, 1021, 70);

      ctx.fillStyle = "rgba(16, 9, 4, 0.85)";
      ctx.beginPath();
      ctx.roundRect(962, 86, 118, 6, 3);
      ctx.fill();
      ctx.fillStyle = pColor;
      ctx.beginPath();
      ctx.roundRect(962, 86, Math.max(4, 118 * state.pressure), 6, 3);
      ctx.fill();
      ctx.restore();

      const hintsOn = this.context.playerUI.hintsVisible;
      this._drawCircleBtn(ctx, this.hintsBtn, "?", hintsOn ? "#8ef0b8" : "#c8ab7c");
      this._drawCircleBtn(ctx, this.muteBtn, state.muted ? "OFF" : "SND", state.muted ? "#d98874" : "#f6db96");
      this._drawCircleBtn(ctx, this.pauseBtn, "II", "#f6db96");
    }

    _drawCircleBtn(ctx, btn, label, color) {
      ctx.save();
      ctx.fillStyle = btn.hovered ? "rgba(96, 66, 28, 0.92)" : "rgba(38, 22, 12, 0.85)";
      ctx.strokeStyle = btn.hovered ? "#fff0be" : "#a87a30";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(btn.x, btn.y, btn.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = color;
      ctx.font = '700 12px Consolas, "Courier New", monospace';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(label, btn.x, btn.y + 1);
      ctx.restore();
    }

    _drawPluckLever(ctx, _state) {
      const lev = Config.PLUCK_LEVER;
      const alignedCount = this.machines.filter((m) => m.isCaptureReady()).length;
      const pressOffset = this.leverPressed * 5;
      const y = lev.y + pressOffset;

      ctx.save();
      // Shadow
      ctx.fillStyle = "rgba(8, 4, 2, 0.56)";
      ctx.beginPath();
      ctx.roundRect(lev.x - lev.width * 0.5 + 2, lev.y - lev.height * 0.5 + 8, lev.width, lev.height, 31);
      ctx.fill();

      const grad = ctx.createLinearGradient(0, y - lev.height * 0.5, 0, y + lev.height * 0.5);
      if (alignedCount > 0) {
        grad.addColorStop(0, this.leverHovered ? "#cbffe2" : "#9af5c2");
        grad.addColorStop(0.55, "#36a86c");
        grad.addColorStop(1, "#1a5c38");
      } else {
        grad.addColorStop(0, this.leverHovered ? "#ffecb4" : "#f2cf7c");
        grad.addColorStop(0.55, "#b98026");
        grad.addColorStop(1, "#66400e");
      }
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.roundRect(lev.x - lev.width * 0.5, y - lev.height * 0.5, lev.width, lev.height, 31);
      ctx.fill();

      ctx.strokeStyle = alignedCount > 0 ? "#e8fff1" : "#4f320d";
      ctx.lineWidth = 2.8;
      ctx.stroke();

      ctx.fillStyle = alignedCount > 0 ? "#0f2e1c" : "#261306";
      ctx.font = '700 20px "Palatino Linotype", Georgia, serif';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const label = alignedCount >= 2
        ? `CAPTURE ×${alignedCount}!`
        : (alignedCount === 1 ? "SNAP CAPTURE" : "SNAP  [SPACE]");
      ctx.fillText(label, lev.x, y + 1);
      ctx.restore();
    }

    _drawPauseOverlay(ctx) {
      ctx.save();
      ctx.fillStyle = "rgba(18, 10, 5, 0.72)";
      ctx.fillRect(0, 0, Config.WORLD_WIDTH, Config.WORLD_HEIGHT);

      ctx.fillStyle = "#331e11";
      ctx.strokeStyle = "#d4a146";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(450, 198, 380, 344, 16);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#fff1cf";
      ctx.font = '700 36px "Palatino Linotype", Georgia, serif';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("Workshop Paused", 640, 266);

      for (const b of this.pauseMenuBtns) {
        ctx.fillStyle = b.hovered ? "#e0b052" : "#59381d";
        ctx.strokeStyle = b.hovered ? "#fff5d2" : "#b88435";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(b.x - b.w * 0.5, b.y - b.h * 0.5, b.w, b.h, 26);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = b.hovered ? "#241307" : "#f7e5be";
        ctx.font = '700 17px "Palatino Linotype", Georgia, serif';
        ctx.fillText(b.label, b.x, b.y + 1);
      }
      ctx.restore();
    }

    _togglePause() {
      const { store, audio } = this.context;
      const phase = store.get().phase;
      if (phase === Config.PHASES.PLAYING) {
        audio.playLeverClick();
        store.setPhase(Config.PHASES.PAUSED);
      } else if (phase === Config.PHASES.PAUSED) {
        audio.playLeverClick();
        store.setPhase(Config.PHASES.PLAYING);
      }
    }

    _pointInLever(x, y) {
      const l = Config.PLUCK_LEVER;
      return x >= l.x - l.width * 0.5 && x <= l.x + l.width * 0.5 && y >= l.y - l.height * 0.5 && y <= l.y + l.height * 0.5;
    }

    onKeyDown(code, _e, isRepeat) {
      if (isRepeat) return;
      const { store, audio, sceneManager, playerUI } = this.context;

      if (code === "KeyP" || code === "Escape") {
        this._togglePause();
        return;
      }
      if (code === "KeyM") {
        const muted = store.toggleMute();
        audio.setMuted(muted);
        playerUI.notify(muted ? "Audio muted [M]" : "Audio enabled [M]", "select", 1.6);
        return;
      }
      if (code === "KeyH") {
        playerUI.pulseKey("KeyH", 0.3);
        playerUI.toggleHints();
        return;
      }
      if (code === "F3") {
        store.toggleDebugHud();
        return;
      }
      if (code === "KeyR") {
        sceneManager.switchTo("workshop");
        return;
      }

      if (store.get().phase !== Config.PHASES.PLAYING) return;

      if (code === "Space" || code === "Enter") {
        this._triggerPluck(null);
      } else if (code === "Tab") {
        playerUI.pulseKey("Tab", 0.25);
        const cur = store.get().selectedMachineId;
        const activeIds = this.machines
          .filter((m) => m.target !== null && !m.completed)
          .map((m) => m.id);
        const pool = activeIds.length > 0 ? activeIds : [0, 1, 2];
        const idx = pool.indexOf(cur);
        const nextId = pool[(idx + 1) % pool.length];
        this._selectMachine(nextId, true);
      } else if (code === "Digit1") {
        playerUI.pulseKey("Digit1", 0.28);
        this._selectMachine(0, true);
      } else if (code === "Digit2") {
        playerUI.pulseKey("Digit2", 0.28);
        this._selectMachine(1, true);
      } else if (code === "Digit3") {
        playerUI.pulseKey("Digit3", 0.28);
        this._selectMachine(2, true);
      } else if (code === "KeyF" || code === "BracketLeft") {
        playerUI.pulseKey("KeyF", 0.26);
        const selId = store.get().selectedMachineId;
        const m = this.machines[selId];
        if (m) this._applyFret(selId, m.fret - 1);
      } else if (code === "KeyG" || code === "BracketRight") {
        playerUI.pulseKey("KeyG", 0.26);
        const selId = store.get().selectedMachineId;
        const m = this.machines[selId];
        if (m) this._applyFret(selId, m.fret + 1);
      } else if (code === "KeyR") {
        sceneManager.switchTo("workshop");
      }
    }

    onPointerDown(pointer) {
      const { store, audio, sceneManager, playerUI } = this.context;
      audio.unlock();

      // Pause overlay clicks
      if (store.get().phase === Config.PHASES.PAUSED) {
        for (const b of this.pauseMenuBtns) {
          if (pointer.x >= b.x - b.w * 0.5 && pointer.x <= b.x + b.w * 0.5 && pointer.y >= b.y - b.h * 0.5 && pointer.y <= b.y + b.h * 0.5) {
            audio.playLeverClick();
            if (b.id === "resume") store.setPhase(Config.PHASES.PLAYING);
            if (b.id === "restart") sceneManager.switchTo("workshop");
            if (b.id === "title") sceneManager.switchTo("title");
            return;
          }
        }
        return;
      }

      // Single-source-of-truth z-order collision resolution
      const hit = LG.Collision.resolvePointerTarget(pointer.x, pointer.y, {
        buttons: [this.hintsBtn, this.muteBtn, this.pauseBtn],
        lever: Config.PLUCK_LEVER,
        machines: this.machines
      });

      if (hit.kind === "button") {
        if (hit.id === "hints") {
          audio.playLeverClick();
          playerUI.toggleHints();
        } else if (hit.id === "mute") {
          const muted = store.toggleMute();
          audio.setMuted(muted);
          playerUI.notify(muted ? "Audio muted [M]" : "Audio enabled [M]", "select", 1.6);
        } else if (hit.id === "pause") {
          this._togglePause();
        }
        return;
      }

      if (hit.kind === "lever") {
        this._triggerPluck(null);
        return;
      }

      if (hit.kind === "machine") {
        const m = this.machines[hit.machineId];
        if (!m) return;
        if (hit.zone === "fret") {
          this._applyFret(m.id, hit.fretIndex);
          return;
        }
        this._selectMachine(m.id, hit.zone === "ring" || hit.zone === "plate" || hit.zone === "focus");
        if (hit.zone === "plate") return;
        m.dragging = hit.zone === "ring";
        m.draggingFocus = hit.zone === "focus";
        this.dragState = {
          machineId: m.id,
          mode: hit.zone,
          startY: pointer.y,
          startAperture: m.aperture,
          startFocus: m.focus
        };
      }
    }

    onPointerMove(pointer) {
      const { store, audio, scaler } = this.context;

      if (store.get().phase === Config.PHASES.PAUSED) {
        let over = false;
        for (const b of this.pauseMenuBtns) {
          b.hovered = pointer.x >= b.x - b.w * 0.5 && pointer.x <= b.x + b.w * 0.5 && pointer.y >= b.y - b.h * 0.5 && pointer.y <= b.y + b.h * 0.5;
          if (b.hovered) over = true;
        }
        scaler.canvas.style.cursor = over ? "pointer" : "default";
        return;
      }

      if (this.dragState && this.dragState.mode === "focus") {
        const m = this.machines[this.dragState.machineId];
        const delta = (this.dragState.startY - pointer.y) / 140;
        const nextFocus = this.dragState.startFocus + delta;
        if (Math.abs(nextFocus - m.focus) > 0.008) {
          m.setFocus(nextFocus);
          m.pulseFocus();
          audio.playIrisTick(0.25 + m.focus * 0.65);
        }
        scaler.canvas.style.cursor = "ns-resize";
        return;
      }

      if (this.dragState && this.dragState.mode === "ring") {
        const m = this.machines[this.dragState.machineId];
        // Smooth vertical drag: upward opens the brass iris, downward closes it
        const delta = (this.dragState.startY - pointer.y) / 190;
        const nextVal = this.dragState.startAperture + delta;
        if (Math.abs(nextVal - m.aperture) > 0.006) {
          const dir = nextVal > m.aperture ? 1 : -1;
          m.setAperture(nextVal);
          m.pulseDial(dir);
          audio.playIrisTick(m.aperture);
        }
        scaler.canvas.style.cursor = "ns-resize";
        return;
      }

      // Single-source-of-truth hover reset & resolution
      const hit = LG.Collision.resolvePointerTarget(pointer.x, pointer.y, {
        buttons: [this.hintsBtn, this.muteBtn, this.pauseBtn],
        lever: Config.PLUCK_LEVER,
        machines: this.machines
      });

      this.hintsBtn.hovered = hit.kind === "button" && hit.id === "hints";
      this.muteBtn.hovered = hit.kind === "button" && hit.id === "mute";
      this.pauseBtn.hovered = hit.kind === "button" && hit.id === "pause";
      this.leverHovered = hit.kind === "lever";

      for (const m of this.machines) {
        const isHit = hit.kind === "machine" && hit.machineId === m.id;
        m.hovered = isHit;
        m.hoverZone = isHit ? hit.zone : null;
        m.hoveredFret = isHit && hit.zone === "fret" ? hit.fretIndex : -1;
      }

      scaler.canvas.style.cursor = hit.cursor;
    }

    onPointerUp(pointer) {
      if (!this.dragState) return;
      const m = this.machines[this.dragState.machineId];
      m.dragging = false;
      m.draggingFocus = false;

      // Crisp tap on a machine rosette plucks that machine directly!
      if (this.dragState.mode === "center" && pointer.movedDist < 16) {
        this._triggerPluck(m.id);
      }
      this.dragState = null;
    }

    onWheel(wheel) {
      if (this.context.store.get().phase !== Config.PHASES.PLAYING) return;
      const fineMod = this.context.input.isKeyDown("ShiftLeft") || this.context.input.isKeyDown("ShiftRight");
      const step = fineMod ? Config.WHEEL_FINE_STEP : Config.WHEEL_DIAL_STEP;
      const dir = wheel.deltaY < 0 ? 1 : -1;

      const hit = LG.Collision.resolvePointerTarget(wheel.x, wheel.y, {
        buttons: [this.hintsBtn, this.muteBtn, this.pauseBtn],
        lever: Config.PLUCK_LEVER,
        machines: this.machines
      });
      if (hit.kind === "machine") {
        const m = this.machines[hit.machineId];
        if (hit.zone === "focus") {
          m.adjustFocus(dir * step * 1.15);
          m.pulseFocus();
          this._selectMachine(m.id, false);
          this.context.audio.playIrisTick(0.25 + m.focus * 0.65);
          return;
        }
        if (hit.zone === "fret") {
          this._applyFret(m.id, m.fret + dir);
          return;
        }
        m.adjustAperture(dir * step);
        m.pulseDial(dir);
        this._selectMachine(m.id, false);
        this.context.audio.playIrisTick(m.aperture);
        return;
      }
      // Fallback: adjust currently selected machine
      const sel = this.machines[this.context.store.get().selectedMachineId];
      if (sel) {
        sel.adjustAperture(dir * step);
        sel.pulseDial(dir);
        this.context.audio.playIrisTick(sel.aperture);
      }
    }
  }

  LG.WorkshopScene = WorkshopScene;
})(window.LuthierGame);
