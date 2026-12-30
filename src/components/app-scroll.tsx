'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';

const positions = new Map<string, number>();
// Cada passo do histórico tem uma chave própria, que se repete ao voltar. Existe no
// Safari 26.2 em diante; sem ela, a tela só abre do começo.
const historyKey = () =>
  (window as { navigation?: { currentEntry?: { key: string } | null } }).navigation?.currentEntry?.key ?? '';

/**
 * Área que rola. No app da Tela de Início do iPhone (`html.tp-app`, em globals.css)
 * a página fica parada e só esta área rola; nos outros casos é uma div comum.
 */
export function AppScroll({ className, children }: { className?: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  const page = useRef('');

  useEffect(() => {
    if (!document.documentElement.classList.contains('tp-app')) return;
    const el = ref.current!;
    const save = () => page.current === location.pathname && positions.set(historyKey(), el.scrollTop);
    // O teclado do iPhone empurra a página para cima e às vezes não devolve.
    let timer: ReturnType<typeof setTimeout>;
    const settle = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (!document.activeElement?.matches('input, textarea, select, [contenteditable="true"]')) window.scrollTo(0, 0);
      }, 100);
    };
    el.addEventListener('scroll', save, { passive: true });
    document.addEventListener('focusout', settle);
    window.visualViewport?.addEventListener('resize', settle);
    return () => {
      clearTimeout(timer);
      el.removeEventListener('scroll', save);
      document.removeEventListener('focusout', settle);
      window.visualViewport?.removeEventListener('resize', settle);
    };
  }, []);

  // O navegador só guarda a rolagem da janela; ao voltar, devolvemos a desta área.
  useEffect(() => {
    if (!document.documentElement.classList.contains('tp-app')) return;
    const el = ref.current!;
    const target = (historyKey() && positions.get(historyKey())) || 0;
    let tries = 0;
    let frame = 0;
    const apply = () => {
      el.scrollTop = target;
      if (Math.abs(el.scrollTop - target) > 1 && tries++ < 60) frame = requestAnimationFrame(apply);
      else page.current = pathname;
    };
    apply();
    return () => cancelAnimationFrame(frame);
  }, [pathname]);

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}
