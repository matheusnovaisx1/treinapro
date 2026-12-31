/**
 * Pix "copia e cola" estático (padrão BR Code do Banco Central): um texto que o aluno
 * cola no app do banco, já com chave, nome e valor. É montado aqui, sem nenhum serviço de
 * pagamento no meio, por isso o app não tem como saber se o dinheiro caiu.
 */
export type PixKeyType = 'cpf' | 'cnpj' | 'telefone' | 'email' | 'aleatoria';

export const PIX_KEY_TYPES: { type: PixKeyType; label: string; placeholder: string; inputMode?: 'numeric' | 'tel' | 'email' }[] = [
  { type: 'telefone', label: 'Celular', placeholder: '(61) 99999-9999', inputMode: 'tel' },
  { type: 'cpf', label: 'CPF', placeholder: '000.000.000-00', inputMode: 'numeric' },
  { type: 'cnpj', label: 'CNPJ', placeholder: '00.000.000/0000-00' },
  { type: 'email', label: 'E-mail', placeholder: 'voce@email.com', inputMode: 'email' },
  { type: 'aleatoria', label: 'Chave aleatória', placeholder: 'Cole a chave do seu banco' },
];

export const PIX_NAME_MAX = 25;
export const PIX_CITY_MAX = 15;

function checkDigit(values: number[], weights: number[]) {
  const rest = values.reduce((sum, v, i) => sum + v * weights[i], 0) % 11;
  return rest < 2 ? 0 : 11 - rest;
}

function validCpf(cpf: string) {
  if (!/^\d{11}$/.test(cpf) || /^(\d)\1+$/.test(cpf)) return false;
  const d = [...cpf].map(Number);
  return (
    checkDigit(d.slice(0, 9), [10, 9, 8, 7, 6, 5, 4, 3, 2]) === d[9] &&
    checkDigit(d.slice(0, 10), [11, 10, 9, 8, 7, 6, 5, 4, 3, 2]) === d[10]
  );
}

// Desde julho de 2026 os 12 primeiros caracteres do CNPJ podem ter letras.
function validCnpj(cnpj: string) {
  if (!/^[0-9A-Z]{12}\d{2}$/.test(cnpj) || /^(\d)\1+$/.test(cnpj)) return false;
  const v = [...cnpj].map((c) => c.charCodeAt(0) - 48);
  const weights = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  return checkDigit(v.slice(0, 12), weights.slice(1)) === v[12] && checkDigit(v.slice(0, 13), weights) === v[13];
}

/** A chave do jeito que o Pix guarda, ou null se não for válida para o tipo. */
export function normalizePixKey(type: PixKeyType, raw: string): string | null {
  const text = raw.trim();
  switch (type) {
    case 'cpf': {
      const cpf = text.replace(/\D/g, '');
      return validCpf(cpf) ? cpf : null;
    }
    case 'cnpj': {
      const cnpj = text.replace(/[^0-9a-z]/gi, '').toUpperCase();
      return validCnpj(cnpj) ? cnpj : null;
    }
    case 'telefone': {
      const digits = text.replace(/\D/g, '');
      const local = digits.length >= 12 && digits.startsWith('55') ? digits.slice(2) : digits;
      return /^[1-9]{2}(9\d{8}|[2-5]\d{7})$/.test(local) ? `+55${local}` : null;
    }
    case 'email': {
      const email = text.toLowerCase();
      return email.length <= 77 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : null;
    }
    case 'aleatoria': {
      const key = text.toLowerCase();
      return /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(key) ? key : null;
    }
  }
}

/** Sem acentos nem símbolos: alguns bancos recusam o código com eles. */
export function pixText(text: string, max: number) {
  return text
    .normalize('NFD')
    .replace(/[^\x20-\x7e]/g, '')
    .replace(/[^a-zA-Z0-9 .-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max)
    .trim();
}

/** CRC16-CCITT (0x1021, começando em 0xFFFF), que fecha o código. */
export function crc16(text: string) {
  let crc = 0xffff;
  for (const char of text) {
    crc ^= char.charCodeAt(0) << 8;
    for (let i = 0; i < 8; i++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

const field = (id: string, value: string) => id + String(value.length).padStart(2, '0') + value;

export function pixCode({ key, name, city, cents }: { key: string; name: string; city: string; cents: number }) {
  const body =
    field('00', '01') +
    field('26', field('00', 'br.gov.bcb.pix') + field('01', key)) +
    field('52', '0000') +
    field('53', '986') +
    field('54', (cents / 100).toFixed(2)) +
    field('58', 'BR') +
    field('59', pixText(name, PIX_NAME_MAX)) +
    field('60', pixText(city, PIX_CITY_MAX)) +
    field('62', field('05', '***')) +
    '6304';
  return body + crc16(body);
}
