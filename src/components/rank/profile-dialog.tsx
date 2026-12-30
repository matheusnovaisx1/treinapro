'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Flag, Medal } from 'lucide-react';
import { toast } from 'sonner';
import { RankAvatar } from '@/components/rank/rank-avatar';
import { MedalBadge } from '@/components/rank/medal-badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { medal } from '@/lib/challenges';
import { formatPoints, groupMedals, MEDALS, seasonLabel, timeInApp, type RankProfile } from '@/lib/rank';
import { createClient } from '@/lib/supabase/client';
import { plural } from '@/lib/utils';

/** Nome tocável em qualquer lista do rank: abre o perfil com as conquistas da pessoa. */
export function ProfileButton({
  code,
  name,
  className,
  children,
}: {
  code: string | undefined;
  name: string;
  className?: string;
  children: React.ReactNode;
}) {
  const [profile, setProfile] = useState<RankProfile | null>(null);
  const [failed, setFailed] = useState(false);

  // Sem a migration 030, a lista vem sem o código e continua só para leitura.
  if (!code) return <div className={className}>{children}</div>;

  async function load() {
    setFailed(false);
    const { data, error } = await createClient().rpc('rank_profile', { p_code: code! });
    if (error || !data?.length) setFailed(true);
    else setProfile(data[0]);
  }

  return (
    <Dialog onOpenChange={(open) => open && load()}>
      <DialogTrigger className={className}>
        {children}
        <span className="sr-only">Ver perfil</span>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader className="items-center text-center sm:text-center">
          <RankAvatar name={name} photo={profile?.photo} className="mb-1 h-24 w-24 bg-accent text-4xl text-accent-foreground" />
          <DialogTitle className="max-w-full break-words text-2xl font-extrabold leading-tight">{name}</DialogTitle>
          <DialogDescription>{profile ? profile.region : failed ? 'Perfil indisponível' : 'Carregando…'}</DialogDescription>
        </DialogHeader>
        {profile ? (
          <>
            <ProfileBody profile={profile} />
            {profile.photo && !profile.is_me && (
              <ReportPhoto code={code} onDone={() => setProfile({ ...profile, photo: null })} />
            )}
          </>
        ) : failed ? (
          <div className="space-y-3 text-center">
            <p className="text-sm text-muted-foreground">Não foi possível abrir este perfil. A pessoa pode ter saído do rank.</p>
            <Button variant="secondary" className="h-11" onClick={load}>
              Tentar de novo
            </Button>
          </div>
        ) : (
          <div className="h-48 animate-pulse rounded-2xl bg-muted" aria-hidden />
        )}
      </DialogContent>
    </Dialog>
  );
}

/** Pede confirmação antes de enviar. Quem denuncia deixa de ver a foto neste perfil. */
function ReportPhoto({ code, onDone }: { code: string; onDone: () => void }) {
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);

  async function report() {
    setBusy(true);
    const { error } = await createClient().rpc('rank_report_photo', { p_code: code });
    setBusy(false);
    if (error) {
      toast.error(
        error.message.includes('TOO_MANY_REPORTS')
          ? 'Você já denunciou muitas fotos hoje. Tente amanhã.'
          : 'Não foi possível enviar. Tente de novo.'
      );
      return;
    }
    toast.success('Denúncia enviada. Obrigado por avisar.');
    onDone();
  }

  if (!asking) {
    return (
      <Button variant="ghost" className="h-11 w-full text-muted-foreground" onClick={() => setAsking(true)}>
        <Flag /> Denunciar foto
      </Button>
    );
  }
  return (
    <div className="space-y-3 rounded-2xl bg-muted p-4 text-center">
      <p className="text-sm">
        <strong>A foto é imprópria?</strong> Nós vamos conferir. A pessoa não fica sabendo quem denunciou.
      </p>
      <div className="flex justify-center gap-2">
        <Button variant="destructive" className="h-11" disabled={busy} onClick={report}>
          Denunciar
        </Button>
        <Button variant="ghost" className="h-11" disabled={busy} onClick={() => setAsking(false)}>
          Cancelar
        </Button>
      </div>
    </div>
  );
}

function ProfileBody({ profile }: { profile: RankProfile }) {
  const { medals, active_days, member_since, is_me } = profile;
  const time = timeInApp(member_since);
  const groups = groupMedals(medals);

  return (
    <div className="space-y-5">
      <dl className="grid grid-cols-3 gap-2">
        {[
          { label: 'no TreinaPro', value: time.value, unit: time.unit },
          { label: 'no rank', value: formatPoints(active_days), unit: active_days === 1 ? 'dia treinado' : 'dias treinados' },
          { label: 'conquistadas', value: medals.length, unit: medals.length === 1 ? 'medalha' : 'medalhas' },
        ].map(({ label, value, unit }) => (
          <div key={label} className="flex flex-col items-center rounded-2xl bg-muted px-1 py-3 text-center">
            <dt className="order-last text-xs text-muted-foreground">{label}</dt>
            <dd>
              <span className="block font-display text-2xl font-extrabold leading-tight tabular-nums">{value}</span>
              <span className="block text-xs font-bold">{unit}</span>
            </dd>
          </div>
        ))}
      </dl>
      <p className="text-center text-sm text-muted-foreground">No TreinaPro desde {seasonLabel(member_since)}</p>

      {is_me && (
        <DialogClose asChild>
          <Button asChild variant="outline" className="h-11 w-full">
            <Link href="/aluno/conta/medalhas"><Medal /> Minhas medalhas</Link>
          </Button>
        </DialogClose>
      )}

      <section aria-label="Conquistas" className="space-y-3">
        <h3 className="font-display text-lg font-extrabold">Conquistas</h3>
        {groups.length ? (
          <ul className="grid grid-cols-2 gap-3">
            {groups.map(({ kind, items }) => (
              <li key={kind} className="flex flex-col items-center rounded-2xl bg-gold/10 p-3 text-center">
                <MedalBadge kind={kind} count={items.length} small />
                <p className="mt-2 text-sm font-bold leading-tight">{MEDALS[kind].label}</p>
                <ul className="mt-1 space-y-0.5 text-xs text-muted-foreground">
                  {items.slice(0, 3).map((m) => (
                    <li key={m.season}>
                      {MEDALS[kind].podium && (
                        <>
                          <span aria-hidden>{medal(m.place)}</span>
                          <span className="sr-only">{m.place}º lugar,</span>{' '}
                        </>
                      )}
                      {seasonLabel(m.season)}
                    </li>
                  ))}
                  {items.length > 3 && <li>e mais {plural(items.length - 3, 'mês', 'meses')}</li>}
                </ul>
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-2xl bg-muted px-4 py-3 text-sm">
            {is_me ? 'Você ainda não tem medalha.' : 'Ainda sem medalha.'} As do rank saem todo mês, no dia 3.
          </p>
        )}
      </section>

      {is_me && <p className="text-center text-xs text-muted-foreground">É assim que as outras pessoas veem você no rank.</p>}
    </div>
  );
}
