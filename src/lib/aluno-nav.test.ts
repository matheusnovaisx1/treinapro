import { expect, it } from 'vitest';
import { MAIN_NAV, visibleTo } from './aluno-nav';

it.each([true, false])('mostra Amigos entre Início e Treinos (solo = %s)', solo => {
  const links = visibleTo(MAIN_NAV, solo);
  expect(links.map(item => item.label)).toEqual(['Início', 'Amigos', 'Treinos', 'Rank', ...(solo ? [] : ['Chat'])]);
  expect(links[1].href).toBe('/aluno/amigos');
});
