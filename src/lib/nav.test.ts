import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import manifest from '../../app/manifest';
import { areaOf, moreHref, NAV, tabsOf, type Who } from './nav';

const all = Object.keys(NAV) as Who[];

describe('menu', () => {
  it('só aponta para telas que existem', () => {
    for (const who of all) {
      for (const area of [...NAV[who].main, ...NAV[who].more]) {
        for (const path of area.paths) expect(existsSync(`app${path}/page.tsx`), path).toBe(true);
      }
      expect(existsSync(`app${moreHref(who)}/page.tsx`)).toBe(true);
    }
  });

  it('fica todo dentro do app instalado, para o iPhone não mostrar as barras do navegador', () => {
    const { scope, start_url } = manifest();
    const paths = all.flatMap((who) => [...NAV[who].main, ...NAV[who].more].flatMap((area) => area.paths));
    for (const path of [start_url!, '/login', '/cadastro', ...paths]) expect(path.startsWith(scope!), path).toBe(true);
  });

  it('cabe na barra de baixo, junto de "Perfil"', () => {
    for (const who of all) expect(NAV[who].main.length).toBeLessThanOrEqual(4);
  });

  it('marca a área certa em telas internas', () => {
    expect(areaOf('aluno', '/aluno/treinos/123')?.label).toBe('Treinos');
    expect(areaOf('aluno', '/aluno/grupos/123')?.label).toBe('Rank');
    expect(areaOf('aluno', '/aluno/chat')?.label).toBe('Personal');
    expect(areaOf('solo', '/aluno/personais')?.label).toBe('Personal');
    expect(areaOf('personal', '/personal/alunos/123/treino/novo')?.label).toBe('Alunos');
    expect(areaOf('personal', '/personal/configuracoes/plano')?.label).toBe('Planos');
    expect(areaOf('personal', '/personal/configuracoes/marca')?.label).toBe('Minha conta');
    expect(areaOf('personal', '/personal/mais')).toBeUndefined();
  });

  it('esconde Desafios de quem não tem personal', () => {
    expect(tabsOf('aluno', '/aluno/rank').map((t) => t.label)).toEqual(['Rank', 'Amigos', 'Grupos', 'Desafios']);
    expect(tabsOf('solo', '/aluno/rank').map((t) => t.label)).toEqual(['Rank', 'Amigos', 'Grupos']);
  });
});
