/* ==========================================================================
   Application Bootstrapper — Wires Engine, State, Canvas, Audio & Scenes
   ========================================================================== */
(function (LG) {
  function boot() {
    const canvas = document.getElementById("game-canvas");
    const srStatus = document.getElementById("sr-status");
    if (!canvas) {
      throw new Error("Missing #game-canvas element.");
    }

    // 1. Core services
    const bus = new LG.EventBus();
    const store = new LG.StateStore(bus);
    const scaler = new LG.ViewportScaler(canvas);
    const audio = new LG.AcousticAudio(store);
    const sceneManager = new LG.SceneManager(store, bus);

    // 2. Workshop procedural assets, atmospheric lighting & ambient particles
    const textures = new LG.TextureCache();
    const background = new LG.WorkshopBackground(textures);
    const lighting = new LG.WorkshopLighting();
    const particles = new LG.WorkshopParticles();

    // 3. Engine loop
    const engine = new LG.GameEngine({
      scaler,
      sceneManager,
      store,
      bus,
      audio
    });

    // 4. Unified input routing into active scene
    const input = new LG.InputManager(canvas, scaler, {
      onKeyDown: (code, event, isRepeat) => sceneManager.dispatch("onKeyDown", code, event, isRepeat),
      onKeyUp: (code, event) => sceneManager.dispatch("onKeyUp", code, event),
      onPointerDown: (pointer) => sceneManager.dispatch("onPointerDown", pointer),
      onPointerMove: (pointer) => sceneManager.dispatch("onPointerMove", pointer),
      onPointerUp: (pointer) => sceneManager.dispatch("onPointerUp", pointer),
      onWheel: (wheel) => sceneManager.dispatch("onWheel", wheel)
    });

    const playerUI = new LG.PlayerInterface(store, input);

    // Shared scene context
    const sceneContext = {
      engine,
      store,
      bus,
      audio,
      scaler,
      input,
      textures,
      background,
      lighting,
      particles,
      playerUI,
      sceneManager
    };

    // 5. Register scenes
    sceneManager.register("title", new LG.TitleScene(sceneContext));
    sceneManager.register("workshop", new LG.WorkshopScene(sceneContext));
    sceneManager.register("summary", new LG.SummaryScene(sceneContext));

    // Accessible status announcements for screen readers
    if (srStatus) {
      bus.on("phase:changed", ({ next }) => {
        const messages = {
          TITLE: "Luthier Aperture title screen ready.",
          PLAYING: "Acoustic workshop active. Tune the aperture dials and strike chords.",
          PAUSED: "Workshop paused.",
          GAME_OVER: `Shift complete. Final score ${store.get().score}.`
        };
        srStatus.textContent = messages[next] || "";
      });
    }

    // Expose live app handle for inspection/extensions
    LG.instance = {
      bus,
      store,
      scaler,
      audio,
      input,
      engine,
      sceneManager,
      textures,
      background,
      lighting,
      particles,
      playerUI
    };

    // 6. Launch into live Title Scene & start engine loop
    sceneManager.switchTo("title", {}, true);
    engine.start();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})(window.LuthierGame);
