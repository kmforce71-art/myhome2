import crypto from 'node:crypto';

// A dedicated signing key is preferred. When only the OAuth secret is configured,
// derive a separate signing key with an application-specific context.
const secret = () => {
  if (process.env.ADMIN_SESSION_SECRET) return process.env.ADMIN_SESSION_SECRET;
  if (!process.env.GITHUB_CLIENT_SECRET || process.env.GITHUB_CLIENT_SECRET.length < 32) return '';
  return crypto.createHmac('sha256', process.env.GITHUB_CLIENT_SECRET).update('gaetomom-admin-session-v1').digest('hex');
};
export const adminLogin = () => process.env.ADMIN_GITHUB_LOGIN || 'kmforce71-art';
const signature = value => crypto.createHmac('sha256', secret()).update(value).digest('base64url');
export function seal(value) {
  if (secret().length < 32) throw new Error('관리자 로그인 설정이 필요합니다.');
  const payload = Buffer.from(JSON.stringify(value)).toString('base64url');
  return `${payload}.${signature(payload)}`;
}
export function unseal(value) {
  try {
    const [payload, sig, extra] = (value || '').split('.');
    if (!payload || !sig || extra || secret().length < 32) return null;
    const expected = Buffer.from(signature(payload)); const actual = Buffer.from(sig);
    if (actual.length !== expected.length || !crypto.timingSafeEqual(actual, expected)) return null;
    const data = JSON.parse(Buffer.from(payload, 'base64url'));
    return data.exp > Date.now() ? data : null;
  } catch { return null; }
}
export function cookie(req, name) {
  const part = (req.headers.cookie || '').split(';').map(x => x.trim()).find(x => x.startsWith(`${name}=`));
  return part ? part.slice(name.length + 1) : '';
}
export function setCookie(res, name, value, age) {
  res.setHeader('Set-Cookie', `${name}=${value}; Path=/; Max-Age=${age}; HttpOnly; Secure; SameSite=Lax`);
}
export function session(req) {
  const s = unseal(cookie(req, 'gaeto_admin'));
  return s && s.user && s.user === adminLogin() ? s : null;
}
export function sameOrigin(req) {
  const origin = req.headers.origin;
  return origin && origin === `https://${req.headers.host}`;
}
