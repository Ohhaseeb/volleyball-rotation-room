# Volleyball Rotation Room

Build "Film Room", a mobile-first web app that teaches new high school volleyball players the rotation/overlap rule (NFHS Rule 6-4-3). This is a first proof of concept. Build only these: a correct rule engine, an SVG court, three practice modes (Judge, Fix, Build), and a Sandbox for testing the engine. Nothing else yet.




## Audience

Freshman and JV players (ages 14-15) doing 10-15 minute homework sessions on their phones with no coach present. Every screen has to explain itself. Use plain, short, encouraging language. No accounts, no backend, no Supabase, no analytics. Everything runs in the browser.




## Tech

- React + TypeScript + Vite + Tailwind (shadcn/ui is fine).

- Use HashRouter (the app will be deployed to GitHub Pages later).

- The court is one reusable SVG component.

- The rule engine is pure TypeScript in `src/engine/` with no React imports, so it can be unit tested. Add Vitest, an `npm test` script, and the tests listed below.

- Scenarios are plain JSON-serializable objects.

- Put all tunable numbers (court size, thresholds, colors) in one `src/engine/config.ts`.




## Domain model (this must be exactly right; every grade depends on it)




**Coordinates.** One team's half court in meters, seen from behind that team's own end line looking at the net. The net is at the top of the screen. `x`: 0 = left sideline, 9 = right sideline. `y`: 0 = net, 9 = end line. Attack line at y = 3. Serving zone is behind the end line, y from 9 to 10.5.




**Rotational positions.** These are fixed by the lineup, not by where a player is standing:

