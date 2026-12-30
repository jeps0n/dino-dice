# Dino Dice

**A prehistoric-themed electronic craps game built with React and TypeScript.**

[**▶ PLAY DEMO**](https://jeps0n.github.io/dino-dice/) · [**View Source**](https://github.com/jeps0n/dino-dice)

Dino Dice brings the electronic craps table to the browser. A familiar table, animated dice and token payouts, and the Dem Bonez Bonus come together in a self-contained game using virtual tokens with no monetary value.

Whether you're learning the game or a seasoned dice roller, there's a place for you at this Jurassic table.

## Gameplay

- Pass Line, Don't Pass, Come, Don't Come and true odds
- Place, Buy, Lay, Field and Big 6/8
- Hardways, Propositions and 17 exact-combination Hop bets
- Dem Bonez Bonus — collect distinct roll totals before a seven
- Working-bet controls, contract locks, odds shortcuts, wager limits and validation
- Animated settlements, live win display and roll history
- Responsive cabinet with landscape mobile play and native fullscreen where supported

Start with 100 Pocket Tokens, load the table and roll.

See [How to Play](docs/how-to-play.md) for the rules, paytables, controls and wager limits.

## Game Math

Two independently rolled six-sided dice produce 36 equally likely ordered outcomes. Payout ratios, working-state defaults, commission rates and betting limits are configurable.

Winning wagers either **KEEP** the original stake and credit the profit, or **GIVE** the stake back with the profit. Buy and Lay commissions apply only on wins.

Fractional payouts use exact intermediate arithmetic. Winning returns are combined before rounding once to cents, with rounding adjustments recorded in the settlement ledger. Token balances and payout animations use the same finalized results.

## Architecture

The game separates rules, session flow and presentation so a change to a payout or wager limit does not require rewriting the table or its animations.

```text
Player action
     ↓
Session / game state
     ↓
Validation → Rules & settlement
     ↓
Updated state / settlement ledger
     ↓
Table, balances & payout presentation
```

```text
src/
├── game/             # State, rules, odds, limits and validation
│   └── settlement/  # Wager outcomes, payouts and ledger
├── session/          # Roll lifecycle and odds offers
├── components/       # Cabinet, table, controls and dialogs
├── presentation/     # Feedback and settlement animations
├── layout/           # Viewport fitting and table geometry
├── mobile/           # Mobile viewport and native fullscreen
├── styles/           # Shared theme and component styles
├── dev/              # Development-only roll controls
├── App.tsx
└── main.tsx
tests/                # Automated regression tests
scripts/              # React integrity and browser checks
```

Stable wager IDs connect the table to a shared game engine. The entire cabinet scales to fit the viewport without rearranging wager regions or introducing page scrolling. Mobile play reuses the same desktop cabinet, combining the Fullscreen and Screen Orientation APIs with a counterclockwise CSS landscape fallback and independently fitted pocket dialog. Measured stable and visible viewport bounds determine the common mobile scale; touch activation preserves rapid wager placement without relying on browser-specific gesture behavior. Fullscreen availability depends on the browser; iPhone users may optionally open the game as a Home Screen web app.

### House settings

- `src/game/gameConfig.ts` — paytables, working defaults and house settings
- `src/game/wagerLimitConfig.ts` — position limits and point-specific odds limits
- `src/game/settlement/winningPolicy.ts` — winning-stake policies by wager family

## Developer Mode

Press **Ctrl+Shift+D** in development to arm an exact two-dice outcome for the next roll, or disarm it before rolling. The override is single-use, and the developer controls are excluded from production.

## Testing

The Vitest suite covers wager eligibility, contract travel, settlement, commissions, balance reconciliation, working states, session flow and presentation logic.

```bash
npm run check:react
npm test
npm run build
```

The React check verifies dependency resolution and hook integrity; the build includes TypeScript checking. Optional Playwright scripts in `scripts/` exercise browser interactions, geometry and animations.

## Tech Stack

**React 19 · TypeScript · CSS · SVG · Vite · Vitest**

## Run Locally

Requires Node.js 22.12+ (22.x), 24.x or 26+ and npm.

```bash
git clone https://github.com/jeps0n/dino-dice.git
cd dino-dice
npm ci
npm run dev
```

Production build and preview:

```bash
npm run build
npm run preview
```

## Deployment

The Vite build generates a static `dist/` directory with relative asset paths for GitHub Pages. The game runs entirely in the browser; no backend, database or account is required.

---

*Dino Dice is an independently developed technical demonstration and a creative homage to electronic craps, with particular appreciation for Interblock's approach to the game. Its publicly available game descriptions served as a reference for the rules and gameplay mechanics. Dino Dice is not affiliated with or endorsed by Interblock, and is not certified casino software.*
