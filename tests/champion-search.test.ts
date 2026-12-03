import { describe, expect, it } from 'vitest';
import { searchChampions } from '../src/lib/championSearch';
import { CHAMPIONS } from '../src/lib/datasets';

describe('searchChampions', () => {
  it('returns the full roster when query is empty and respects optional limit', () => {
    const full = searchChampions(CHAMPIONS, '');
    expect(full.length).toBe(CHAMPIONS.length);
    expect(full.length).toBeGreaterThan(150);

    const limited = searchChampions(CHAMPIONS, '', 8);
    expect(limited).toHaveLength(8);
  });

  it('matches aliases and normalized names', () => {
    const asol = searchChampions(CHAMPIONS, 'asol');
    expect(asol[0]?.id).toBe('AurelionSol');

    const tf = searchChampions(CHAMPIONS, 'tf');
    expect(tf[0]?.id).toBe('TwistedFate');

    const ksante = searchChampions(CHAMPIONS, "k'sante");
    expect(ksante[0]?.id).toBe('KSante');
  });
});
