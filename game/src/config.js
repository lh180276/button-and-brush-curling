// Button & Brush — every tuning number, colour and label in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to
// the window, so no rule depends on the screen size. World units are metres
// on a stylised sheet: the hack at x=0, the tee (house centre) at x=19.5.

export const VIEW = { width: 1280, height: 720 };
export const STEP = 1 / 120; // fixed physics step, seconds

export const SHEET = {
  hackX: 0,
  hogX: 7,
  teeX: 19.5,
  backX: 21.6,
  sideY: 3.4, // stones whose centre crosses this are out of play
  houseR: 1.83, // 12-foot ring
  ring8R: 1.22,
  ring4R: 0.61,
  buttonR: 0.15,
  guardZoneX: 17.67, // free-guard zone: hog line to tee line minus house
};

export const STONE = {
  radius: 0.3,
  friction: 0.62, // m/s^2 of ice drag at full speed
  curl: 0.115, // peak lateral acceleration from rotation, m/s^2
  restitution: 0.94,
  stopSpeed: 0.045,
};

export const THROW = {
  minSpeed: 3.3,
  maxSpeed: 7.1,
  drawSpeed: 4.95, // a draw that stops on the tee, unswept
  chargeSeconds: 1.35, // hold time from softest to hardest
  aimMaxAngle: 0.16, // radians either side of straight down the sheet
};

export const SWEEP = {
  frictionCut: 0.38, // sweeping removes this share of the drag
  curlCut: 0.62, // ...and this share of the curl, so the line straightens
  staminaDrain: 0.16, // per second of hard sweeping
  staminaRegen: 0.1,
};

export const MATCH = {
  ends: 4,
  stonesPerEnd: 8, // per team, as in the real game
  freeGuardStones: 5, // guards are protected until this many stones are thrown
};

export const TEAMS = [
  { id: 0, name: 'RUBY', short: 'YOU', colour: '#e63b4e', dark: '#8f1d2c', light: '#ff8b98' },
  { id: 1, name: 'AZURE', short: 'CPU', colour: '#2e9be6', dark: '#155a8a', light: '#8fd0ff' },
];

export const DIFFICULTY = [
  { name: 'Club', aimError: 0.028, weightError: 0.16, candidates: 18 },
  { name: 'Provincial', aimError: 0.016, weightError: 0.09, candidates: 30 },
  { name: 'Worlds', aimError: 0.008, weightError: 0.045, candidates: 44 },
];

export const PALETTE = {
  arena: '#0b1220',
  arenaEdge: '#060a14',
  boards: '#16263f',
  ice: '#dceef7',
  iceShade: '#c3dcee',
  iceLine: '#7fa8c4',
  hogLine: '#d64550',
  ringBlue: '#2e6fb7',
  ringRed: '#d64550',
  ringWhite: '#f4f9fc',
  ink: '#10233a',
  panel: 'rgba(10, 22, 40, 0.92)',
  panelEdge: '#2c4a6e',
  text: '#eef5fb',
  muted: '#9db8cf',
  gold: '#f2c14e',
};

export const FONT = '"Segoe UI", system-ui, -apple-system, sans-serif';
export const BEST_KEY = 'button-and-brush.best';
