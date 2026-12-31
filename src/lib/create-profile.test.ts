import { describe, expect, it } from 'vitest';
import { firstScreen, inviterCode } from './create-profile';

describe('firstScreen', () => {
  it('sem convite, cada conta vai para a sua tela', () => {
    expect(firstScreen('aluno')).toBe('/aluno/rotina');
    expect(firstScreen('personal', 'tp_amigo=abc')).toBe('/personal/dashboard');
  });
  it('quem veio de um convite vai direto a ele', () => {
    expect(firstScreen('aluno', 'x=1; tp_amigo=72c520aeb0dc')).toBe('/aluno/rank?aba=amigos');
    expect(firstScreen('aluno', 'tp_amigo=a; tp_grupo=b')).toBe('/aluno/grupos');
    expect(firstScreen('aluno', 'outro_tp_amigo=a; tp_amigo=')).toBe('/aluno/rotina');
  });
});

it('inviterCode só aceita um código de amigo válido', () => {
  expect(inviterCode('x=1; tp_amigo=72c520aeb0dc')).toBe('72c520aeb0dc');
  expect(inviterCode('tp_amigo=abc')).toBeUndefined();
  expect(inviterCode('outro_tp_amigo=72c520aeb0dc')).toBeUndefined();
});
