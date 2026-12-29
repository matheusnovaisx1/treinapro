import type { Metadata } from 'next';
import Link from 'next/link';
import { Confirmar, Empresa, LegalPage, LegalSection } from '@/components/legal/legal-page';

export const metadata: Metadata = { title: 'Política de Cancelamento — TreinaPro' };

export default function CancelamentoPage() {
  return (
    <LegalPage title="Política de Cancelamento">
      <LegalSection title="1. Como cancelar a assinatura">
        <p>
          Entre em <strong>Configurações → Plano</strong> e toque em{' '}
          <strong>Gerenciar assinatura / cancelar</strong>. O botão abre o portal de cobrança da Stripe, onde você
          confirma o cancelamento. Não há multa nem fidelidade. Se não conseguir acessar o portal, escreva para{' '}
          <Empresa campo="emailSuporte" />.
        </p>
      </LegalSection>

      <LegalSection title="2. Até quando o plano continua ativo">
        <p>
          Depois do cancelamento, você mantém o plano pago até o fim do período já pago e não recebe novas cobranças.
          Em seguida, a conta volta ao plano gratuito.{' '}
          <Confirmar>o portal da Stripe precisa estar configurado para cancelar no fim do período</Confirmar>
        </p>
      </LegalSection>

      <LegalSection title="3. Arrependimento em até 7 dias">
        <p>
          Você pode desistir em até 7 dias corridos após contratar um plano pago pela primeira vez e receber de volta
          todo o valor pago, como prevê o art. 49 do Código de Defesa do Consumidor. Peça pelo e-mail{' '}
          <Empresa campo="emailSuporte" />, sem precisar explicar o motivo. Cancelar só pelo portal interrompe a
          renovação, mas não gera o reembolso automaticamente.
        </p>
        <p>
          O reembolso é feito no mesmo meio de pagamento, e o prazo para aparecer na fatura depende do banco.{' '}
          <Confirmar>quem recebe os pedidos e faz o reembolso na Stripe</Confirmar>
        </p>
      </LegalSection>

      <LegalSection title="4. Outros reembolsos">
        <p>
          Após os 7 dias, não devolvemos o valor proporcional do mês em andamento, porque o plano continua disponível
          até o fim do período. Cobranças duplicadas ou indevidas e falhas do serviço que deem direito a reembolso
          serão corrigidas conforme a lei. <Confirmar>regra de não devolver valor proporcional</Confirmar>
        </p>
      </LegalSection>

      <LegalSection title="5. O que acontece com alunos e dados">
        <p>
          Cancelar a assinatura não apaga a conta. Os alunos já cadastrados e o histórico são mantidos, mas você não
          poderá adicionar alunos enquanto estiver acima do limite do plano gratuito.
        </p>
      </LegalSection>

      <LegalSection title="6. Como excluir a conta">
        <ul>
          <li>
            <strong>Personal trainer:</strong> use <strong>Configurações → Excluir minha conta</strong>. A assinatura é
            cancelada na hora, sem aguardar o fim do período pago, e os treinos, avaliações e mensagens dos seus alunos
            também são apagados. Avise seus alunos e baixe os relatórios de que precisar antes.
          </li>
          <li>
            <strong>Aluno:</strong> use <strong>Conta → Excluir minha conta</strong>. Seus treinos, anamneses, avaliações,
            fotos e mensagens são apagados, e seu personal, se houver, deixa de vê-los.
          </li>
        </ul>
        <p>
          A exclusão não pode ser desfeita. Prazos e exceções estão na{' '}
          <Link href="/privacidade">Política de Privacidade</Link>.
        </p>
      </LegalSection>
    </LegalPage>
  );
}
