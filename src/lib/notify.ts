import type { createAdminClient } from '@/lib/supabase/server';
import { getWebPush, type PushPayload } from '@/lib/push';

type Admin = ReturnType<typeof createAdminClient>;

const firstName = (name: string | null | undefined, fallback: string) => name?.trim().split(/\s+/)[0] || fallback;

export function newStudentNotice(name: string | null | undefined): PushPayload {
  return {
    title: `${firstName(name, 'Um aluno')} agora treina com você`,
    body: 'Monte o primeiro treino para começar.',
    url: '/personal/dashboard',
  };
}

// O texto da mensagem fica de fora: o aviso aparece com a tela bloqueada.
export function messageNotice(name: string | null | undefined, url: string): PushPayload {
  return { title: `Mensagem de ${firstName(name, 'alguém')}`, body: 'Toque para ler e responder.', url };
}

export function newWorkoutNotice(personalName: string | null | undefined): PushPayload {
  return { title: 'Seu treino novo chegou!', body: `${firstName(personalName, 'Seu personal')} montou um treino para você.`, url: '/aluno/dashboard' };
}

export function workoutDoneNotice(studentName: string | null | undefined, studentId: string): PushPayload {
  return {
    title: `${firstName(studentName, 'Seu aluno')} concluiu um treino`,
    body: 'Veja como foi e mande um incentivo.',
    url: `/personal/alunos/${studentId}`,
  };
}

// Sem valores: o aviso aparece com a tela bloqueada.
export function feeInformedNotice(studentName: string | null | undefined): PushPayload {
  return {
    title: `${firstName(studentName, 'Um aluno')} avisou que pagou`,
    body: 'Confira no seu banco e confirme no app.',
    url: '/personal/mensalidades',
  };
}

export function feeConfirmedNotice(personalName: string | null | undefined): PushPayload {
  return {
    title: 'Pagamento confirmado',
    body: `${firstName(personalName, 'Seu personal')} confirmou sua mensalidade. Obrigado!`,
    url: '/aluno/mensalidade',
  };
}

/** days: quantos dias faltam para vencer (negativo quando já passou). */
export function feeReminderNotice(personalName: string | null | undefined, days: number): PushPayload {
  const title = days > 0 ? `Sua mensalidade vence em ${days} dias` : days === 0 ? 'Sua mensalidade vence hoje' : 'Sua mensalidade está em aberto';
  return { title, body: `Toque para pagar ${firstName(personalName, 'seu personal')} ou avisar que já pagou.`, url: '/aluno/mensalidade' };
}

// Sem nome nem objetivo: o aviso aparece com a tela bloqueada.
export function contactRequestNotice(): PushPayload {
  return { title: 'Alguém quer treinar com você!', body: 'Toque para ver o contato e responder.', url: '/personal/novos-alunos' };
}

export function contactAcceptedNotice(personalName: string | null | undefined): PushPayload {
  return { title: `${firstName(personalName, 'O personal')} aceitou você!`, body: 'Toque para começar a treinar junto.', url: '/aluno/personais' };
}

export function referralNotice(friends: number, newMedal: boolean): PushPayload {
  return {
    title: friends === 1 ? 'Seu amigo pegou o ritmo!' : `${friends} amigos pegaram o ritmo!`,
    body: newMedal ? 'Você ganhou a medalha “Trouxe um amigo”.' : 'Quem você trouxe já treinou em 3 dias.',
    url: newMedal ? '/aluno/conta/medalhas' : '/aluno/amigos',
  };
}

/**
 * Avisa uma pessoa em todos os aparelhos dela, uma única vez por chave. Nunca lança
 * erro: roda depois da resposta e não pode atrapalhar o que já foi salvo.
 */
export async function notifyOnce(admin: Admin, userId: string, key: string, payload: PushPayload): Promise<number> {
  try {
    // Chat e consultas já são contados diretamente nas respectivas tabelas.
    if (payload.url && !key.startsWith('msg:') && !key.startsWith('contato:')) {
      const path = key.startsWith('treino:') ? '/aluno/treinos'
        : key.startsWith('treinou:') ? '/personal/alunos' : payload.url;
      const { error } = await admin.rpc('menu_notify', { p_user: userId, p_key: key, p_path: path });
      if (error) console.error('Falha ao registrar aviso do menu:', error.code);
    }
    if (!process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || !process.env.VAPID_PRIVATE_KEY) return 0;
    const { data: subs } = await admin.from('push_subscriptions').select('endpoint, p256dh, auth').eq('user_id', userId);
    if (!subs?.length) return 0;

    const { data: claimed, error } = await admin.rpc('push_claim_once', { p_key: key });
    if (error) throw new Error(error.message);
    if (!claimed) return 0;

    const webpush = getWebPush();
    const stale: string[] = [];
    let sent = 0;
    await Promise.all(
      subs.map(async (s) => {
        try {
          await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(payload));
          sent++;
        } catch (err) {
          const status = (err as { statusCode?: number }).statusCode;
          if (status === 404 || status === 410) stale.push(s.endpoint);
          else console.error('Falha ao enviar aviso:', status ?? err);
        }
      })
    );
    if (stale.length) await admin.from('push_subscriptions').delete().in('endpoint', stale);
    return sent;
  } catch (err) {
    console.error('Falha ao avisar no celular:', err);
    return 0;
  }
}
