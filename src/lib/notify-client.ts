/**
 * Pede ao servidor para avisar a outra pessoa no celular. É um extra: se falhar, o
 * que foi salvo continua salvo, então o erro é ignorado.
 */
export function notifyServer(tipo: 'mensagem' | 'treino' | 'concluido' | 'aula' | 'pagamento' | 'torcida', ids: string[]) {
  fetch('/api/avisos', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ tipo, ids }),
    keepalive: true, // a tela costuma mudar logo depois
  }).catch(() => {});
}
