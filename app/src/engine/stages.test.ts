import { nextStage, stageAt } from './stages';

const h = (hours: number, minutes = 0) => (hours * 60 + minutes) * 60_000;

describe('stages', () => {
  it('has no stage reached before 12 h, and the first one next', () => {
    expect(stageAt(h(8, 38))).toBeUndefined();
    expect(nextStage(h(8, 38))).toEqual({ stage: expect.objectContaining({ key: 'fatBurning' }), inMs: h(3, 22) });
    expect(stageAt(h(11, 59))?.key).toBeUndefined();
  });

  it('reaches a stage exactly at its threshold', () => {
    expect(stageAt(h(12))?.key).toBe('fatBurning');
    expect(nextStage(h(12))?.stage.key).toBe('ketones');
  });

  it('gives the stage reached and the time left before the next one', () => {
    expect(stageAt(h(16, 42))?.key).toBe('fatBurning');
    expect(nextStage(h(16, 42))).toEqual({ stage: expect.objectContaining({ key: 'ketones' }), inMs: h(3, 18) });
    expect(stageAt(h(23, 5))?.key).toBe('ketones');
  });

  it('has no next stage after the last one', () => {
    expect(stageAt(h(5 * 24 + 2))?.key).toBe('growthHormone');
    expect(nextStage(h(5 * 24 + 2))).toBeUndefined();
  });
});
