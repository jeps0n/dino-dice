import { DEFAULT_MINIMUM_WAGER, ODDS_MULTIPLIERS, type OddsMultiplierSchedule } from './wagerLimitConfig';

export const POINTS = [4, 5, 6, 8, 9, 10] as const;
export type Point = (typeof POINTS)[number];

export type NewWagerOverridePolicy = 'inherit' | 'reset';

// New controlled wagers inherit manual working overrides by default.
const NEW_WAGER_OVERRIDE_POLICY: NewWagerOverridePolicy = 'inherit';

export const HOUSE_RULES = {
  startingPocket: 100,
  insertDenominations: [1, 5, 20, 100],
  chipDenominations: [1, 5, 25, 100, 500],
  minimumWager: DEFAULT_MINIMUM_WAGER,
  hopPayouts: { double: 30, mixed: 15 },
  minimumTotal: 3,
  linePayout: 1,
  oddsPrompt: { multipliers: [1, 2, 3], timeoutMs: 6000 },
  // Change individual entries to configure a different house odds schedule.
  oddsMultiplier: ODDS_MULTIPLIERS,
  placement: {
    allowOpposingLines: false,
    allowOpposingNumberBets: false,
    allowPlaceAndBuyTogether: true,
    requirePointForCome: true,
    requireComeOutForLines: true,
  },
  // Working defaults apply to the pre-roll phase.
  working: {
    newWagerOverridePolicy: NEW_WAGER_OVERRIDE_POLICY,
    place: { comeOut: false, pointOn: true },
    buy: { comeOut: false, pointOn: true },
    lay: { comeOut: true, pointOn: true },
    hard: { comeOut: false, pointOn: true },
    comeOdds: { comeOut: false, pointOn: true },
    dontComeOdds: { comeOut: true, pointOn: true },
  },
  history: {
    capacity: 100,
    visible: 7,
    advance: 4,
    animationMs: 300,
    gapPx: 3,
    blueComeOut: [2, 3, 7, 11],
    sevenOut: 7,
  },
  payoutDecimals: 2,
  field: { winningTotals: [2, 3, 4, 9, 10, 11, 12], two: 2, twelve: 3, other: 1 },
  big: { payout: 1 },
  // True odds are shared by contract odds, Buy and Lay.
  numberPayouts: {
    4: { place: [9, 5], trueOdds: [2, 1] },
    5: { place: [7, 5], trueOdds: [3, 2] },
    6: { place: [7, 6], trueOdds: [6, 5] },
    8: { place: [7, 6], trueOdds: [6, 5] },
    9: { place: [7, 5], trueOdds: [3, 2] },
    10: { place: [9, 5], trueOdds: [2, 1] },
  },
  commission: {
    buy: { rate: 0.05, basis: 'stake', timing: 'win' },
    lay: { rate: 0.05, basis: 'grossProfit', timing: 'win' },
    place: { rate: 0, basis: 'stake', timing: 'win' },
  },
  allTallSmall: { small: 30, all: 155, tall: 30 },
  // Net profit multipliers for individual specialty wagers.
  specialtyPayouts: {
    'hard-4': 7,
    'hard-6': 9,
    'hard-8': 9,
    'hard-10': 7,
    'horn-2': 30,
    'horn-12': 30,
    'horn-3': 15,
    'horn-11': 15,
    'any-seven': 4,
    'any-craps': 7,
  },
  // Shares of one composite stake are equally divided across these components.
  propositionTotals: {
    'horn-2': [2], 'horn-3': [3], 'horn-11': [11], 'horn-12': [12],
    'any-seven': [7], 'any-craps': [2, 3, 12],
  },
  compositePropositions: {
    horn: ['horn-2', 'horn-3', 'horn-11', 'horn-12'],
    'c-and-e': ['any-craps', 'horn-11'],
  },
} as const satisfies { oddsMultiplier: OddsMultiplierSchedule; [key: string]: unknown };
