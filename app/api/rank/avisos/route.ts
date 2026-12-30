import { NextResponse } from 'next/server';
import { getWebPush, type PushPayload } from '@/lib/push';
import { createAdminClient, createClient } from '@/lib/supabase/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';

// POST /api/rank/avisos
// Chamado pelo app depois de enviar treinos: avisa no celular os amigos que a pessoa
// acabou de passar. Quem avisar, e com que limite, é decidido no banco.
export async function POST() {
  const {
    data: { user },
  } = await createClient().auth.getUser();
  if (!user) return NextResponse.json({ error: 'UNAUTHENTICATED' }, { status: 401 });
  // Sem as chaves não há como enviar; sair antes para não gastar o aviso do dia.
  if (!process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || !process.env.VAPID_PRIVATE_KEY) {
    return NextResponse.json({ ok: true, sent: 0 });
  }

  const admin = createAdminClient();
  const { data: due, error } = await admin.rpc('rank_claim_alert_pushes', { p_actor: user.id });
  if (error) {
    console.error('Falha ao buscar avisos do rank:', error);
    return NextResponse.json({ error: 'CLAIM_FAILED' }, { status: 500 });
  }
  if (!due.length) return NextResponse.json({ ok: true, sent: 0 });

  const { data: subs } = await admin
    .from('push_subscriptions')
    .select('endpoint, p256dh, auth')
    .in('user_id', due.map((d) => d.recipient_id));

  const payload: PushPayload = {
    title: `${due[0].actor_name} passou você no rank!`,
    body: 'Bora treinar e dar o troco?',
    url: '/aluno/rank?aba=amigos',
  };
  const webpush = getWebPush();
  const stale: string[] = [];
  let sent = 0;
  await Promise.all(
    (subs ?? []).map(async (s) => {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(payload));
        sent++;
      } catch (err) {
        const status = (err as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) stale.push(s.endpoint);
        else console.error('Falha ao enviar aviso do rank:', status);
      }
    })
  );
  if (stale.length) await admin.from('push_subscriptions').delete().in('endpoint', stale);

  return NextResponse.json({ ok: true, sent });
}
