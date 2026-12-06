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

// Film Room replays (times in seconds)
export const FILM_HUDDLE_CENTER = { x: 4.5, y: 5 } as const; // where every clip starts
export const FILM_HUDDLE_RADIUS = 0.9;
export const FILM_BALL_FLIGHT = 0.8; // contact to net (serving) or to the passer (receiving)
export const FILM_BALL_RADIUS = 0.2;
export const FILM_BALL_TARGET_RECEIVE = { x: 3.2, y: 6.4 } as const;
export const FILM_NET_BALL_Y = -0.9; // where the ball crosses the net, just above the court
export const FILM_SLOW_SPEED = 0.5;
export const FILM_SERVE_SNAP = 0.03; // within this much of contact counts as "frozen at the serve"

// Skills check (pre/post test)
export const CHECK_SEED_A = 9000;
export const CHECK_SEED_B = 9500;
export const CHECK_MASTERY_TOTAL = 10; // out of 12
export const CHECK_MASTERY_CONCEPT = 3; // out of 4 timing & rules questions
export const CHECK_PLAYER_CODE_MAX = 12;
/** Paste the evaluation survey's link here (e.g. a Google Form). Empty hides the button. */
export const RESULTS_FORM_URL =
  "https://docs.google.com/forms/d/e/1FAIpQLSetsD4PaS2InQGUClBWujqsGO_pnoFsRppE1lp-AIVYjeuOrg/viewform";

// Plays (animated set plays)
export const PLAY_BALL_ARC_SCALE = 0.7; // ball grows by up to this fraction at the top of its arc
export const PLAY_ROUTE_WIDTH = 0.09;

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
  ball: "#FACC15",
  routePrimary: "#EA580C", // the hitter who gets the set
  routeSecondary: "#0891B2", // the decoy
  routeSetter: "#1D4ED8",
} as const;
