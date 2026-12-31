import type { Metadata } from 'next';
import Link from 'next/link';
import { Empresa, LegalPage, LegalSection } from '@/components/legal/legal-page';
import { PLAN_TIERS } from '@/lib/plans';
import { RANK_RULES } from '@/lib/rank';
import { formatCurrencyBRL } from '@/lib/utils';

export const metadata: Metadata = { title: 'Termos de Uso | TreinaPro' };

export default function TermosPage() {
  return (
    <LegalPage title="Termos de Uso">
      <LegalSection title="1. Quem somos e o que estes termos cobrem">
        <p>
          O TreinaPro é operado por <Empresa campo="nome" />, <Empresa campo="documento" />, com endereço em{' '}
          <Empresa campo="endereco" />. Estes termos valem para o site, o aplicativo e as páginas públicas de personal
          trainers. O uso dos seus dados está explicado na <Link href="/privacidade">Política de Privacidade</Link>.
        </p>
      </LegalSection>

      <LegalSection title="2. O que o TreinaPro faz">
        <ul>
          <li>
            <strong>Para quem treina:</strong> treinos prontos, montados por você, importados de outro aplicativo ou
            enviados pelo seu personal; registro de cargas e séries; sequência de dias; resumo do mês; rank do Distrito
            Federal, amigos, grupos e medalhas.
          </li>
          <li>
            <strong>Para o personal trainer:</strong> montagem de treinos e modelos, anamnese, avaliação física com
            medidas e fotos, gráficos de evolução, chat, agenda de aulas, controle de
            mensalidades, desafios entre alunos e busca para receber alunos novos. O plano Premium inclui marca própria,
            página pública e relatório em PDF.
          </li>
        </ul>
        <p>
          O TreinaPro não presta serviço de educação física, não emprega os personal trainers, não garante a qualidade do
          trabalho deles e não participa do contrato, do pagamento ou do atendimento combinado entre personal e aluno.
        </p>
      </LegalSection>

      <LegalSection title="3. Contas">
        <ul>
          <li>Você cria a conta com e-mail e senha ou pelo Google, como personal ou para treinar.</li>
          <li>
            Quem treina pode usar o app sem personal. Para ter um, precisa abrir o link de convite dele e
            aceitar.
          </li>
          <li>O TreinaPro é destinado a maiores de 18 anos. Ao aceitar estes termos, você declara ter essa idade.</li>
        </ul>
        <p>
          Informe dados verdadeiros, mantenha sua senha em segredo e nos avise se suspeitar de uso indevido da sua
          conta.
        </p>
      </LegalSection>

      <LegalSection title="4. Vínculo entre personal e aluno">
        <p>
          O aluno e o personal podem encerrar o vínculo quando quiserem, e o aluno pode trocar de personal aceitando
          outro convite. Quando o vínculo termina:
        </p>
        <ul>
          <li>os treinos, o histórico e as avaliações continuam com o aluno;</li>
          <li>o personal deixa de ver os dados do aluno, e as anotações que fez sobre ele são apagadas;</li>
          <li>o chat entre os dois fecha, e o aluno sai dos desafios em andamento daquele personal;</li>
          <li>as aulas futuras marcadas na agenda são apagadas;</li>
          <li>
            a cobrança de mensalidades para. O que já venceu, foi pago ou avisado continua na lista daquele personal e some
            para o aluno;
          </li>
          <li>um novo personal passa a ver as anamneses, medidas e fotos que já estavam na conta do aluno.</li>
        </ul>
      </LegalSection>

      <LegalSection title="5. Busca de personal">
        <ul>
          <li>
            O personal pode aparecer na busca do app, e quem treina sem personal pode pedir contato e conversar com ele por
            aqui antes de fechar.
          </li>
          <li>
            Sem procurar por um nome, a lista mostra primeiro quem tem a melhor média de avaliações. A ordem dos demais
            muda a cada dia. Ninguém paga para aparecer antes, e a posição não é uma recomendação nossa.
          </li>
          <li>
            Só alunos ativos do personal podem dar nota, de 1 a 5 estrelas. A média aparece a partir de 3 avaliações. É
            proibido combinar, comprar ou pressionar por notas.
          </li>
          <li>
            <strong>O TreinaPro só apresenta as pessoas.</strong> O CREF é informado pelo personal e o app não confere.
            Confira o registro no conselho antes de fechar.
          </li>
          <li>
            Preço, horários, local e forma das aulas são combinados entre personal e aluno, e o serviço é responsabilidade
            do personal.
          </li>
          <li>O personal só pode usar os dados do pedido e da conversa para responder àquela pessoa.</li>
        </ul>
      </LegalSection>

      <LegalSection title="6. Responsabilidades do personal trainer">
        <ul>
          <li>
            ter a habilitação e o registro profissional (CREF) exigidos para a atividade que exerce. O TreinaPro não
            confere esse registro;
          </li>
          <li>avaliar o aluno, prescrever treinos adequados e pedir liberação médica quando necessário;</li>
          <li>
            usar os dados dos alunos apenas para o acompanhamento e manter sigilo sobre eles, inclusive nos relatórios
            que baixar;
          </li>
          <li>convidar somente pessoas que concordaram em usar o serviço;</li>
          <li>ter direito de uso sobre logotipos, textos, vídeos e treinos que cadastrar ou importar.</li>
        </ul>
      </LegalSection>

      <LegalSection title="7. Saúde e segurança">
        <p>
          O TreinaPro não oferece diagnóstico nem substitui médico, personal trainer ou outro profissional de saúde. Os
          treinos prontos são gerais e não levam em conta a sua condição de saúde. Se você não treina há muito tempo,
          está grávida, tem alguma doença ou sente dor, procure um médico antes de começar.
        </p>
        <p>
          Os questionários, inclusive o PAR-Q, servem para informar o personal e não são uma liberação médica. Responda
          com sinceridade. Pare o treino e procure atendimento se sentir dor no peito, tontura, falta de ar ou outro
          mal-estar.
        </p>
        <p>
          <strong>Ninguém acompanha o aplicativo para emergências.</strong> Em uma emergência no Brasil, ligue para o
          SAMU (192).
        </p>
      </LegalSection>

      <LegalSection title="8. Planos, preços e cobrança">
        <p>Quem usa o app para treinar não paga nada ao TreinaPro. Os planos são para o personal trainer:</p>
        <ul>
          {PLAN_TIERS.map((plan) => (
            <li key={plan.id}>
              <strong>{plan.name}</strong> ({plan.price === 0 ? 'gratuito' : `${formatCurrencyBRL(plan.price)} por mês`}
              ): {plan.features.join('; ')}.
            </li>
          ))}
        </ul>
        <ul>
          <li>
            Os planos pagos são cobrados no início de cada mês de uso, pela Stripe, e{' '}
            <strong>renovam automaticamente até você cancelar</strong>.
          </li>
          <li>
            Se a cobrança da renovação falhar, avisamos no app e tentamos de novo. O plano continua ativo enquanto isso.
            Se nenhuma tentativa der certo, a assinatura é cancelada e a conta passa para o plano Grátis.
          </li>
          <li>
            Se você receber o reembolso total da última cobrança ou contestar o pagamento no cartão, a assinatura
            termina na hora.
          </li>
          <li>
            Ao voltar para o Grátis, os alunos já cadastrados são mantidos, mas não é possível adicionar outros acima do
            limite.
          </li>
          <li>
            Mudanças de preço são avisadas por e-mail ou no aplicativo com pelo menos 30 dias de antecedência e só valem
            para as renovações seguintes.
          </li>
        </ul>
        <p>
          <strong>Mensalidade do personal:</strong> é um acordo entre personal e aluno. O Pix vai direto do aluno para a
          conta do personal. O TreinaPro só organiza valores, vencimentos e lembretes: não recebe esse dinheiro, não cobra
          taxa e não confere se o pagamento foi feito. Quem confirma é o personal, e reembolsos são tratados com ele.
          Confira o nome de quem recebe antes de pagar.
        </p>
        <p>
          Cancelamento, desistência em 7 dias e reembolso seguem a{' '}
          <Link href="/cancelamento">Política de Cancelamento</Link>.
        </p>
      </LegalSection>

      <LegalSection title="9. Rank, grupos e desafios">
        <ul>
          <li>
            <strong>Tudo é gratuito e sem prêmio.</strong> Não há taxa de inscrição, sorteio nem premiação em dinheiro
            ou produtos. Medalhas e posições são só um reconhecimento dentro do app.
          </li>
          <li>
            Participar do rank é opcional. Você escolhe um apelido e a região onde mora, e pode sair quando quiser, o que
            apaga seus pontos e medalhas.
          </li>
          <li>
            Um dia pontua a partir de {RANK_RULES.minMinutes} minutos de treino, e contam os{' '}
            {RANK_RULES.bestDaysPerWeek} melhores dias da semana. Treino digitado, quando liberado, aparece com a marca
            “manual” e não vale medalha.
          </li>
          <li>
            Nos grupos só entra quem recebe um convite ou o link e aceita. Quem administra o grupo pode remover
            participantes e escolher outros administradores.
          </li>
          <li>
            A medalha de indicação vale quando alguém cria uma conta nova para treinar pelo seu link e treina em 3 dias
            diferentes. É uma por mês e não vale dinheiro nem desconto.
          </li>
          <li>
            O personal pode criar desafios entre seus alunos, que são incluídos automaticamente. A classificação conta
            os treinos registrados no período.
          </li>
          <li>
            Uma foto denunciada por três pessoas some do rank até ser conferida por nós. Podemos mantê-la ou apagá-la.
          </li>
          <li>
            Podemos corrigir pontos errados, ajustar a pontuação e retirar do rank quem registrar treinos falsos ou usar
            apelido ou foto ofensivos ou de outra pessoa.
          </li>
        </ul>
        <p>Treine no seu ritmo: nenhum ponto vale uma lesão.</p>
      </LegalSection>

      <LegalSection title="10. Conteúdo e uso permitido">
        <p>
          O conteúdo que você envia continua sendo seu. Você nos autoriza a armazená-lo e exibi-lo apenas para prestar
          o serviço. A marca, o software e o material próprio do TreinaPro não podem ser copiados sem autorização.
          Vídeos do YouTube seguem os termos daquele serviço.
        </p>
        <p>É proibido:</p>
        <ul>
          <li>acessar ou tentar acessar dados de outras pessoas sem autorização;</li>
          <li>enviar conteúdo ilegal, ofensivo, discriminatório ou imagens de terceiros sem permissão;</li>
          <li>registrar treinos falsos;</li>
          <li>burlar limites do plano, sobrecarregar o serviço ou copiar dados de forma automatizada.</li>
        </ul>
        <p>
          Viu algo assim no app? Escreva para <Empresa campo="email" />.
        </p>
      </LegalSection>

      <LegalSection title="11. Suspensão e encerramento">
        <p>
          Você pode excluir a conta quando quiser, pelo próprio app. Podemos suspender ou encerrar contas que descumpram
          estes termos ou a lei, com aviso do motivo e oportunidade de resposta, salvo quando for preciso agir de
          imediato para proteger pessoas, dados ou o serviço.
        </p>
      </LegalSection>

      <LegalSection title="12. Disponibilidade e responsabilidade">
        <p>
          Trabalhamos para manter o serviço no ar, mas podem ocorrer manutenções, falhas e interrupções de fornecedores.
          Não prometemos resultados físicos ou comerciais. Cada parte responde pelos danos que causar, e nada nestes
          termos exclui direitos ou responsabilidades que a lei não permite afastar, em especial os do Código de Defesa
          do Consumidor.
        </p>
      </LegalSection>

      <LegalSection title="13. Mudanças nestes termos">
        <p>
          A data no início da página indica a versão em vigor. Quando houver uma mudança importante, o app pedirá um
          novo aceite. Se não concordar, você pode cancelar a assinatura e excluir a conta.
        </p>
      </LegalSection>

      <LegalSection title="14. Lei aplicável e contato">
        <p>
          Estes termos seguem a lei brasileira. O consumidor pode entrar com ação no foro do seu domicílio. Dúvidas e
          reclamações: <Empresa campo="email" />. Respondemos em até 5 dias.
        </p>
      </LegalSection>
    </LegalPage>
  );
}
