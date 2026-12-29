/* ==========================================================================
   Core Configuration — Virtual Resolution, Palette, Machine Specs & Constants
   ========================================================================== */
window.LuthierGame = window.LuthierGame || {};

window.LuthierGame.Config = {
  // Logical single-screen coordinate space (16:9 workshop framing)
  WORLD_WIDTH: 1280,
  WORLD_HEIGHT: 720,

  // Fixed-timestep simulation settings
  FIXED_DT: 1 / 60,
  MAX_FRAME_DT: 0.1,
  MAX_DPR: 2.5,

  // Storage keys
  STORAGE_KEY: "luthier_aperture_workshop_v1",

  // Game phases
  PHASES: {
    BOOT: "BOOT",
    TITLE: "TITLE",
    PLAYING: "PLAYING",
    PAUSED: "PAUSED",
    GAME_OVER: "GAME_OVER"
  },

  // Warm sunlit heirloom acoustic workshop palette
  PALETTE: {
    bgDeep: "#140c08",
    wallDark: "#24160e",
    wallMid: "#362216",
    wallWarm: "#4b301f",
    benchTop: "#6d4528",
    benchMid: "#53321b",
    benchDark: "#321c0f",
    benchEdge: "#8a5a35",

    brassLight: "#f6db96",
    brassMid: "#c9973e",
    brassDark: "#6e4d18",
    brassShadow: "#3d280b",

    copper: "#b86b3a",
    ivory: "#f5ebd6",
    parchment: "#e8d8b8",
    parchmentDark: "#cbb284",
    ink: "#2b1a0e",
    inkSoft: "#593b23",

    emeraldGlow: "#72e3a4",
    emeraldMid: "#2fa568",
    amberGlow: "#ffbe4f",
    amberMid: "#d9821e",
    crimsonGlow: "#ff6b57",
    crimsonMid: "#a83324",
    pearl: "#dce9ea",

    sunBeam: "rgba(255, 224, 152, 0.10)",
    shadowSoft: "rgba(12, 6, 2, 0.45)"
  },

  // Gameplay balance
  STARTING_PINS: 4,
  BASE_ORDER_TIME: 17.0,
  MIN_ORDER_TIME: 8.5,
  BASE_TOLERANCE: 0.105,
  MIN_TOLERANCE: 0.055,
  DRIFT_START_STAGE: 2,
  KEY_DIAL_SPEED: 0.62, // aperture units per second via keyboard
  KEY_FOCUS_SPEED: 0.72, // focus units per second via Z/X
  FINE_DIAL_MULT: 0.34, // Shift modifier for precision fine-tuning
  WHEEL_DIAL_STEP: 0.045,
  WHEEL_FINE_STEP: 0.015,
  DEFAULT_FOCUS: 0.68,
  IRIS_BLADE_COUNT: 10,
  CAPTURE_BASE_RADIUS: 28,
  CAPTURE_MIN_CLARITY: 0.62,
  CAPTURE_MIN_ALIGNMENT: 0.45,
  SILHOUETTE_BOUND_RADIUS: 16,
  TARGET_BASE_SPEED: 0.78,
  TARGET_MAX_SPEED: 1.55,
  LIGHT_CAPTURE_BOOST: 0.14, // fraction of order light restored on partial capture
  LIGHT_MAX_DARKNESS: 0.62, // peak ambient dusk veil alpha when light runs out
  LIGHT_LOW_THRESHOLD: 0.28, // flicker + urgent crimson warning threshold
  PRESSURE_WARN_ZONE: 0.52,
  PRESSURE_CRITICAL_ZONE: 0.78,
  PRESSURE_MISS_SPIKE: 0.22,
  PRESSURE_PREMATURE_SPIKE: 0.06,
  PRESSURE_EXPIRE_SPIKE: 0.30,
  PRESSURE_CAPTURE_VENT: 0.14,
  PRESSURE_PASSIVE_VENT: 0.014, // gentle natural cooling per second
  PLUCK_COOLDOWN: 0.22,
  SHOW_HINTS_DEFAULT: true,

  // Four interactive soundboard fret stops influencing aperture alignment & machine response
  FRETS: [
    { index: 0, roman: "I",   name: "Root",   aperturePreset: 0.22, stiffness: 205, damping: 25 },
    { index: 1, roman: "II",  name: "Third",  aperturePreset: 0.42, stiffness: 245, damping: 28 },
    { index: 2, roman: "III", name: "Fifth",  aperturePreset: 0.62, stiffness: 295, damping: 30 },
    { index: 3, roman: "IV",  name: "Octave", aperturePreset: 0.82, stiffness: 350, damping: 33 }
  ],

  // Acoustic commission chord names by stage flavor
  STAGE_NAMES: [
    "Apprentice Bench",
    "Cedar Joinery",
    "Brass Calibration",
    "Harmonic Arch",
    "Master Luthier",
    "Grand Acoustic"
  ],

  // Three bespoke soundboard-fret aperture machines mounted across the bench
  MACHINES: [
    {
      id: 0,
      keyLabel: "1",
      dialKeys: "Q / A",
      roman: "I",
      name: "BASS SPRUCE",
      woodType: "spruce",
      noteName: "D3",
      x: 270,
      y: 432,
      radius: 132,
      innerMaxRadius: 88,
      innerMinRadius: 16,
      stringFreqs: [146.83, 185.00, 220.00, 293.66], // D3 major arpeggio
      accent: "#e29d52",
      glow: "#ffcb73",
      initialAperture: 0.34
    },
    {
      id: 1,
      keyLabel: "2",
      dialKeys: "W / S",
      roman: "II",
      name: "TENOR CEDAR",
      woodType: "cedar",
      noteName: "A3",
      x: 640,
      y: 406,
      radius: 146,
      innerMaxRadius: 98,
      innerMinRadius: 18,
      stringFreqs: [220.00, 277.18, 329.63, 440.00], // A3 major arpeggio
      accent: "#d16b47",
      glow: "#ff9b6b",
      initialAperture: 0.56
    },
    {
      id: 2,
      keyLabel: "3",
      dialKeys: "E / D",
      roman: "III",
      name: "TREBLE MAPLE",
      woodType: "maple",
      noteName: "D4",
      x: 1010,
      y: 432,
      radius: 132,
      innerMaxRadius: 88,
      innerMinRadius: 16,
      stringFreqs: [293.66, 369.99, 440.00, 587.33], // D4 major arpeggio
      accent: "#6ec49c",
      glow: "#8ef0bf",
      initialAperture: 0.72
    }
  ],

  // Bench master pluck lever hit area (logical coordinates)
  PLUCK_LEVER: {
    x: 640,
    y: 648,
    width: 248,
    height: 56
  }
};
