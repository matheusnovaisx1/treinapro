import type { Metadata } from 'next';
import Link from 'next/link';
import { Confirmar, Empresa, LegalPage, LegalSection } from '@/components/legal/legal-page';
import { PLAN_TIERS } from '@/lib/plans';
import { formatCurrencyBRL } from '@/lib/utils';

export const metadata: Metadata = { title: 'Termos de Uso — TreinaPro' };

export default function TermosPage() {
  return (
    <LegalPage title="Termos de Uso">
      <LegalSection title="1. Quem somos e o que estes termos cobrem">
        <p>
          O TreinaPro é operado por <Empresa campo="razaoSocial" />, inscrito sob o nº <Empresa campo="cnpj" />,
          com endereço em <Empresa campo="endereco" />. Estes termos valem para o site, o aplicativo e as páginas
          públicas de personal trainers. Ao criar uma conta ou usar o serviço, você concorda com eles e com a{' '}
          <Link href="/privacidade">Política de Privacidade</Link>.
        </p>
      </LegalSection>

      <LegalSection title="2. O que o TreinaPro faz">
        <p>O TreinaPro é uma ferramenta para personal trainers acompanharem seus alunos. Com ele é possível:</p>
        <ul>
          <li>montar treinos, modelos e planos de periodização, com uma biblioteca de exercícios;</li>
          <li>enviar anamneses e solicitar avaliações físicas com medidas e fotos;</li>
          <li>registrar treinos, cargas, duração, esforço percebido e comentários;</li>
          <li>conversar por chat, criar desafios entre alunos e receber lembretes de treino;</li>
          <li>gerar relatório em PDF, aplicar marca própria e publicar uma página do personal.</li>
        </ul>
        <p>
          O TreinaPro não presta serviço de educação física, não emprega nem indica os personal trainers e não
          participa do contrato, do pagamento ou do atendimento combinado entre personal e aluno.
        </p>
      </LegalSection>

      <LegalSection title="3. Contas">
        <ul>
          <li>
            <strong>Personal trainer:</strong> cria a própria conta por e-mail e senha ou pelo Google.
          </li>
          <li>
            <strong>Aluno:</strong> cria a conta por um link de convite enviado pelo personal. O convite vale por 7
            dias e só pode ser usado uma vez.
          </li>
          <li>
            <strong>Idade:</strong> o TreinaPro é destinado a maiores de 18 anos.{' '}
            <Confirmar>
              o app não pergunta a idade no cadastro; se for aceitar menores, será preciso criar um fluxo com
              autorização do responsável
            </Confirmar>
          </li>
        </ul>
        <p>
          Informe dados verdadeiros, mantenha sua senha em segredo e nos avise se suspeitar de uso indevido da sua
          conta.
        </p>
      </LegalSection>

      <LegalSection title="4. Responsabilidades do personal trainer">
        <ul>
          <li>ter a habilitação e o registro profissional (CREF) exigidos para a atividade que exerce;</li>
          <li>avaliar o aluno, prescrever treinos adequados e pedir liberação médica quando necessário;</li>
          <li>
            usar os dados dos alunos apenas para o acompanhamento e manter sigilo sobre eles, inclusive nos
            relatórios que baixar;
          </li>
          <li>convidar somente pessoas que concordaram em usar o serviço;</li>
          <li>ter direito de uso sobre logotipos, textos, vídeos e outros materiais que cadastrar.</li>
        </ul>
        <p>
          <Confirmar>o app não verifica o CREF; esta cláusula apoia-se na declaração do próprio personal</Confirmar>
        </p>
      </LegalSection>

      <LegalSection title="5. Saúde e segurança do aluno">
        <p>
          O TreinaPro não oferece diagnóstico nem substitui médico ou outro profissional de saúde. Os questionários,
          inclusive o PAR-Q, servem para informar o personal e não são uma liberação médica. Responda com
          sinceridade, avise seu personal sobre mudanças na sua saúde e pare o treino e procure atendimento se
          sentir dor no peito, tontura, falta de ar ou outro mal-estar.
        </p>
        <p>O aplicativo não é monitorado para emergências. Em uma emergência no Brasil, ligue para o SAMU (192).</p>
      </LegalSection>

      <LegalSection title="6. Planos, preços e cobrança">
        <ul>
          {PLAN_TIERS.map((plan) => (
            <li key={plan.id}>
              <strong>{plan.name}:</strong> {plan.price === 0 ? 'gratuito' : `${formatCurrencyBRL(plan.price)} por mês`},{' '}
              {plan.studentLimit === null
                ? 'sem limite de alunos'
                : `até ${plan.studentLimit} aluno${plan.studentLimit > 1 ? 's' : ''}`}
              .
            </li>
          ))}
        </ul>
        <p>
          Os planos pagos são contratados pelo personal, cobrados antecipadamente pela Stripe e renovados todo mês
          até o cancelamento. O aluno não paga ao TreinaPro para usar a conta criada por convite.
        </p>
        <p>
          Se a cobrança de renovação falhar, a conta pode voltar ao plano gratuito. Nesse caso, ou após um
          cancelamento, os alunos já cadastrados são mantidos, mas não é possível adicionar outros acima do limite.
        </p>
        <p>
          Mudanças de preço serão avisadas por e-mail com pelo menos 30 dias de antecedência e só valem para as
          renovações seguintes. <Confirmar>prazo de 30 dias; o app ainda não envia esse aviso</Confirmar>
        </p>
        <p>
          Cancelamento, arrependimento e reembolso seguem a{' '}
          <Link href="/cancelamento">Política de Cancelamento</Link>.
        </p>
      </LegalSection>

      <LegalSection title="7. Desafios">
        <p>
          O personal pode criar desafios entre seus alunos ativos, que são incluídos automaticamente. A classificação
          conta os treinos registrados no período e mostra nome, foto e pontuação aos demais participantes. Esses
          desafios não têm taxa de inscrição nem prêmio oferecido pelo TreinaPro. Qualquer competição paga ou com
          premiação terá regulamento próprio.
        </p>
      </LegalSection>

      <LegalSection title="8. Conteúdo e uso permitido">
        <p>
          O conteúdo que você envia continua sendo seu. Você nos autoriza a armazená-lo e exibi-lo apenas para
          prestar o serviço. A marca, o software e o material próprio do TreinaPro não podem ser copiados sem
          autorização. Vídeos de exercícios podem vir do YouTube e seguem os termos daquele serviço.
        </p>
        <p>É proibido:</p>
        <ul>
          <li>acessar ou tentar acessar dados de outras pessoas sem autorização;</li>
          <li>enviar conteúdo ilegal, ofensivo, discriminatório ou imagens de terceiros sem permissão;</li>
          <li>registrar treinos falsos para alterar a classificação de um desafio;</li>
          <li>burlar limites do plano, sobrecarregar o serviço ou copiar dados de forma automatizada.</li>
        </ul>
      </LegalSection>

      <LegalSection title="9. Suspensão e encerramento">
        <p>
          Você pode parar de usar o serviço ou pedir a exclusão da conta quando quiser. Podemos suspender ou encerrar
          contas que descumpram estes termos ou a lei, com aviso do motivo e oportunidade de resposta, salvo quando
          for preciso agir de imediato para proteger pessoas, dados ou o serviço.
        </p>
      </LegalSection>

      <LegalSection title="10. Disponibilidade e responsabilidade">
        <p>
          Trabalhamos para manter o serviço no ar, mas podem ocorrer manutenções, falhas e interrupções de
          fornecedores. Não prometemos resultados físicos ou comerciais. Cada parte responde pelos danos que causar,
          e nada nestes termos exclui direitos ou responsabilidades que a lei não permite afastar, em especial os do
          Código de Defesa do Consumidor.
        </p>
      </LegalSection>

      <LegalSection title="11. Mudanças nestes termos">
        <p>
          Podemos atualizar estes termos. A data no início da página indica a versão em vigor, e mudanças importantes
          serão avisadas no aplicativo ou por e-mail antes de valer. Se não concordar, você pode cancelar e excluir a
          conta.
        </p>
      </LegalSection>

      <LegalSection title="12. Lei aplicável e contato">
        <p>
          Estes termos seguem a lei brasileira. O consumidor pode entrar com ação no foro do seu domicílio. Dúvidas e
          reclamações: <Empresa campo="emailSuporte" />.
        </p>
      </LegalSection>
    </LegalPage>
  );
}
