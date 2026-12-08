/**
 * Проверка подписи Telegram Mini App (initData).
 *
 * Telegram подписывает данные так:
 *   secret_key = HMAC_SHA256(key="WebAppData", message=bot_token)
 *   hash       = HMAC_SHA256(key=secret_key,    message=data_check_string)
 * где data_check_string - все поля кроме hash, отсортированные по имени
 * и склеенные через "\n" в виде "key=value".
 *
 * Документация: https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app
 */

const encoder = new TextEncoder();

async function hmac(keyBytes, message) {
  const key = await crypto.subtle.importKey(
    'raw',
    keyBytes,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(message));
  return new Uint8Array(signature);
}

function toHex(bytes) {
  return [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

/** Сравнение строк за постоянное время - чтобы не течь по таймингу. */
function timingSafeEqual(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let index = 0; index < a.length; index += 1) diff |= a.charCodeAt(index) ^ b.charCodeAt(index);
  return diff === 0;
}

export function dataCheckString(initData) {
  return [...initData.entries()]
    .filter(([key]) => key !== 'hash')
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([key, value]) => `${key}=${value}`)
    .join('\n');
}

/**
 * @returns {{ok: boolean, reason?: string, user?: object, authDate?: number}}
 */
export async function verifyInitData(initData, botToken, maxAgeSeconds = 86400, nowSeconds) {
  if (!initData || !botToken) return { ok: false, reason: 'missing_input' };

  const params = new URLSearchParams(initData);
  const hash = params.get('hash');
  if (!hash) return { ok: false, reason: 'no_hash' };

  const secret = await hmac(encoder.encode('WebAppData'), botToken);
  const computed = toHex(await hmac(secret, dataCheckString(params)));
  if (!timingSafeEqual(computed, hash.toLowerCase())) return { ok: false, reason: 'bad_signature' };

  const authDate = Number(params.get('auth_date') || 0);
  const now = nowSeconds ?? Math.floor(Date.now() / 1000);
  if (!authDate || now - authDate > maxAgeSeconds) return { ok: false, reason: 'expired' };

  let user = null;
  try {
    user = JSON.parse(params.get('user') || 'null');
  } catch {
    return { ok: false, reason: 'bad_user' };
  }
  if (!user?.id) return { ok: false, reason: 'no_user' };

  return { ok: true, user, authDate };
}