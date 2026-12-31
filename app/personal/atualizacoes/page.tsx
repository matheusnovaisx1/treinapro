import type { Metadata } from 'next';
import { AppUpdatesPage } from '@/components/nav/app-updates-page';

export const metadata: Metadata = { title: 'Últimas atualizações | TreinaPro' };

export default function PersonalAtualizacoesPage() {
  return <AppUpdatesPage profileHref="/personal/mais" />;
}
