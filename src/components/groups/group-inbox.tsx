import { createClient } from '@/lib/supabase/server';
import { IncomingInvites } from './internal-invites';

export async function GroupInbox() {
  const { data, error } = await createClient().rpc('rank_group_inbox');
  if (error) return <p role="status" className="text-sm">Não foi possível carregar os convites de grupo.</p>;
  return data?.length ? <IncomingInvites invites={data} /> : null;
}
