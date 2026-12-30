import type { Metadata } from 'next';
import Link from 'next/link';
import { Empresa, LegalPage, LegalSection } from '@/components/legal/legal-page';
import { PERSONAL_RULES, RANK_RULES } from '@/lib/rank';

export const metadata: Metadata = { title: 'Política de Privacidade | TreinaPro' };

export default function PrivacidadePage() {
  return (
    <LegalPage title="Política de Privacidade">
      <LegalSection title="Em resumo">
        <ul>
          <li>Não vendemos seus dados e não mostramos anúncios.</li>
          <li>Dados de saúde só são pedidos com a sua autorização, e você pode retirá-la.</li>
          <li>O rank é opcional e mostra o apelido que você escolher. O app não usa GPS.</li>
          <li>Você pode excluir a conta e os dados pelo próprio app.</li>
        </ul>
      </LegalSection>

      <LegalSection title="1. Quem cuida dos seus dados">
        <p>
          O TreinaPro é operado por <Empresa campo="nome" />, <Empresa campo="documento" />. Esta política explica como
          tratamos dados pessoais conforme a Lei Geral de Proteção de Dados (LGPD, Lei nº 13.709/2018).
        </p>
        <ul>
          <li>
            <strong>Conta, cobrança, rank, grupos e treinos de quem usa o app sem personal:</strong> o TreinaPro é o
            controlador, ou seja, decide como e por que os dados são usados.
          </li>
          <li>
            <strong>Acompanhamento feito por um personal</strong> (anamnese, avaliações, treinos e anotações): o personal
            trainer é o controlador, e o TreinaPro trata os dados em nome dele.
          </li>
        </ul>
      </LegalSection>

      <LegalSection title="2. Quais dados tratamos">
        <ul>
          <li>
            <strong>Cadastro:</strong> nome, e-mail, senha (guardada de forma cifrada pelo serviço de login) e, se
            informado, telefone. No login com Google, recebemos nome, e-mail e foto do perfil.
            Você também pode colocar uma foto na conta.
          </li>
          <li>
            <strong>Saúde e corpo (dados sensíveis):</strong> respostas da anamnese, peso, percentual de gordura, outras
            medidas, fotos de avaliação, lesões, restrições, medicamentos e anotações do personal.
          </li>
          <li>
            <strong>Treino:</strong> objetivo, experiência, treinos, datas, cargas, séries, duração, esforço percebido e
            comentários.
          </li>
          <li>
            <strong>Rank e grupos, se você entrar:</strong> apelido, região onde mora, amigos, grupos, pontos, medalhas
            e o tipo, o dia e os minutos de cada treino.
          </li>
          <li>
            <strong>Mensagens e agenda:</strong> textos do chat, data de envio e de leitura, e dia, hora, local, situação e
            recados das aulas marcadas.
          </li>
          <li>
            <strong>Mensalidades, se o personal usar:</strong> chave Pix, nome e cidade de quem recebe; valor, vencimento e
            situação de cada mensalidade e as datas em que o aluno avisou e o personal confirmou. Não acessamos a conta
            bancária de ninguém.
          </li>
          <li>
            <strong>Busca de personal, se você usar:</strong> do personal, nome escolhido, CREF, regiões, se atende online
            e apresentação. De quem pede contato, nome, WhatsApp, região e, se quiser, objetivo e recado.
          </li>
          <li>
            <strong>Denúncias de foto:</strong> qual foto, quem denunciou, quando e o que decidimos.
          </li>
          <li>
            <strong>Página e marca do personal:</strong> nome, foto, biografia, telefone, cor, logotipo e endereço da
            página.
          </li>
          <li>
            <strong>Assinatura:</strong> plano e identificadores do cliente e da assinatura na Stripe. Os dados do cartão
            são informados diretamente à Stripe e não passam pelos nossos servidores.
          </li>
          <li>
            <strong>Autorizações:</strong> o que você aceitou ou retirou, com a versão do texto e a data.
          </li>
          <li>
            <strong>Avisos no celular, se você ativar:</strong> o endereço e as chaves de inscrição do navegador e o dia
            do último aviso.
          </li>
          <li>
            <strong>Uso do app:</strong> os dias em que sua conta entrou, sem hora nem telas visitadas. Das visitas sem
            login, guardamos só o total por dia.
          </li>
          <li>
            <strong>Dados técnicos:</strong> endereço IP, data e hora de acesso e informações do navegador, tratados
            pelos serviços de hospedagem e de login.
          </li>
        </ul>
        <p>
          Ao importar um treino, o arquivo ou texto é lido no seu próprio aparelho e não é enviado para nós. Guardamos só
          o treino que você revisar e salvar.
        </p>
      </LegalSection>

      <LegalSection title="3. App Saúde do iPhone">
        <p>
          Só é usado se você entrar no rank e ligar essa opção no aplicativo do iPhone. O app lê seus passos, treinos e
          medições de batimentos para confirmar que a atividade aconteceu. Enviamos ao nosso servidor apenas o tipo
          (aeróbico ou musculação), o início e o fim de cada atividade.{' '}
          <strong>Os números de passos e batimentos não saem do aparelho.</strong>
        </p>
        <p>
          Esses dados servem só para calcular seus pontos. Não são usados para publicidade nem repassados para esse fim.
          Você pode desligar a leitura na tela do rank ou nos Ajustes do iPhone.
        </p>
      </LegalSection>

      <LegalSection title="4. Para que usamos e com qual base legal">
        <ul>
          <li>
            <strong>Criar a conta, prestar o serviço e cobrar a assinatura:</strong> execução do contrato.
          </li>
          <li>
            <strong>Dados de saúde, medidas e fotos:</strong> consentimento específico, pedido antes da primeira anamnese
            ou avaliação. Você pode retirá-lo em <strong>Minha conta</strong>. O que já foi enviado continua guardado até
            você pedir a eliminação ou excluir a conta.
          </li>
          <li>
            <strong>Rank, app Saúde e busca de personal:</strong> consentimento, dado ao entrar no rank, ao ligar o app Saúde,
            ao aparecer na busca ou ao pedir contato.
          </li>
          <li>
            <strong>Avisos no celular:</strong> consentimento, dado ao ativar os avisos. Você pode desligar os lembretes
            no app e todos os avisos nas configurações do aparelho.
          </li>
          <li>
            <strong>Segurança, prevenção de fraudes e contagem de uso para melhorar o app:</strong> legítimo interesse.
          </li>
          <li>
            <strong>Registros fiscais e de acesso:</strong> cumprimento de obrigação legal.
          </li>
        </ul>
      </LegalSection>

      <LegalSection title="5. Quem pode ver os dados">
        <ul>
          <li>
            <strong>Seu personal trainer</strong> vê seu cadastro, sua foto, anamneses, avaliações, treinos e as mensagens trocadas
            com você. É avisado quando você conclui um treino e pode baixar um relatório em PDF. Quando o vínculo
            termina, ele deixa de ver seus dados e a sua autorização para dados de saúde é retirada. Só o seu nome
            continua com ele, nas mensalidades que já venceram, foram pagas ou avisadas.
          </li>
          <li>
            <strong>Seus alunos, se você for personal e cobrar pelo app,</strong> veem sua chave Pix e o nome e a cidade
            cadastrados com ela. Se a chave for seu CPF, telefone ou e-mail, eles verão esse dado.
          </li>
          <li>
            <strong>Um novo personal</strong>, se você aceitar o convite dele, passa a ver também as anamneses, medidas e
            fotos antigas.
          </li>
          <li>
            <strong>O personal a quem você pedir contato</strong> recebe seu nome, WhatsApp, região, objetivo e recado.
            Nenhum outro personal vê o pedido.
          </li>
          <li>
            <strong>Quem treina sem personal</strong> vê, na busca, os personais que escolheram aparecer: nome, CREF,
            regiões, apresentação e foto ou logotipo. Telefone e e-mail não aparecem.
          </li>
          <li>
            <strong>Alunos do mesmo personal, em um desafio,</strong> veem seu nome, sua foto e quantos treinos você fez
            no período.
          </li>
          <li>
            <strong>Outros usuários do app, se você estiver no rank,</strong> veem apelido, região, posição, pontos, dias
            e minutos de treino. Ao tocar em você, veem também suas medalhas, o total de dias que valeram ponto e o
            mês em que sua conta foi criada. A foto só aparece no rank
            se você ligar essa opção, que começa desligada. Quem denuncia uma foto não é identificado para os outros
            usuários. Regiões com menos de {RANK_RULES.minRegionParticipants} participantes não têm
            a nota divulgada.
          </li>
          <li>
            <strong>Amigos e membros dos seus grupos</strong> veem esses mesmos dados e, no grupo, quanto você já cumpriu
            da meta da semana. Um amigo pode receber um aviso com o seu apelido quando você o passa no rank. Quem recebe
            o link de um grupo vê o nome, a meta e o apelido de quem cuida dele.
          </li>
          <li>
            <strong>No rank dos personais</strong>, seus pontos entram na média da turma do seu personal, sem mostrar
            quem você é. A turma só aparece com {PERSONAL_RULES.minStudents} alunos ou mais contando, e você pode desligar
            isso.
          </li>
          <li>
            <strong>Qualquer pessoa na internet</strong> vê a página pública do personal, se ele a ativar. Logotipos
            e a foto da conta ficam em endereço público: quem tiver o link consegue abrir a imagem até ela ser trocada ou
            apagada. As fotos de avaliação ficam em área privada.
          </li>
          <li>
            <strong>Quem você escolher</strong>, quando compartilha a imagem de um treino, medalha ou posição no rank.
          </li>
          <li>
            <strong>Autoridades</strong>, quando a lei ou uma ordem válida exigir.
          </li>
        </ul>
        <p>
          Os avisos no celular mostram o primeiro nome de quem mandou mensagem ou treinou, mesmo com a tela bloqueada. O
          texto da mensagem não aparece.
        </p>
      </LegalSection>

      <LegalSection title="6. Fornecedores e transferência internacional">
        <ul>
          <li>
            <strong>Supabase:</strong> banco de dados, login, arquivos e chat, com servidores no Canadá.
          </li>
          <li>
            <strong>Vercel:</strong> hospedagem do site e do aplicativo.
          </li>
          <li>
            <strong>Stripe:</strong> pagamento e gestão da assinatura.
          </li>
          <li>
            <strong>Google:</strong> login com Google, quando usado, e vídeos de exercícios do YouTube.
          </li>
          <li>
            <strong>Serviço de avisos do seu navegador</strong> (como Google, Apple ou Mozilla): entrega dos avisos no
            celular.
          </li>
        </ul>
        <p>
          Por isso, seus dados podem ser tratados fora do Brasil, inclusive no Canadá e nos Estados Unidos. A
          transferência segue as regras da LGPD e da Resolução CD/ANPD nº 19/2024. Você pode pedir mais informações sobre
          ela pelo contato da seção 12.
        </p>
      </LegalSection>

      <LegalSection title="7. Cookies e armazenamento no aparelho">
        <p>
          Usamos cookies necessários para manter você conectado e para lembrar, por até 30 dias, o convite de amigo ou de
          grupo que você abriu. Também guardamos no aparelho o treino em andamento e preferências como tema, som e região
          escolhida. Não usamos cookies de publicidade nem ferramentas de audiência de outras empresas. A Stripe e o
          Google podem usar cookies próprios nas páginas e vídeos deles.
        </p>
      </LegalSection>

      <LegalSection title="8. Por quanto tempo guardamos">
        <ul>
          <li>
            <strong>Conta e treinos:</strong> enquanto a conta existir. Cancelar a assinatura não apaga os dados.
          </li>
          <li>
            <strong>Rank:</strong> ao sair do rank, seus pontos, medalhas, amigos e grupos são apagados.
          </li>
          <li>
            <strong>Pedido de contato:</strong> se o personal recusar, seu nome, WhatsApp e recado são apagados. Se você
            cancelar ou começar com um personal, o pedido inteiro é apagado. Depois de 60 dias, ele deixa de aparecer e é
            apagado na limpeza seguinte.
          </li>
          <li>
            <strong>Busca de personal:</strong> ao sair da busca, os dados do anúncio são apagados.
          </li>
          <li>
            <strong>Foto da conta:</strong> o arquivo é apagado quando você troca ou tira a foto, ou exclui a conta. Sair do
            rank só deixa de mostrá-la ali.
          </li>
          <li>
            <strong>Exclusão da conta:</strong> os dados e arquivos vinculados a ela são apagados na hora. Cópias de
            segurança e registros técnicos dos fornecedores saem no ciclo normal de cada um. As mensalidades do aluno que
            excluir a conta continuam no controle do personal, sem o nome do aluno.
          </li>
          <li>
            <strong>Registros de pagamento:</strong> pelo prazo exigido pela legislação fiscal, mesmo depois da exclusão.
          </li>
        </ul>
        <p>
          <strong>Se você tem um personal:</strong> quando ele exclui a conta dele, você continua com seus
          treinos, histórico, avaliações e fotos e recebe um aviso. As mensagens entre vocês e as anotações dele são
          apagadas.
        </p>
      </LegalSection>

      <LegalSection title="9. Seus direitos">
        <p>
          Você pode pedir confirmação do tratamento, acesso, correção, portabilidade, anonimização, bloqueio ou eliminação
          de dados, informação sobre compartilhamentos e a retirada do consentimento. Também pode se opor a um tratamento
          irregular e reclamar à Autoridade Nacional de Proteção de Dados (ANPD).
        </p>
        <ul>
          <li>
            <strong>Quem treina</strong> corrige o nome, troca ou tira a foto, retira a autorização de dados de saúde e exclui a conta em{' '}
            <strong>Minha conta</strong>.
          </li>
          <li>
            <strong>Personal trainer</strong> corrige o nome e exclui a conta em <strong>Configurações</strong>.
          </li>
          <li>
            <strong>Para os outros pedidos</strong>, inclusive uma cópia dos dados, use o contato da seção 12.
          </li>
        </ul>
        <p>Podemos pedir uma confirmação de identidade antes de atender, para proteger seus dados.</p>
      </LegalSection>

      <LegalSection title="10. Segurança">
        <p>
          Usamos conexão criptografada, controle de acesso por usuário no banco de dados e armazenamento privado para fotos
          de avaliação. Nenhum sistema é totalmente seguro. Se houver um incidente com risco ou dano relevante, avisaremos
          a ANPD e as pessoas afetadas, como a lei determina.
        </p>
      </LegalSection>

      <LegalSection title="11. Crianças e adolescentes">
        <p>
          O serviço é destinado a maiores de 18 anos. Se soubermos que um menor criou uma conta, vamos encerrá-la e apagar
          os dados. Para avisar sobre um caso assim, use o contato abaixo.
        </p>
      </LegalSection>

      <LegalSection title="12. Contato e mudanças">
        <p>
          Dúvidas e pedidos sobre dados pessoais: <Empresa campo="email" />.
        </p>
        <p>
          Mudanças importantes nesta política serão avisadas no aplicativo ou por e-mail. Veja também os{' '}
          <Link href="/termos">Termos de Uso</Link>.
        </p>
      </LegalSection>
    </LegalPage>
  );
}
