import type { Metadata } from 'next';
import Link from 'next/link';
import { Empresa, LegalPage, LegalSection } from '@/components/legal/legal-page';

export const metadata: Metadata = { title: 'Política de Cancelamento | TreinaPro' };

export default function CancelamentoPage() {
  return (
    <LegalPage title="Política de Cancelamento">
      <LegalSection title="Em resumo">
        <ul>
          <li>Você cancela quando quiser, pelo app, sem multa.</li>
          <li>O plano continua até o fim do mês que já foi pago.</li>
          <li>Desistiu em até 7 dias da primeira contratação? Devolvemos todo o valor.</li>
        </ul>
        <p>Só o personal trainer paga ao TreinaPro. Quem usa o app para treinar não tem assinatura para cancelar.</p>
      </LegalSection>

      <LegalSection title="1. Como cancelar a assinatura">
        <p>
          Entre em <strong>Configurações → Ver planos</strong> e toque em{' '}
          <strong>Gerenciar assinatura / cancelar</strong>. O botão abre a página de cobrança da Stripe, onde você
          confirma o cancelamento. Se não conseguir, escreva para <Empresa campo="email" /> e nós cancelamos.
        </p>
      </LegalSection>

      <LegalSection title="2. Até quando o plano continua ativo">
        <p>
          Depois do cancelamento, você usa o plano até o fim do período já pago e não recebe novas cobranças. Em
          seguida, a conta passa para o plano Grátis.
        </p>
      </LegalSection>

      <LegalSection title="3. Desistência em até 7 dias">
        <p>
          Você pode desistir em até 7 dias corridos depois de contratar um plano pago pela primeira vez e receber todo
          o valor de volta, como prevê o art. 49 do Código de Defesa do Consumidor. Toque em{' '}
          <strong>Pedir reembolso</strong> na tela de planos ou escreva para <Empresa campo="email" />. Não é preciso
          explicar o motivo.
        </p>
        <p>
          <strong>Atenção:</strong> cancelar pela página da Stripe só interrompe a renovação. Para receber o valor de
          volta, faça também o pedido de reembolso.
        </p>
        <p>
          O valor volta pelo mesmo meio de pagamento, e o prazo para aparecer na fatura depende do seu banco. Quando o
          reembolso total é feito, o plano pago termina na hora.
        </p>
      </LegalSection>

      <LegalSection title="4. Depois dos 7 dias">
        <p>
          Não devolvemos o valor proporcional do mês em andamento, porque o plano continua disponível até o fim do
          período. Cobranças duplicadas ou indevidas são devolvidas, e falhas do serviço que deem direito a reembolso
          são tratadas como a lei determina.
        </p>
      </LegalSection>

      <LegalSection title="5. Troca de plano">
        <p>
          Ao passar do Pro para o Premium, você paga só a diferença proporcional aos dias que faltam no mês. Ao passar
          do Premium para o Pro, a diferença vira crédito para as próximas cobranças.
        </p>
      </LegalSection>

      <LegalSection title="6. O que acontece com alunos e dados">
        <p>
          Cancelar a assinatura não apaga a conta. Seus alunos e o histórico são mantidos, mas você não pode adicionar
          outros enquanto estiver acima do limite do Grátis. Sua marca e sua página pública deixam de aparecer e ficam
          guardadas, caso você volte ao Premium.
        </p>
      </LegalSection>

      <LegalSection title="7. Como excluir a conta">
        <ul>
          <li>
            <strong>Personal trainer:</strong> use <strong>Configurações → Excluir minha conta</strong>. A assinatura é
            cancelada na hora, sem esperar o fim do período pago. Os treinos, o histórico, as avaliações e as mensagens
            dos alunos que ainda estão com você também são apagados. Para que eles guardem o histórico, encerre antes o
            acompanhamento na página de cada aluno.
          </li>
          <li>
            <strong>Quem treina:</strong> use <strong>Minha conta → Excluir minha conta</strong>. Seus treinos,
            anamneses, avaliações, fotos, mensagens e sua participação no rank são apagados. Se você tem um personal,
            ele deixa de ver esses dados.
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
