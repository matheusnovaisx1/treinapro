import { expect, it } from 'vitest';
import { isPushEndpoint, sendPush } from './push';

it('aceita os serviços de aviso dos navegadores', () => {
  for (const url of [
    'https://fcm.googleapis.com/fcm/send/abc',
    'https://web.push.apple.com/abc',
    'https://updates.push.services.mozilla.com/wpush/v2/abc',
    'https://db5p.notify.windows.com/w/?token=abc',
  ])
    expect(isPushEndpoint(url), url).toBe(true);
});

it('recusa qualquer outro endereço', async () => {
  for (const url of [
    'https://exemplo.com/x',
    'http://fcm.googleapis.com/x',
    'https://fcm.googleapis.com.exemplo.com/x',
    'https://fcm.googleapis.com@exemplo.com/x',
    'https://fcm.googleapis.com:8443/x',
    'https://notify.windows.com.exemplo.com/x',
    'https://meupush.apple.com/x',
    'http://169.254.169.254/latest',
    'nada',
    null,
  ])
    expect(isPushEndpoint(url), String(url)).toBe(false);
  await expect(sendPush({ endpoint: 'https://exemplo.com/x', p256dh: 'a', auth: 'b' }, { title: '', body: '' })).rejects.toMatchObject({ statusCode: 410 });
});
