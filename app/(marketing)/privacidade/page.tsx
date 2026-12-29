import type { Metadata } from 'next';
import Link from 'next/link';
import { Confirmar, Empresa, LegalPage, LegalSection } from '@/components/legal/legal-page';

export const metadata: Metadata = { title: 'Política de Privacidade — TreinaPro' };

export default function PrivacidadePage() {
  return (
    <LegalPage title="Política de Privacidade">
      <LegalSection title="1. Quem cuida dos seus dados">
        <p>
          O TreinaPro é operado por <Empresa campo="razaoSocial" />, nº <Empresa campo="cnpj" />. Esta política
          explica como tratamos dados pessoais conforme a Lei Geral de Proteção de Dados (LGPD, Lei nº 13.709/2018).
        </p>
        <ul>
          <li>
            <strong>Dados de conta, cobrança e funcionamento do serviço:</strong> o TreinaPro é o controlador, ou
            seja, decide como e por que são usados.
          </li>
          <li>
            <strong>Dados do acompanhamento do aluno</strong> (anamnese, avaliações, treinos e anotações): o personal
            trainer é o controlador, e o TreinaPro os trata em nome dele.
          </li>
        </ul>
        <p>
          <Confirmar>essa divisão de papéis entre TreinaPro e personal deve ser validada pelo advogado</Confirmar>
        </p>
      </LegalSection>

      <LegalSection title="2. Quais dados tratamos">
        <ul>
          <li>
            <strong>Cadastro:</strong> nome, e-mail, senha (guardada de forma cifrada pelo serviço de autenticação) e,
            se informado, telefone. No login com Google, recebemos nome, e-mail e foto do perfil.
          </li>
          <li>
            <strong>Saúde e corpo do aluno (dados sensíveis):</strong> respostas da anamnese, peso, percentual de
            gordura, outras medidas, fotos de avaliação, lesões, restrições, medicamentos e anotações do personal.
          </li>
          <li>
            <strong>Treino:</strong> objetivo, experiência, treinos, datas, cargas, duração, esforço percebido,
            comentários e desafios.
          </li>
          <li>
            <strong>Mensagens:</strong> textos do chat, data de envio e de leitura.
          </li>
          <li>
            <strong>Página e marca do personal:</strong> nome, foto, biografia, telefone, cor, logotipo e endereço da
            página.
          </li>
          <li>
            <strong>Assinatura:</strong> plano e identificadores do cliente e da assinatura na Stripe. Os dados do
            cartão são informados diretamente à Stripe e não passam pelos nossos servidores.
          </li>
          <li>
            <strong>Consentimentos:</strong> o que você aceitou ou retirou, com versão do texto e data.
          </li>
          <li>
            <strong>Notificações:</strong> se você ativar os lembretes, o endereço e as chaves de inscrição do
            navegador.
          </li>
          <li>
            <strong>Dados técnicos:</strong> endereço IP, data e hora de acesso e informações do navegador, registrados
            pelos serviços de hospedagem e autenticação.
          </li>
        </ul>
        <p>
          O TreinaPro não coleta localização por GPS. Dados do app Saúde do iPhone, inclusive os registrados por
          relógio, só serão lidos se você entrar no rank por região e ligar essa opção, como explica a seção 4.
        </p>
      </LegalSection>

      <LegalSection title="3. Para que usamos e com qual base legal">
        <ul>
          <li>
            <strong>Criar a conta, prestar o serviço e cobrar a assinatura:</strong> execução do contrato.
          </li>
          <li>
            <strong>Dados de saúde, medidas e fotos:</strong> consentimento específico e destacado do aluno,
            pedido no aplicativo antes da anamnese e do envio de avaliações. O aluno pode retirá-lo em{' '}
            <strong>Conta</strong>.
          </li>
          <li>
            <strong>Lembretes e avisos de desafio:</strong> consentimento, dado ao ativar as notificações. Você pode
            desativá-las nas configurações do navegador ou do aparelho.
          </li>
          <li>
            <strong>Segurança e prevenção de abusos:</strong> legítimo interesse e cumprimento de obrigação legal.
          </li>
          <li>
            <strong>Registros fiscais e de acesso:</strong> cumprimento de obrigação legal.
          </li>
        </ul>
        <p>Não vendemos seus dados e não usamos dados de saúde para publicidade.</p>
      </LegalSection>

      <LegalSection title="4. Quem pode ver os dados">
        <ul>
          <li>
            <strong>Seu personal trainer</strong> vê seus dados de cadastro, anamnese, avaliações, treinos e as
            mensagens trocadas com você, e pode baixar um relatório em PDF.
          </li>
          <li>
            <strong>Participantes do mesmo desafio</strong> veem nome, foto e número de treinos no período.
          </li>
          <li>
            <strong>Qualquer pessoa na internet</strong> vê a página pública do personal, se ele a ativar. Logotipos
            também ficam em endereço público. Fotos de avaliação ficam em área privada e são abertas por links
            temporários.
          </li>
          <li>
            <strong>Quem você escolher</strong>, quando você compartilha a imagem de um treino ou abre uma conversa no
            WhatsApp.
          </li>
          <li>
            <strong>Autoridades</strong>, quando a lei ou uma ordem válida exigir.
          </li>
        </ul>
        <p>
          <strong>Rank por região:</strong> quando estiver disponível, a participação será opcional e dependerá do seu
          consentimento. Quem entrar informará a região onde mora e um apelido, e concordará em mostrar aos outros
          usuários o apelido, a região, os pontos, os dias e os minutos de treino. Não usaremos GPS. Regiões com menos
          de 5 participantes no mês não serão divulgadas. Ao sair do rank, esses dados serão apagados.{' '}
          <Confirmar>conferir este parágrafo e o próximo com a versão final do rank antes de lançá-lo</Confirmar>
        </p>
        <p>
          <strong>App Saúde do iPhone, usado só no rank:</strong> se você ligar essa opção, o aplicativo lerá seus
          passos, seus treinos e a existência de medições de batimentos, para confirmar que a atividade aconteceu. Ao
          nosso servidor chegarão só o tipo (aeróbico ou musculação), o início e o fim de cada atividade. Os valores de
          passos e batimentos não sairão do aparelho. Esses são dados de saúde e não serão usados para publicidade.
          Você poderá retirar a permissão nos Ajustes do iPhone.
        </p>
      </LegalSection>

      <LegalSection title="5. Fornecedores e transferência internacional">
        <ul>
          <li>
            <strong>Supabase:</strong> banco de dados, login, arquivos e chat.
          </li>
          <li>
            <strong>Vercel:</strong> hospedagem do site e do aplicativo.
          </li>
          <li>
            <strong>Stripe:</strong> pagamento e gestão da assinatura.
          </li>
          <li>
            <strong>Google:</strong> login com Google, quando usado, e imagens e vídeos de exercícios do YouTube.
          </li>
          <li>
            <strong>Serviço de notificações do seu navegador</strong> (como Google, Apple ou Mozilla): entrega dos
            lembretes.
          </li>
        </ul>
        <p>
          Esses fornecedores podem tratar dados fora do Brasil, inclusive nos Estados Unidos. Nesses casos, a
          transferência deve seguir os mecanismos previstos na LGPD e na Resolução CD/ANPD nº 19/2024, como cláusulas
          contratuais padrão.{' '}
          <Confirmar>região em que o banco do Supabase está hospedado e contratos de dados com cada fornecedor</Confirmar>
        </p>
      </LegalSection>

      <LegalSection title="6. Cookies e armazenamento no aparelho">
        <p>
          Usamos cookies necessários para manter você conectado. Também guardamos no aparelho preferências como tema,
          som, menu recolhido e comemorações já exibidas. O TreinaPro não usa hoje cookies de publicidade nem
          ferramentas de análise de audiência. A Stripe e o Google podem usar cookies próprios nas páginas deles.
        </p>
      </LegalSection>

      <LegalSection title="7. Por quanto tempo guardamos">
        <ul>
          <li>
            <strong>Conta e acompanhamento:</strong> enquanto a conta existir. Cancelar a assinatura não apaga os
            dados.
          </li>
          <li>
            <strong>Após a exclusão da conta:</strong> apagamos os dados vinculados, inclusive fotos e arquivos, em até
            30 dias. Cópias de segurança são eliminadas no ciclo normal de substituição.{' '}
            <Confirmar>prazo de 30 dias e ciclo das cópias de segurança no Supabase</Confirmar>
          </li>
          <li>
            <strong>Registros de acesso:</strong> por 6 meses, conforme o Marco Civil da Internet.{' '}
            <Confirmar>se os planos contratados na Vercel e no Supabase guardam esses registros pelo prazo</Confirmar>
          </li>
          <li>
            <strong>Registros de pagamento:</strong> pelo prazo exigido pela legislação fiscal.
          </li>
        </ul>
        <p>
          Quando o personal exclui a conta, os treinos, anamneses, avaliações e mensagens dos alunos vinculados a ele
          também são apagados. A conta de acesso do aluno continua existindo até que ele a exclua.
        </p>
      </LegalSection>

      <LegalSection title="8. Seus direitos">
        <p>
          Você pode pedir confirmação do tratamento, acesso, correção, portabilidade, anonimização, bloqueio ou
          eliminação de dados, informação sobre compartilhamentos e a revogação do consentimento. Também pode se opor a
          um tratamento irregular e reclamar à Autoridade Nacional de Proteção de Dados (ANPD).
        </p>
        <ul>
          <li>
            <strong>Personal trainer:</strong> pode excluir a conta em <strong>Configurações → Excluir minha conta</strong>.
          </li>
          <li>
            <strong>Aluno:</strong> pode excluir a conta e retirar a autorização para dados de saúde em{' '}
            <strong>Conta</strong>. Para receber uma cópia dos dados, fale com o personal ou conosco, pelo contato da
            seção 11.
          </li>
        </ul>
        <p>Podemos pedir uma confirmação de identidade antes de atender, para proteger seus dados.</p>
      </LegalSection>

      <LegalSection title="9. Segurança">
        <p>
          Usamos conexão criptografada, controle de acesso por usuário no banco de dados e armazenamento privado para
          fotos de avaliação. Nenhum sistema é totalmente seguro. Se houver um incidente com risco ou dano relevante,
          avisaremos a ANPD e as pessoas afetadas, como a lei determina.
        </p>
      </LegalSection>

      <LegalSection title="10. Crianças e adolescentes">
        <p>
          O serviço é destinado a maiores de 18 anos. Se soubermos que um menor criou uma conta, vamos encerrá-la e
          apagar os dados.{' '}
          <Confirmar>
            a restrição a maiores de 18 anos e a aplicação do ECA Digital (Lei nº 15.211/2025), já que o app não
            verifica a idade
          </Confirmar>
        </p>
      </LegalSection>

      <LegalSection title="11. Contato e mudanças">
        <p>
          Pedidos sobre dados pessoais: <Empresa campo="emailPrivacidade" />. Encarregado:{' '}
          <Empresa campo="encarregado" />.
        </p>
        <p>
          Mudanças importantes nesta política serão avisadas no aplicativo ou por e-mail. Veja também os{' '}
          <Link href="/termos">Termos de Uso</Link>.
        </p>
      </LegalSection>
    </LegalPage>
  );
}
