import Link from 'next/link';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ConsentForm } from './consent-form';

/** Consentimento específico e destacado (LGPD, art. 11), pedido antes de coletar dados de saúde. */
export function HealthConsentCard() {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Autorização para usar seus dados de saúde</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm text-muted-foreground">
          Respostas da anamnese, medidas, fotos, lesões e medicamentos são dados sensíveis. Eles serão usados só para
          seu personal avaliar você e montar seus treinos, e ficam visíveis para você e para ele. Você pode retirar a
          autorização quando quiser em <strong className="text-foreground">Conta</strong>.
        </p>
        <ConsentForm
          kind="dados_saude"
          submitLabel="Autorizar e continuar"
          label={
            <>
              Autorizo o TreinaPro e meu personal a tratar meus dados de saúde, medidas e fotos para o acompanhamento dos
              meus treinos, conforme a{' '}
              <Link href="/privacidade" target="_blank" className="underline">
                Política de Privacidade
              </Link>
              .
            </>
          }
        />
      </CardContent>
    </Card>
  );
}
