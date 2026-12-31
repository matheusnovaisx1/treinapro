import { PageHeader } from '@/components/nav/page-header';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { chatWhen } from '@/lib/chat';
import { cn, initials } from '@/lib/utils';
import { InviteStudentDialog } from '@/components/personal/invite-student-dialog';
import { paidPlansOpen } from '@/lib/plan-offer';
import { DumbbellMascot } from '@/components/ui/mascot';
import { EmptyState } from '@/components/ui/empty-state';

export default async function PersonalChatListPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const [{ data: students }, { data: profile }] = await Promise.all([
    supabase
      .from('students')
      .select('id, profile:profiles!students_profile_id_fkey(id, full_name, avatar_url)')
      .eq('personal_id', user!.id)
      .eq('status', 'active'),
    supabase.from('profiles').select('plan').eq('id', user!.id).single(),
  ]);

  // Últimas mensagens envolvendo o personal, para prévia + contagem de não lidas.
  const { data: msgs } = await supabase
    .from('messages')
    .select('sender_id, receiver_id, text, created_at, read_at')
    .or(`sender_id.eq.${user!.id},receiver_id.eq.${user!.id}`)
    .order('created_at', { ascending: false });

  const rows = (students ?? []).map((s) => {
    const profile = s.profile as any;
    const otherId = profile?.id;
    const related = (msgs ?? []).filter((m) => m.sender_id === otherId || m.receiver_id === otherId);
    const last = related[0] ?? null;
    const unread = related.filter((m) => m.receiver_id === user!.id && m.sender_id === otherId && !m.read_at).length;
    return { studentId: s.id, name: profile?.full_name ?? 'Aluno', avatar: profile?.avatar_url as string | null, last, unread };
  });

  // Conversas com mensagem primeiro (mais recentes no topo); depois as sem histórico.
  rows.sort((a, b) => {
    const ta = a.last ? new Date(a.last.created_at).getTime() : 0;
    const tb = b.last ? new Date(b.last.created_at).getTime() : 0;
    return tb - ta;
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Conversas"
      />

      {rows.length ? (
        <ul className="overflow-hidden rounded-3xl bg-card">
          {rows.map((r) => (
            <li key={r.studentId} className="group">
              <Link href={`/personal/alunos/${r.studentId}/chat`} className="flex items-center gap-3.5 pl-4 hover:bg-foreground/5 active:bg-foreground/5">
                <Avatar className="h-12 w-12">
                  <AvatarImage src={r.avatar ?? undefined} alt="" className="object-cover" />
                  <AvatarFallback className="text-sm">{initials(r.name)}</AvatarFallback>
                </Avatar>
                <span className="flex min-w-0 flex-1 items-center gap-3 self-stretch border-b py-3.5 pr-4 group-last:border-0">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-bold">{r.name}</span>
                    <span className={cn('block truncate text-sm', r.unread ? 'font-bold' : 'text-muted-foreground')}>{r.last ? `${r.last.sender_id === user!.id ? 'Você: ' : ''}${r.last.text}` : 'Mande a primeira mensagem'}</span>
                  </span>
                  {r.last && (
                    <span className="flex shrink-0 flex-col items-end gap-1 self-start pt-0.5">
                      <span className={cn('text-xs', r.unread ? 'font-bold text-accent' : 'text-muted-foreground')}>{chatWhen(r.last.created_at)}</span>
                      {r.unread > 0 && (
                        <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1.5 text-xs font-bold text-accent-foreground">
                          {r.unread}
                          <span className="sr-only"> não lidas</span>
                        </span>
                      )}
                    </span>
                  )}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState
          illustration={<DumbbellMascot />}
          title="Nenhuma conversa ainda"
          description="Quando você tiver um aluno ativo, a conversa com ele aparece aqui."
        >
          <InviteStudentDialog currentPlan={profile?.plan} paidOpen={paidPlansOpen()} />
        </EmptyState>
      )}
    </div>
  );
}
