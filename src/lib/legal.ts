// Quem responde pelo app, nos Termos, na Privacidade e no Cancelamento. Vem de variáveis de
// ambiente porque o repositório é público: nunca escreva CPF ou endereço no código.
// Sem NEXT_PUBLIC_ de propósito: só leia COMPANY em componentes de servidor.
// Se faltar um dado, a página mostra um marcador e avisa que é preliminar. Com todos, o aviso
// some e o app passa a pedir o aceite dos termos. As páginas são geradas no build: mudou a
// variável, publique de novo. Os dados aparecem no site (Decreto 7.962/2013, art. 2º).
const read = (value: string | undefined) => value?.trim() || null;

export const COMPANY: Record<CompanyField, string | null> = {
  nome: read(process.env.LEGAL_NOME),
  documento: read(process.env.LEGAL_DOCUMENTO),
  endereco: read(process.env.LEGAL_ENDERECO),
  email: read(process.env.LEGAL_EMAIL),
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
export const LEGAL_UPDATED_AT = '31 de dezembro de 2026';
