import { PageHeader } from '@/components/nav/page-header';
import { notFound } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { ChatThread } from '@/components/chat/chat-thread';

export default async function PersonalChatPage(props: {
  params: Promise<{ studentId: string }>;
  searchParams: Promise<{ texto?: string | string[] }>;
}) {
  const [params, { texto }] = await Promise.all([props.params, props.searchParams]);
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: student } = await supabase
    .from('students')
    .select('id, profile:profiles!students_profile_id_fkey(id, full_name)')
    .eq('id', params.studentId)
    .eq('personal_id', user!.id)
    .single();

  if (!student) notFound();
  const profile = student.profile as any;

  return (
    <div className="space-y-4">
      <PageHeader title={profile?.full_name ?? 'Aluno'} back={{ href: '/personal/chat', label: 'as conversas' }} />
      <ChatThread
        currentUserId={user!.id}
        otherUserId={profile.id}
        initialText={typeof texto === 'string' ? texto.slice(0, 500) : ''}
      />
    </div>
  );
}
