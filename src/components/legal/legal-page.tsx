import type { ReactNode } from 'react';
import Link from 'next/link';
import { COMPANY, COMPANY_LABELS, LEGAL_UPDATED_AT, legalReady, type CompanyField } from '@/lib/legal';

/** Dado da empresa; mostra um marcador destacado enquanto não for preenchido em src/lib/legal.ts. */
export function Empresa({ campo }: { campo: CompanyField }) {
  const value = COMPANY[campo];
  if (value) return <>{value}</>;
  return <mark className="rounded border border-accent/50 bg-accent/10 px-1 text-foreground">[preencher: {COMPANY_LABELS[campo]}]</mark>;
}

export function LegalSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3 [&_a]:text-foreground [&_a]:underline [&_strong]:text-foreground [&_ul]:list-disc [&_ul]:space-y-1.5 [&_ul]:pl-5">
      <h2 className="font-display text-lg font-semibold text-foreground">{title}</h2>
      {children}
    </section>
  );
}

export function LegalPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="container max-w-2xl py-16">
      <Link href="/" className="text-sm text-muted-foreground hover:underline">
        ← Voltar
      </Link>
      <h1 className="mt-4 font-display text-3xl font-bold">{title}</h1>
      <p className="mt-2 text-sm text-muted-foreground">Última atualização: {LEGAL_UPDATED_AT}</p>
      {!legalReady() && (
        <p role="note" className="mt-6 rounded-md border border-accent/50 bg-accent/10 p-4 text-sm">
          <strong>Versão preliminar.</strong> Os trechos destacados serão preenchidos antes da abertura das vendas.
        </p>
      )}
      <div className="mt-8 space-y-8 text-sm leading-relaxed text-muted-foreground">{children}</div>
    </main>
  );
}
