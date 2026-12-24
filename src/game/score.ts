/**
 * Score and city levels. Every rule and number lives here.
 * Chapters tell the story; levels follow the score and make the whole city harder.
 */
export const POINTS = {
  gig: 400,
  story: 1000,
  outing: 350,
  /** per star you were carrying */
  escape: 250,
  cash: 25,
  rupee: 200,
  jump: 300,
  /** most a single trick is worth before the combo */
  trick: 300,
};

/** Levels keep counting past this, but the city stops getting harder. */
export const HARDEST = 10;
export const COMBO_MAX = 5;
export const COMBO_SECS = 6;

/** Score needed to reach a level: 0, 1,000, 3,000, 6,000, 10,000... */
export const startOf = (level: number) => 500 * level * (level - 1);
export function levelFor(score: number) {
  let l = 1;
  while (score >= startOf(l + 1)) l++;
  return l;
}

/** What each level changes. Level 1 is the game exactly as it was. */
export function difficulty(level: number) {
  const t = (Math.min(HARDEST, Math.max(1, level)) - 1) / (HARDEST - 1);
  return {
    /** police speed and cornering */
    police: t * 0.08,
    /** how long and how wide they search */
    search: 1 + t * 0.4,
    /** extra patrol cars at once */
    units: Math.floor(t * 2 + 0.01),
    /** seconds between patrol cars arriving */
    backup: 3 - t * 1.3,
    traffic: 1 + t * 0.4,
    /** job clocks */
    clock: 1 - t * 0.16,
    /** race rivals and pursuers */
    rivals: t * 0.05,
    /** film crew targets */
    stunts: 1 + t * 0.35,
    pay: 1 + t * 0.6,
  };
}

const NEWS = ['', '', 'Busier roads, shorter clocks. Better pay.', 'Police corner harder and rivals drive faster.', 'Back-up arrives sooner.', 'Police search a wider area.', 'An extra patrol car joins every chase.', 'Traffic is thick. Film crews want more.', 'Rivals are close to your pace.', 'The police hardly give up now.', 'As hard as the city gets. Pay is up 60%.'];
export const levelNews = (l: number) => NEWS[l] ?? 'Still standing. Keep the score climbing.';

const KEY = 'last-rupee-best';
export function bestScore() {
  try {
    return Number(localStorage.getItem(KEY)) || 0;
  } catch {
    return 0;
  }
}
export function keepBest(n: number) {
  try {
    if (n > bestScore()) localStorage.setItem(KEY, String(Math.round(n)));
  } catch {
    /* storage blocked */
  }
}
export const points = (n: number) => Math.round(n).toLocaleString('en-IN');
