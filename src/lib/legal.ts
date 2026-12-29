// Dados usados nos Termos de Uso, na Política de Privacidade e na Política de Cancelamento.
// Campo null = ainda não informado: a página mostra um marcador destacado no lugar.
// Depois da revisão de um advogado, mude LEGAL_REVIEWED para true: isso remove o aviso de
// versão preliminar. Os trechos <Confirmar> precisam ser resolvidos no próprio texto.

export const LEGAL_REVIEWED = false;

export const LEGAL_UPDATED_AT = '29 de dezembro de 2026';

export const COMPANY: Record<CompanyField, string | null> = {
  razaoSocial: null,
  cnpj: null,
  endereco: null,
  emailSuporte: null,
  emailPrivacidade: null,
  encarregado: null,
};

export type CompanyField =
  | 'razaoSocial'
  | 'cnpj'
  | 'endereco'
  | 'emailSuporte'
  | 'emailPrivacidade'
  | 'encarregado';

export const COMPANY_LABELS: Record<CompanyField, string> = {
  razaoSocial: 'razão social ou nome do responsável',
  cnpj: 'CNPJ ou CPF',
  endereco: 'endereço completo',
  emailSuporte: 'e-mail de suporte',
  emailPrivacidade: 'e-mail de privacidade',
  encarregado: 'nome do encarregado de dados',
};
