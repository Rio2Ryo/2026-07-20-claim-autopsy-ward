import { describe, expect, it } from 'vitest';
import { autopsyClaim, createWard, exportWard, implantEvidence, replayWard, runScenario, sanitizeNeedle, shockWeirdInput } from './ward';

describe('Claim Autopsy Ward simulation', () => {
  it('turns vague claims into higher-proof claims through autopsy and evidence', () => {
    const initial = createWard(720);
    const selected = initial.claims.find((claim) => claim.id === 'emotional')!;
    const autopsied = autopsyClaim(initial, 'emotional');
    const implanted = implantEvidence(autopsied, 'emotional');
    const changed = implanted.claims.find((claim) => claim.id === 'emotional')!;
    expect(changed.autopsied).toBe(true);
    expect(changed.proofPulse).toBeGreaterThan(selected.proofPulse);
    expect(changed.vaguePulse).toBeLessThan(selected.vaguePulse);
    expect(implanted.events[0].id).toMatch(/^implant-/);
  });

  it('sanitizes weird input and preserves it as a visible scar', () => {
    const state = shockWeirdInput(createWard(1), '<img src=x onerror=alert(1)>\n退屈', 'agentic');
    const claim = state.claims.find((item) => item.id === 'agentic')!;
    expect(claim.scar).not.toContain('<');
    expect(claim.scar).not.toContain('>');
    expect(claim.scar).toContain('img src=x');
    expect(state.ghostScars[0]).toContain('img src=x');
  });

  it('replay carries prior evidence as ghost scars instead of resetting empty', () => {
    const scenario = runScenario(33, '同じことを2回押す');
    const replayed = replayWard(scenario);
    expect(replayed.ghostScars.length).toBeGreaterThan(0);
    expect(exportWard(replayed).hiddenRecord[0]).toHaveProperty('position');
  });

  it('sanitizeNeedle falls back for empty hostile strings', () => {
    expect(sanitizeNeedle('<>\n\t')).toBe('無名の違和感');
  });
});
