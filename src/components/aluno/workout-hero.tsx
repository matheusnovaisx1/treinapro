import type { ReactNode } from 'react';

// O bloco laranja da tela: o próximo treino. A letra do dia aparece gigante,
// como número de camisa.
export function WorkoutHero({
  eyebrow,
  dayKey,
  title,
  detail,
  headingLevel: Heading = 'h2',
  children,
}: {
  eyebrow: string;
  dayKey: string;
  title: string;
  detail: string;
  headingLevel?: 'h1' | 'h2' | 'p';
  children?: ReactNode;
}) {
  return (
    <section className="relative isolate overflow-hidden rounded-3xl bg-accent p-5 text-accent-foreground sm:p-7">
      <span
        aria-hidden
        className="pointer-events-none absolute -right-3 -top-10 -z-10 select-none font-display text-[13rem] font-black leading-none text-accent-foreground/10"
      >
        {dayKey.slice(0, 2)}
      </span>
      <p className="text-sm font-bold">{eyebrow}</p>
      <Heading className="mt-10 max-w-[16ch] font-display text-[2rem] font-extrabold leading-[1.05] tracking-tight">{title}</Heading>
      <p className="mt-2 text-sm font-semibold opacity-80">{detail}</p>
      {children && <div className="mt-5">{children}</div>}
    </section>
  );
}

/** Botão escuro para usar sobre o bloco laranja. */
export const heroButton =
  'h-14 w-full rounded-2xl bg-accent-foreground text-base font-extrabold text-accent shadow-none hover:bg-accent-foreground/90 sm:w-auto sm:px-8';
