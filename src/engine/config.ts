// All tunable numbers live here. Units are meters unless noted.
export const COURT_SIZE = 9; // half court is 9 x 9
export const ATTACK_LINE_Y = 3;
export const SERVE_ZONE_DEPTH = 1.5; // serving zone y from 9 to 10.5
export const TOKEN_RADIUS = 0.5; // drawn radius of a player token
export const HIT_RADIUS = 0.7; // invisible tap target radius (>= 44px on phones)

// Textbook base spots
export const BASE_X = { left: 1.5, center: 4.5, right: 7.5 } as const;
export const BASE_FRONT_Y = 1.5;
export const BASE_BACK_Y = 6.5;
export const SERVER_Y = COURT_SIZE + SERVE_ZONE_DEPTH / 2;

// Coaching goals (Build mode)
export const SETTER_HIDDEN_MAX_Y = 4;
export const PASSER_MIN_Y = 5;
export const MIN_PASSERS = 3;

// Generator
export const EASY_MIN_GAP = 1.5;
export const EASY_JITTER = 0.7;
export const HARD_CLOSE_MIN = 0.15;
export const HARD_CLOSE_MAX = 0.5;
export const ILLEGAL_EASY = [1, 2] as const;
export const ILLEGAL_HARD = [0.1, 0.4] as const;
export const TRICK_SERVER_CHANCE = 0.4;
export const MAX_GENERATOR_ATTEMPTS = 200;

// Fixed sets
export const JUDGE_ITEM_COUNT = 30;
export const FIX_ITEM_COUNT = 12;
export const JUDGE_SEED_BASE = 1000;
export const FIX_SEED_BASE = 5000;

// Close-call display threshold (Judge feedback)
export const CLOSE_CALL_MAX = 0.6;

export const COLORS = {
  court: "#F3E3C3",
  courtLine: "#FFFFFF",
  serveZone: "#E8D3A8",
  net: "#1F2937",
  token: "#FFFFFF",
  tokenStroke: "#1F2937",
  tokenText: "#111827",
  setter: "#1D4ED8",
  setterText: "#FFFFFF",
  overlap: "#DC2626",
  ok: "#15803D",
  selected: "#F59E0B",
  pairLine: "#6B7280",
} as const;
