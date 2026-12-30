import Link from 'next/link';
import { COMPANY } from '@/lib/legal';

const link = 'underline hover:text-foreground';

/** Resumo mostrado junto dos botões de assinar (Decreto 7.962/2013, arts. 4º e 5º). */
export function PurchaseTerms() {
  return (
    <div className="space-y-2 text-sm text-muted-foreground">
      <p>
        A assinatura renova todo mês até você cancelar, sem multa. Desistiu em até 7 dias da primeira contratação?
        Devolvemos todo o valor.
      </p>
      <p>
        Veja a{' '}
        <Link href="/cancelamento" className={link}>
          Política de Cancelamento
        </Link>{' '}
        e os{' '}
        <Link href="/termos" className={link}>
          Termos de Uso
        </Link>
        .{' '}
        {COMPANY.email && (
          <a href={`mailto:${COMPANY.email}?subject=${encodeURIComponent('Desistir da assinatura em até 7 dias')}`} className={link}>
            Pedir reembolso
          </a>
        )}
      </p>
    </div>
  );
}
