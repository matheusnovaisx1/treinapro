import { NextResponse } from 'next/server';
import { feeReminderNotice, notifyOnce } from '@/lib/notify';
import { createAdminClient } from '@/lib/supabase/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
// Sem isto o Next guarda a resposta do Supabase e repete o resultado antigo.
export const fetchCache = 'force-no-store';

const PAGE = 1000;
const AT_ONCE = 50;

// GET /api/cron/lembrete-mensalidade
// Todo dia às 9h de Brasília: lembra o aluno 2 dias antes do vencimento, no dia e 3 dias
// depois. Quem entra na lista está em fee_reminders (migration 037). Rodar de novo não
// repete o aviso. Protegido pelo CRON_SECRET.
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });
  }

  const admin = createAdminClient();
  let people = 0;
  let sent = 0;
  // O Supabase devolve até 1000 linhas por vez.
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await admin.rpc('fee_reminders').range(from, from + PAGE - 1);
    if (error) {
      console.error('Falha ao buscar mensalidades para lembrar:', error);
      return NextResponse.json({ error: 'REMINDERS_FAILED' }, { status: 500 });
    }
    people += data.length;
    for (let i = 0; i < data.length; i += AT_ONCE) {
      const counts = await Promise.all(
        data
          .slice(i, i + AT_ONCE)
          .map((r) => notifyOnce(admin, r.profile_id, `mens:lembrete:${r.charge_id}:${r.days}`, feeReminderNotice(r.personal_name, r.days)))
      );
      sent += counts.reduce((a, b) => a + b, 0);
    }
    if (data.length < PAGE) break;
  }
  return NextResponse.json({ ok: true, people, sent });
}
