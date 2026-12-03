export const HOUR_MS = 3_600_000;

/** What the body reaches after some hours of fasting, with the study that measured it (design.md, D5). */
export type Stage = { key: 'fatBurning' | 'ketones' | 'liverGlycogen' | 'growthHormone'; afterMs: number; source: string };

export const STAGES: Stage[] = [
  { key: 'fatBurning', afterMs: 12 * HOUR_MS, source: 'Anton et al., Obesity, 2018 (doi:10.1002/oby.22065)' },
  { key: 'ketones', afterMs: 20 * HOUR_MS, source: 'Halberg et al., J Appl Physiol, 2005 (doi:10.1152/japplphysiol.00683.2005)' },
  { key: 'liverGlycogen', afterMs: 24 * HOUR_MS, source: 'Rothman et al., Science, 1991 (doi:10.1126/science.1948033)' },
  { key: 'growthHormone', afterMs: 120 * HOUR_MS, source: 'Ho et al., J Clin Invest, 1988 (doi:10.1172/JCI113450)' },
];

/** The last stage reached after fasting `elapsedMs`, if any. */
export const stageAt = (elapsedMs: number) => STAGES.filter((s) => s.afterMs <= elapsedMs).at(-1);

/** The next stage and the time left to reach it, if any. */
export function nextStage(elapsedMs: number): { stage: Stage; inMs: number } | undefined {
  const stage = STAGES.find((s) => s.afterMs > elapsedMs);
  return stage && { stage, inMs: stage.afterMs - elapsedMs };
}
