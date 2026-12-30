import type { Metadata } from 'next';

// Prévia do convite no WhatsApp. O nome do personal só aparece com o convite aberto.
export const metadata: Metadata = {
  title: 'Seu personal chamou você para o TreinaPro',
  description: 'Abra o convite, crie sua conta grátis e receba seus treinos no celular.',
  robots: { index: false },
};

export default function ConviteLayout({ children }: { children: React.ReactNode }) {
  return children;
}
