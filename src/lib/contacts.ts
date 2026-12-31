import type { ContactGoal } from '@/lib/supabase/database.types';
import { DF_REGIONS } from '@/lib/df-regions';

// Alunos novos pelo app (ver migration 034).

export const CONTACT_GOALS: Record<ContactGoal, string> = {
  comecar: 'Começar a treinar',
  emagrecer: 'Emagrecer',
  massa: 'Ganhar massa',
  saude: 'Ter mais disposição',
  desempenho: 'Correr ou competir melhor',
};

/** Pedidos sem resposta negativa que o aluno pode ter ao mesmo tempo. */
export const MAX_REQUESTS = 3;

export const REGIONS_BY_NAME = Object.entries(DF_REGIONS)
  .map(([id, name]) => ({ id: Number(id), name }))
  .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));

/** "cref 12345 g df" vira "012345-G/DF". Nulo quando não dá para entender. */
export function normalizeCref(value: string): string | null {
  const match = value
    .toUpperCase()
    .replace(/CREF\d*(?=[^\d]|$)/, '')
    .replace(/[^0-9A-Z]/g, '')
    .match(/^(\d{4,6})([GP])([A-Z]{2})$/);
  return match ? `${match[1].padStart(6, '0')}-${match[2]}/${match[3]}` : null;
}

/** Celular ou fixo com DDD, só os números, sem o 55. Nulo quando falta algo. */
export function normalizePhone(value: string): string | null {
  let digits = value.replace(/\D/g, '');
  if (digits.length > 11 && digits.startsWith('55')) digits = digits.slice(2);
  return /^[1-9]\d{9,10}$/.test(digits) ? digits : null;
}

/** Onde o personal atende, com a região procurada na frente. */
export function servesLabel(regionIds: number[], online: boolean, first?: number | null): string {
  const ids = first && regionIds.includes(first) ? [first, ...regionIds.filter((id) => id !== first)] : regionIds;
  const shown = ids.slice(0, 3).map((id) => DF_REGIONS[id]);
  if (ids.length > 3) shown.push(`mais ${ids.length - 3}`);
  if (online) shown.push('online');
  const text = shown.length > 1 ? `${shown.slice(0, -1).join(', ')} e ${shown.at(-1)}` : (shown[0] ?? '');
  return text.charAt(0).toUpperCase() + text.slice(1);
}
