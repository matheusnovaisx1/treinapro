import { describe, expect, it } from 'vitest';
import { crc16, normalizePixKey, pixCode, pixText } from './pix';

describe('pixCode', () => {
  it('fecha com o CRC do padrão', () => {
    expect(crc16('123456789')).toBe('29B1');
    // Exemplo do Manual de Padrões para Iniciação do Pix (Banco Central).
    const manual =
      '00020126580014br.gov.bcb.pix0136123e4567-e12b-12d1-a456-4266554400005204000053039865802BR5913Fulano de Tal6008BRASILIA62070503***6304';
    expect(crc16(manual)).toBe('1D3D');
  });

  it('monta o código com chave, valor, nome e cidade', () => {
    const code = pixCode({ key: '123e4567-e12b-12d1-a456-426655440000', name: 'Fulano de Tal', city: 'BRASILIA', cents: 20050 });
    expect(code).toMatch(
      /^00020126580014br\.gov\.bcb\.pix0136123e4567-e12b-12d1-a456-42665544000052040000530398654062\d{2}\.505802BR5913Fulano de Tal6008BRASILIA62070503\*\*\*6304[0-9A-F]{4}$/
    );
    expect(code.slice(-4)).toBe(crc16(code.slice(0, -4)));
  });

  it('tira acentos e corta nome e cidade', () => {
    expect(pixText('João da Conceição & Araújo Santos', 25)).toBe('Joao da Conceicao Araujo');
    expect(pixText('São Sebastião do Paraíso', 15)).toBe('Sao Sebastiao d');
  });
});

describe('normalizePixKey', () => {
  it('aceita a chave digitada de vários jeitos', () => {
    expect(normalizePixKey('telefone', '(61) 99876-5432')).toBe('+5561998765432');
    expect(normalizePixKey('telefone', '+55 61 99876-5432')).toBe('+5561998765432');
    expect(normalizePixKey('telefone', '(55) 99876-5432')).toBe('+5555998765432');
    expect(normalizePixKey('cpf', '529.982.247-25')).toBe('52998224725');
    expect(normalizePixKey('cnpj', '11.222.333/0001-81')).toBe('11222333000181');
    expect(normalizePixKey('cnpj', '12.abc.345/01de-35')).toBe('12ABC34501DE35');
    expect(normalizePixKey('email', ' Voce@Email.com ')).toBe('voce@email.com');
    expect(normalizePixKey('aleatoria', '123E4567-e12b-12d1-a456-426655440000')).toBe('123e4567-e12b-12d1-a456-426655440000');
  });

  it('recusa o que está errado', () => {
    expect(normalizePixKey('cpf', '529.982.247-24')).toBeNull();
    expect(normalizePixKey('cpf', '111.111.111-11')).toBeNull();
    expect(normalizePixKey('cnpj', '11.222.333/0001-80')).toBeNull();
    expect(normalizePixKey('telefone', '99876-5432')).toBeNull();
    expect(normalizePixKey('email', 'voce@')).toBeNull();
    expect(normalizePixKey('aleatoria', 'abc')).toBeNull();
  });
});
