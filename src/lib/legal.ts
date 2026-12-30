// Dados usados nos Termos de Uso, na Política de Privacidade e na Política de Cancelamento.
// null = ainda não informado: a página mostra um marcador no lugar e avisa que é uma versão
// preliminar. Com todos preenchidos, o aviso some e o app passa a pedir o aceite dos termos.
// Estes dados ficam públicos no site (Decreto 7.962/2013, art. 2º).
export const COMPANY: Record<CompanyField, string | null> = {
  nome: null,
  documento: null,
  endereco: null,
  email: null,
};

export type CompanyField = 'nome' | 'documento' | 'endereco' | 'email';

export const COMPANY_LABELS: Record<CompanyField, string> = {
  nome: 'razão social ou nome completo',
  documento: 'CNPJ ou CPF',
  endereco: 'endereço completo',
  email: 'e-mail de atendimento',
};

/** Os textos podem ser aceitos? Ninguém deve aceitar um termo sem saber quem é a outra parte. */
export function legalReady(company: Record<CompanyField, string | null> = COMPANY): boolean {
  return Object.values(company).every(Boolean);
}

/** Mudou os textos? Mude esta data e, se a mudança for importante, CONSENT_VERSIONS.termos em consents.ts. */
export const LEGAL_UPDATED_AT = '30 de dezembro de 2026';
