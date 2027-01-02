import webpush from 'web-push';

let configured = false;

// Configura o web-push com as chaves VAPID (lazy, uma vez por processo).
function getWebPush() {
  if (!configured) {
    const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
    const priv = process.env.VAPID_PRIVATE_KEY;
    if (!pub || !priv) throw new Error('VAPID keys ausentes (NEXT_PUBLIC_VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY)');
    webpush.setVapidDetails(process.env.VAPID_SUBJECT || 'mailto:contato@treinapro.app', pub, priv);
    configured = true;
  }
  return webpush;
}

export type PushPayload = { title: string; body: string; url?: string };

// Serviços de aviso dos navegadores (Chrome e Android, Safari, Firefox, Edge).
const PUSH_HOSTS = /^(fcm\.googleapis\.com|jmt17\.google\.com|([a-z0-9-]+\.)*push\.apple\.com|([a-z0-9-]+\.)*push\.services\.mozilla\.com|([a-z0-9-]+\.)*notify\.windows\.com)$/;

/** O endereço vem do aparelho: sem conferir, o servidor chamaria qualquer site que pedissem. */
export function isPushEndpoint(endpoint: unknown): endpoint is string {
  if (typeof endpoint !== 'string') return false;
  try {
    const url = new URL(endpoint);
    return url.protocol === 'https:' && !url.port && !url.username && !url.password && PUSH_HOSTS.test(url.hostname);
  } catch {
    return false;
  }
}

type Subscription = { endpoint: string; p256dh: string; auth: string };

/** Envia um aviso. Endereço desconhecido falha como inscrição vencida (410), e quem chama a apaga. */
export async function sendPush(s: Subscription, payload: PushPayload) {
  if (!isPushEndpoint(s.endpoint)) throw Object.assign(new Error('Endereço de aviso desconhecido'), { statusCode: 410 });
  await getWebPush().sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(payload));
}
