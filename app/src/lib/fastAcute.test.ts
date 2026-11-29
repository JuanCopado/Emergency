import { describe, expect, it } from 'vitest';
import { matchAcuteRegimens, type AcuteRegimenRef } from './fastAcute';

const r = (id: string, group: string, drug: string): AcuteRegimenRef => ({ id, label: id, group, group_label: group, drug, route: null, dose_unit: null });
const catalog = [
  r('anaphylaxis-adult', 'anaphylaxis', 'Adrenalina'), r('anaphylaxis-over12', 'anaphylaxis', 'Adrenalina'),
  r('insulin-dka', 'insulin', 'Insulina soluble/regular'), r('insulin-hhs', 'insulin', 'Insulina soluble/regular'),
  r('status-lorazepam', 'status', 'Lorazepam'), r('status-midazolam', 'status', 'Midazolam'),
  r('reversal-ufh', 'reversal', 'Protamina'), r('reversal-apixaban', 'reversal', 'Andexanet alfa'),
];
const ids = (q: string) => matchAcuteRegimens(q, catalog).map(x => x.id);

describe('FAST acute contract matching', () => {
  it('matches a drug name, an English alias and accents', () => {
    expect(ids('Lorazepam en convulsión')).toEqual(['status-lorazepam']);
    expect(ids('epinephrine IM')).toEqual(['anaphylaxis-adult', 'anaphylaxis-over12']);
    expect(ids('ADRENALINA')).toEqual(['anaphylaxis-adult', 'anaphylaxis-over12']);
  });
  it('maps a clinical situation to its whole contract group', () => {
    expect(ids('cetoacidosis diabética')).toEqual(['insulin-dka', 'insulin-hhs']);
    expect(ids('estatus epiléptico')).toEqual(['status-lorazepam', 'status-midazolam']);
  });
  it('never matches a negated name or a partial word', () => {
    expect(ids('paciente sin adrenalina previa')).toEqual([]);
    expect(ids('no lorazepam')).toEqual([]);
    expect(ids('protaminas')).toEqual([]);
    expect(ids('hhsx')).toEqual([]);
  });
  it('returns nothing for empty or unrelated text', () => {
    expect(ids('')).toEqual([]);
    expect(ids('dolor torácico')).toEqual([]);
  });
});
