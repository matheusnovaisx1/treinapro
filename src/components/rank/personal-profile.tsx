'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ChevronRight, MessageCircle, Star } from 'lucide-react';
import { toast } from 'sonner';
import { Conversation } from '@/components/contacts/conversation';
import { RequestDialog } from '@/components/contacts/request-dialog';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { DF_REGIONS } from '@/lib/df-regions';
import type { PersonalRow } from '@/lib/rank';
import { createClient } from '@/lib/supabase/client';
import { cn, plural } from '@/lib/utils';

function Rating({ row }: { row: PersonalRow }) {
  return (
    <span className="flex flex-wrap items-center gap-x-1 text-sm">
      <Star className="h-4 w-4 fill-gold text-gold" aria-hidden />
      {row.rating !== null && (
        <strong>{Number(row.rating).toLocaleString('pt-BR', { minimumFractionDigits: 1 })}/5</strong>
      )}
      <span className="text-xs text-muted-foreground">{plural(row.reviews, 'avaliação', 'avaliações')}</span>
    </span>
  );
}

function RatePersonal({ id, current }: { id: string; current: number | null }) {
  const [stars, setStars] = useState(current ?? 0);
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  async function save() {
    setBusy(true);
    const { error } = await createClient().rpc('personal_rate', { p_personal: id, p_stars: stars });
    setBusy(false);
    if (error) return toast.error('Não foi possível salvar. Confira seu vínculo com o personal.');
    toast.success('Avaliação salva.');
    router.refresh();
  }

  return (
    <fieldset disabled={busy} className="rounded-2xl bg-muted p-3">
      <legend className="font-bold">Sua avaliação</legend>
      <div className="flex">
        {[1, 2, 3, 4, 5].map(value => (
          <button key={value} type="button" aria-label={plural(value, 'estrela')} aria-pressed={stars === value}
            onClick={() => setStars(value)} className="flex h-11 w-11 items-center justify-center rounded-lg">
            <Star className={cn('h-7 w-7', stars >= value ? 'fill-gold text-gold' : 'text-muted-foreground')} />
          </button>
        ))}
      </div>
      <Button className="mt-2 w-full" disabled={!stars || stars === current} onClick={save}>
        {busy ? 'Salvando…' : current ? 'Atualizar avaliação' : 'Enviar avaliação'}
      </Button>
    </fieldset>
  );
}

export function PersonalProfile({ row, studentName }: { row: PersonalRow; studentName?: string }) {
  const regions = row.regions.map(id => DF_REGIONS[id]).filter(Boolean);
  if (row.online) regions.push('Online');
  return (
    <Dialog>
      <DialogTrigger className="flex min-h-11 w-full flex-col justify-center text-left">
        <span className="flex w-full items-center gap-1 font-bold">
          <span className="truncate">{row.display_name}</span>
          <ChevronRight className="h-4 w-4 shrink-0" aria-hidden />
        </span>
        <Rating row={row} />
      </DialogTrigger>
      <DialogContent className="max-h-[88dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="break-words">{row.display_name}</DialogTitle>
          <DialogDescription>Perfil do personal</DialogDescription>
        </DialogHeader>
        <Rating row={row} />
        {row.reviews > 0 && row.rating === null && (
          <p className="text-sm text-muted-foreground">A média aparece a partir de 3 avaliações.</p>
        )}
        <dl className="space-y-3 rounded-2xl bg-muted p-4 text-sm">
          <div><dt className="font-bold">Região principal</dt>
            <dd>{row.main_region ? DF_REGIONS[row.main_region] : row.online && !row.regions.length ? 'Online' : 'Não informada'}</dd>
          </div>
          <div><dt className="font-bold">Onde atende</dt><dd>{regions.join(', ') || 'Não informado'}</dd></div>
          <div><dt className="font-bold">Alunos ativos</dt><dd>{row.student_total}</dd></div>
        </dl>
        {row.can_rate && row.contact_id && <RatePersonal id={row.contact_id} current={row.my_stars} />}
        {row.linked ? (
          <Button asChild variant="accent"><Link href="/aluno/chat"><MessageCircle /> Enviar mensagem</Link></Button>
        ) : row.request_id ? (
          <Conversation id={row.request_id} name={row.display_name} />
        ) : row.declined ? (
          <p className="text-sm">Este personal recusou o pedido de contato.</p>
        ) : studentName !== undefined && row.contact_id ? (
          <RequestDialog messageRequired personal={{ id: row.contact_id, name: row.display_name }} regionId={null} suggestedName={studentName} />
        ) : studentName !== undefined ? (
          <p className="text-sm text-muted-foreground">Contato indisponível. Novas consultas exigem uma conta sem personal e um profissional que aceite pedidos.</p>
        ) : null}
        {row.slug && <Link className="text-center text-sm underline" href={`/p/${row.slug}`}>Ver página pública</Link>}
      </DialogContent>
    </Dialog>
  );
}
