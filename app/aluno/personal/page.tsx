import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { CalendarDays, Camera, ClipboardList, MessageSquare, Wallet } from 'lucide-react';
import { LinkList } from '@/components/link-list';
import { PageHeader } from '@/components/nav/page-header';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { isPendingAssessment } from '@/lib/assessments';
import { brl, dueText, feeStatus } from '@/lib/fees';
import { lessonWhen } from '@/lib/lessons';
import { createClient } from '@/lib/supabase/server';
import { dayInBrasilia, initials, plural } from '@/lib/utils';

export const metadata: Metadata = { title: 'Meu personal | TreinaPro' };

/** Tudo o que o aluno resolve com o personal: conversa, aulas, pagamento e pedidos dele. */
export default async function MeuPersonalPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const { data: profile } = await supabase.from('profiles').select('personal_id').eq('id', user!.id).single();
  if (!profile?.personal_id) redirect('/aluno/personais');
  const personalId = profile.personal_id;

  const { data: student } = await supabase.from('students').select('id').eq('profile_id', user!.id).maybeSingle();
  const [{ data: personal }, { data: last }, { count: unread }, { data: lessons }, { data: fee }, { count: anamneses }, { data: asked }] = await Promise.all([
    supabase.from('profiles').select('full_name, avatar_url').eq('id', personalId).single(),
    supabase
      .from('messages')
      .select('text, sender_id')
      .or(`and(sender_id.eq.${user!.id},receiver_id.eq.${personalId}),and(sender_id.eq.${personalId},receiver_id.eq.${user!.id})`)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase.from('messages').select('id', { count: 'exact', head: true }).eq('receiver_id', user!.id).eq('sender_id', personalId).is('read_at', null),
    student
      ? supabase
          .from('lessons')
          .select('starts_at, status')
          .eq('student_id', student.id)
          .eq('personal_id', personalId)
          .neq('status', 'cancelada')
          .gt('starts_at', new Date().toISOString())
          .order('starts_at')
          .limit(1)
      : { data: null },
    supabase.rpc('fee_mine'),
    student
      ? supabase.from('anamneses').select('id', { count: 'exact', head: true }).eq('student_id', student.id).eq('status', 'pending')
      : { count: 0 },
    student ? supabase.from('assessments').select('requested, data, images').eq('student_id', student.id).eq('requested', true) : { data: null },
  ]);

  const today = dayInBrasilia(new Date());
  const lesson = lessons?.[0];
  const open = fee?.charges.filter((c) => ['aberta', 'atrasada'].includes(feeStatus(c, today))).at(-1);
  const assessments = (asked ?? []).filter(isPendingAssessment).length;
  const name = personal?.full_name ?? 'Seu personal';

  return (
    <div className="space-y-6">
      <PageHeader title="Meu personal" />

      <section aria-label={name} className="rounded-3xl bg-card p-5">
        <div className="flex items-center gap-4">
          <Avatar className="h-16 w-16">
            <AvatarImage src={personal?.avatar_url ?? undefined} alt="" className="object-cover" />
            <AvatarFallback className="bg-accent text-xl text-accent-foreground">{initials(name)}</AvatarFallback>
          </Avatar>
          <div className="min-w-0">
            <h2 className="truncate font-display text-xl font-extrabold leading-tight">{name}</h2>
            <p className="line-clamp-2 text-sm text-muted-foreground">
              {last ? `${last.sender_id === user!.id ? 'Você: ' : ''}${last.text}` : 'Mande um oi e tire suas dúvidas.'}
            </p>
          </div>
        </div>
        <Button variant="accent" size="lg" className="mt-4 w-full" asChild>
          <Link href="/aluno/chat">
            <MessageSquare /> {unread ? `Ler ${plural(unread, 'mensagem nova', 'mensagens novas')}` : 'Conversar'}
          </Link>
        </Button>
      </section>

      <LinkList
        label="Com seu personal"
        items={[
          {
            href: '/aluno/agenda',
            icon: <CalendarDays />,
            title: 'Aulas',
            text: !lesson ? 'Nenhuma marcada' : lesson.status === 'marcada' ? `Confirme: ${lessonWhen(lesson.starts_at)}` : `Próxima: ${lessonWhen(lesson.starts_at)}`,
            alert: lesson?.status === 'marcada',
          },
          {
            href: '/aluno/mensalidade',
            icon: <Wallet />,
            title: 'Mensalidade',
            text: open ? `${brl(open.amount_cents)}. ${dueText(open.due_on, today)}` : fee ? 'Tudo em dia' : 'Nada cadastrado',
            alert: !!open && feeStatus(open, today) === 'atrasada',
          },
          {
            href: '/aluno/avaliacoes',
            icon: <Camera />,
            title: 'Avaliações',
            text: assessments ? 'Seu personal pediu fotos ou medidas' : 'Suas medidas e fotos',
            alert: !!assessments,
          },
          {
            href: '/aluno/anamnese',
            icon: <ClipboardList />,
            title: 'Sua saúde',
            text: anamneses ? 'Seu personal espera suas respostas' : 'Lesões, remédios e o que ele precisa saber',
            alert: !!anamneses,
          },
        ]}
      />
    </div>
  );
}
