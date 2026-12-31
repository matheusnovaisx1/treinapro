'use client';

import { useState, useSyncExternalStore } from 'react';
import { Button } from '@/components/ui/button';

const KEY = 'tp_aviso_perfil_rank';

function alreadySeen() {
  try {
    return !!localStorage.getItem(KEY);
  } catch {
    return false; // Sem armazenamento, o aviso volta a cada visita.
  }
}

/** Para quem entrou no rank antes de existir o perfil: o que ele mostra e como sair. */
export function ProfileNotice({ show }: { show: boolean }) {
  const [closed, setClosed] = useState(false);
  const [open, setOpen] = useState(false);
  // No servidor conta como visto, para não piscar na tela de quem já fechou.
  const seen = useSyncExternalStore(() => () => {}, alreadySeen, () => true);
  if (!show || closed || seen) return null;

  function close() {
    setClosed(true);
    try {
      localStorage.setItem(KEY, '1');
    } catch {
      // Sem armazenamento, fecha só nesta visita.
    }
  }

  return (
    <section aria-label="Novidade no rank" className="rounded-3xl bg-card p-5">
      <h2 className="font-display text-lg font-extrabold leading-tight">Agora dá para abrir seu perfil no rank</h2>
      <p className="mt-1 text-sm text-muted-foreground">Quem toca no seu nome vê suas medalhas e seus dias de treino.</p>
      {open && (
        <div id="aviso-perfil" className="mt-2 space-y-2 text-sm text-muted-foreground">
          <p>
            Aparecem também seu apelido, sua região e o mês em que você entrou no app. Sua foto só aparece se você colocar uma e ligar
            essa opção.
          </p>
          <p>
            Não quer aparecer? No Rank, toque no botão redondo do cartão com seus pontos e em “Sair do rank”. Isso apaga seus pontos e
            medalhas.
          </p>
        </div>
      )}
      <div className="mt-3 flex gap-2">
        <Button variant="secondary" className="h-11" onClick={close}>
          Entendi
        </Button>
        {!open && (
          <Button variant="ghost" className="h-11" onClick={() => setOpen(true)} aria-expanded={false}>
            O que aparece
          </Button>
        )}
      </div>
    </section>
  );
}