1 = right back (RB, the server's position), 2 = right front (RF), 3 = center front (CF), 4 = left front (LF), 5 = left back (LB), 6 = center back (CB).




**Team.** 5-1 system, no libero. Serving order: S, OH1, MB1, OPP, OH2, MB2. Rotation index k = 0..5. The player at index i of the serving order is in position `((i - k) mod 6) + 1`. So in k = 0 the setter is in 1, OH1 in 2, MB1 in 3, OPP in 4, OH2 in 5, MB2 in 6. Each rotation moves everyone clockwise (2→1, 1→6, 6→5, 5→4, 4→3, 3→2), so the setter goes 1, 6, 5, 4, 3, 2. Label rotations like "Rotation 1 of 6 · Setter in right back (1)".




**The rule.** At the moment of serve, compare ONLY these 7 pairs:




Lateral (same row, side player vs center player):

- LF(4) closer to the left sideline than CF(3): x4 < x3

- RF(2) closer to the right sideline than CF(3): x2 > x3

- LB(5) closer to the left sideline than CB(6): x5 < x6

- RB(1) closer to the right sideline than CB(6): x1 > x6




Depth (same column, front player vs back player):

- LF(4) closer to the net than LB(5): y4 < y5

- CF(3) closer to the net than CB(6): y3 < y6

- RF(2) closer to the net than RB(1): y2 < y1




Details:

- Use strict inequalities. A tie counts as an overlap. Each player is modeled as one dot at the center of their token, not two feet; say this in the rule card.

- No other pairs are compared. For example, LF standing to the right of CB is legal, and LB standing closer to the net than CF is legal.

- When the team is serving, the server (position 1) is exempt: skip the two pairs involving position 1. The server stands in the serving zone.

- Every non-server player must be on the court. Clamp dragging to the court, inset by the token radius. Only the server may be in the serving zone.

- After the serve, players can move anywhere. Say this in feedback; it is not modeled yet.




**Engine API (suggested):**

```ts

type Role = 'S' | 'OH1' | 'MB1' | 'OPP' | 'OH2' | 'MB2';

type Position = 1 | 2 | 3 | 4 | 5 | 6;

type Player = { role: Role; position: Position; x: number; y: number };

type Scenario = { id: string; mode: 'judge' | 'fix' | 'build'; rotation: number; serving: boolean; players: Player[] };

type Violation = { a: Position; b: Position; kind: 'lateral' | 'depth'; gap: number; message: string };

type PairResult = { a: Position; b: Position; kind: 'lateral' | 'depth'; status: 'ok' | 'overlap' | 'exempt'; gap: number };




checkAlignment(players: Player[], serving: boolean): { legal: boolean; violations: Violation[]; pairs: PairResult[] }

getLineup(rotation: number): Record<Position, Role>

basePositions(rotation: number, serving: boolean): Player[]  // textbook spots: front row y=1.5, back row y=6.5, x = 1.5 / 4.5 / 7.5; if serving, the server moves to the serving zone

checkCoachingGoals(players: Player[]): { setterHidden: boolean; passers: number }

```




**Feedback messages** name the players by role AND position and state the rule. For example:

- "Overlap: MB1 (center front) must be closer to the net than MB2 (center back) at the serve. After the serve, they can switch."

- "Overlap: OPP (left front) must be closer to the left sideline than MB1 (center front) at the serve. After the serve, they can switch."




**Coaching goals (Build mode only, separate from legality):**

- Setter hidden: setter y <= 4 (`SETTER_HIDDEN_MAX_Y = 4`).

- Three passers: at least 3 non-setter players with y >= 5 (`PASSER_MIN_Y = 5`, `MIN_PASSERS = 3`).




**Generator** (`src/engine/generate.ts`). Uses a seeded RNG so a given seed always produces the same item.

`generateItem({ rotation, serving, legal, difficulty: 'easy' | 'hard', seed }) => Scenario`

- Legal: for each row, pick 3 x values in the correct order; for each column, pick front y < back y. Easy items keep every gap >= 1.5 m. Hard items make at least one compared pair a close call (0.15-0.5 m). Keep positions formation-like: front row mostly y 0.5-4, back row mostly y 3-8.5.

- Illegal: start from a legal item, pick one applicable pair, and move one player just past the other (easy 1-2 m, hard 0.1-0.4 m). Re-check with the engine. The result must have EXACTLY one violation; otherwise retry.

- Serving items put the server in the serving zone at a random x. Include some "trick" serving items where the server is left of CB. These look like an overlap but are legal because the server is exempt.

- Always validate the output with `checkAlignment` before returning it.




**Fixed item sets** (built from fixed seeds so every player gets the same set):

- Judge: 30 items. About half legal, half serving and half receiving, all 6 rotations covered, ordered easy to hard.

- Fix: 12 items, 2 per rotation, each starting with 1 or 2 violations.




## Screens




1. **Home.** Title, a one-line pitch, and cards for Judge, Fix, Build, and Sandbox. Learn and Film Room appear as disabled "Coming soon" cards. A "Rule card" button.




2. **Rule card.** A sheet or modal reachable from every screen. It shows the six positions on a mini court with the 7 compared pairs drawn as lines, plus three bullets: the rule only applies at the serve; only neighbors are compared; the server is exempt. Keep it short.




3. **Judge.** Shows the court, the lineup card, a "Receiving" or "Serving" badge, and "Item 4 of 30".

   - The player taps Legal or Illegal. If they say Illegal, prompt "Tap the two players who overlap", then grade.

   - Feedback says correct or incorrect and highlights the violating pair: red ring, a dashed line between them, and an arrow showing which way to move. Show the engine's message.

   - For legal items, say "This alignment is legal. Every compared pair is in order." If there was a close call, add "Closest call: OH1 and MB1 were 0.3 m apart, still legal."

   - Keep a session score ("7 / 10") and a Next button.




4. **Fix.** The item starts illegal. The player drags or tap-places players, then presses "Check alignment". Grading happens only on Check, with no live feedback, so they have to think. Violations are highlighted with the engine's messages. A "Hint" button highlights one violating pair without moving anyone. Show the attempt count. When the alignment is legal, show success and a Next button.




5. **Build.** Lay this out like the sketch below. The team is receiving. Show "Rotation k of 6" with 6 progress dots. The six players start on a bench strip below the court, and the player must place all six. Instruction: "Drag your teammates into a serve receive formation that hides the setter (S), then press Check."

   - Check shows three checkmarks: "Legal alignment", "Setter hidden (within 4 m of the net)", "Three passers ready (5 m or deeper)".

   - Legality is checked and explained first. If it is legal but a coaching goal fails, explain that goal.

   - When all three pass, move to the next rotation (setter goes 1, 6, 5, 4, 3, 2). After rotation 6, show a finish screen.




6. **Sandbox.** Free play for testing and demos. Pick a rotation and serving or receiving, then drag players. A live panel lists all 7 pairs with ✓ / ✗ / "exempt (server)" and the gap in meters, plus the overall verdict.




## Court and interaction

- Phone portrait: the court fills the width and the panel sits below it. Desktop: the panel sits to the right.

- Court colors: tan #F3E3C3 with white lines. The net is a thick dark bar at the top labeled NET. Draw the attack line and end line, and lightly shade the serving zone.

- Player token: a circle with the role (S, OH1, ...) and a small position code underneath (RB, RF, ...). The setter token uses blue #1D4ED8. Overlaps use red #DC2626 and are never color-only: add the dashed connector plus a text label or icon.

- Drag uses pointer events so mouse and touch both work. Use `touch-action: none` so the page doesn't scroll while dragging. Also support tap-to-place: tap a player to select it, then tap a spot. Tap targets are at least 44 px.

- Lineup card: a small 2×3 grid (front row LF CF RF on top, back row LB CB RB below) showing who is in each rotational position this rotation. It appears in Judge, Fix, and Build. This is the key reference for judging, since position is set by the lineup and not by where someone stands.




Build mode sketch (desktop):

```

+--------------------------------------------------------------+

| Film Room   Build mode                                       |

+------------------------------+-------------------------------+

|  ========== NET ===========  |  Rotation 1 of 6              |

|   (OPP)    (OH1)  (MB1)      |  ● ○ ○ ○ ○ ○                  |

|   - - - attack line - - -    |  Drag your teammates into a   |

|                       (S)    |  serve receive formation that |

|   (OH2)  (MB2)               |  hides the setter, then Check.|

|                              |  [!] Overlap: MB1 and OH1 ... |

|  ------ end line ---------   |  [ Check alignment ]          |

+------------------------------+-------------------------------+

```




## Tests (Vitest, `src/engine/__tests__/`)

- Base positions are legal in all 6 rotations, both serving and receiving.

- Flipping each of the 7 pairs produces exactly that one violation.

- Ties produce a violation.

- Non-compared pairs: LF right of CB is legal; LB closer to the net than CF is legal; RB left of LF (with every compared pair still in order) is legal.

- Server exemption: serving with the server left of CB is legal. The same alignment while receiving, with that player on court, is a violation.

- `getLineup`: the formula is correct, and the setter's position across k = 0..5 is 1, 6, 5, 4, 3, 2.

- Coaching goals: setter-hidden and passer counts are correct on hand-made examples.

- Generator: for 200 seeds each, legal items have 0 violations and illegal items have exactly 1. The same seed gives the same item.




## Out of scope for now (do NOT build)

Learn primer, worked examples, pre/post tests, progress saving, results export, Film Room video clips, libero, 6-2 system, substitutions, two-feet model, sound, login, backend.




## Done means

- All four modes work on a phone and on a laptop.

- Every grade and feedback message comes from `checkAlignment`.

- `npm test` passes.

- The Sandbox makes it easy to show the engine in a screen-recorded demo.

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/29531666-15c4-5937-97c7-4a245bf0a573).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
