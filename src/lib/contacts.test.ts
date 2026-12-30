import { describe, expect, it } from 'vitest';
import { normalizeCref, normalizePhone, REGIONS_BY_NAME, servesLabel } from './contacts';

describe('normalizeCref', () => {
  it('aceita as formas comuns de escrever', () => {
    for (const v of ['012345-G/DF', 'cref 12345-g/df', 'CREF7 012345-G/DF', '012345 G DF', 'CREF: 012345-G/DF']) {
      expect(normalizeCref(v)).toBe('012345-G/DF');
    }
  });
  it('recusa o que não é um registro', () => {
    for (const v of ['', '123', '012345', '012345-X/DF', 'não tenho']) expect(normalizeCref(v)).toBeNull();
  });
});

describe('normalizePhone', () => {
  it('fica só com DDD e número', () => {
    expect(normalizePhone('(61) 98888-7777')).toBe('61988887777');
    expect(normalizePhone('+55 61 98888-7777')).toBe('61988887777');
  });
  it('recusa número sem DDD', () => {
    expect(normalizePhone('98888-7777')).toBeNull();
    expect(normalizePhone('')).toBeNull();
  });
});

describe('servesLabel', () => {
  it('põe a região procurada na frente e resume as demais', () => {
    expect(servesLabel([2, 3, 9, 10], true, 9)).toBe('Ceilândia, Gama, Taguatinga, mais 1 e online');
  });
  it('funciona só com online ou só com uma região', () => {
    expect(servesLabel([], true)).toBe('Online');
    expect(servesLabel([20], false)).toBe('Águas Claras');
  });
});

it('lista as 35 regiões', () => expect(REGIONS_BY_NAME).toHaveLength(35));
