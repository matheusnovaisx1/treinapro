import { after, NextResponse } from 'next/server';
import { classInviteToken } from '@/lib/class-invite';
import { contactAcceptedNotice, contactRequestNotice, notifyOnce } from '@/lib/notify';
import { isCrossOrigin } from '@/lib/same-origin';
import { createAdminClient, createClient } from '@/lib/supabase/server';
import { dayInBrasilia } from '@/lib/utils';

export const runtime = 'nodejs';

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });
const text = (value: unknown) => (typeof value === 'string' ? value : '');

// Erros que a tela sabe explicar; o resto vira FAILED.
const KNOWN = ['NOT_LISTED', 'INVALID_CONTACT', 'ALREADY_SENT', 'TOO_MANY', 'NOT_FOUND', 'NOT_AUTHORIZED'];
const known = (message: string) => {
  const code = KNOWN.find((k) => message.includes(k));
  if (!code) console.error('Falha no pedido de contato:', message);
  return code ? fail(code, 400) : fail('FAILED', 500);
};

// POST /api/contatos
//   { acao: 'pedir', personalId, nome, whatsapp, regiao, objetivo, mensagem }  aluno sem personal
//   { acao: 'responder', id, status: 'chamado' | 'aceito' | 'recusado' }       personal
// Quem pode o quê é conferido no banco, com a sessão de quem pediu. Aqui entram só os avisos.
export async function POST(request: Request) {
  if (isCrossOrigin(request)) return fail('CROSS_ORIGIN', 403);
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return fail('UNAUTHENTICATED', 401);

  const body = await request.json().catch(() => ({}));

  if (body.acao === 'pedir') {
    const personalId = text(body.personalId);
    const { error } = await supabase.rpc('contact_request_send', {
      p_personal_id: personalId,
      p_name: text(body.nome),
      p_phone: text(body.whatsapp),
      p_region_id: Number.isInteger(body.regiao) ? body.regiao : null,
      p_goal: body.objetivo || null,
      p_message: text(body.mensagem),
    });
    if (error) return known(error.message);
    // Cancelar e pedir de novo no mesmo dia não avisa outra vez.
    const key = `contato:${user.id}:${personalId}:${dayInBrasilia(new Date())}`;
    after(() => notifyOnce(createAdminClient(), personalId, key, contactRequestNotice()));
    return NextResponse.json({ ok: true });
  }

  if (body.acao === 'responder') {
    const id = text(body.id);
    const { data: me } = await supabase.from('profiles').select('role, plan, full_name').eq('id', user.id).single();
    if (me?.role !== 'personal') return fail('NOT_AUTHORIZED', 403);

    // Aceitar leva o aluno ao link da turma, então ele precisa existir e ter vaga.
    if (body.status === 'aceito') {
      const { error } = await classInviteToken(supabase, user.id, me.plan);
      if (error === 'PLAN_LIMIT_REACHED') return fail(error, 402);
      if (error) return known(error);
    }

    const { data: studentId, error } = await supabase.rpc('contact_request_answer', { p_id: id, p_status: text(body.status) });
    if (error) return known(error.message);
    if (body.status === 'aceito') {
      after(() => notifyOnce(createAdminClient(), studentId, `aceito:${id}`, contactAcceptedNotice(me.full_name)));
    }
    return NextResponse.json({ ok: true });
  }

  return fail('INVALID_PAYLOAD', 400);
}
