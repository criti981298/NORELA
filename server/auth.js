import { createRemoteJWKSet, jwtVerify } from 'jose';
import { parsePhoneNumberFromString } from 'libphonenumber-js/max';
import { Problem, fail, now, random, first, run, key, cookie, setCookie, json, text, audit, limit, ipKey } from './core.js';
const keysets = new Map();
export async function staff(request, env, admin = false) {
  if (!/^[a-z0-9-]+\.cloudflareaccess\.com$/.test(env.ACCESS_TEAM_DOMAIN || '') || !env.ACCESS_AUD) fail(503, 'staff_configuration', 'El acceso del equipo todavía no está configurado.');
  const assertion = request.headers.get('Cf-Access-Jwt-Assertion');
  if (!assertion) fail(401, 'staff_identity', 'Accede con tu cuenta autorizada de Norela.');
  const issuer = `https://${env.ACCESS_TEAM_DOMAIN}`;
  if (!keysets.has(issuer)) keysets.set(issuer, createRemoteJWKSet(new URL(`${issuer}/cdn-cgi/access/certs`)));
  let payload;
  try { ({ payload } = await jwtVerify(assertion, keysets.get(issuer), { issuer, audience: env.ACCESS_AUD, algorithms: ['RS256'], requiredClaims: ['exp','iat','sub','email'] })); }
  catch { fail(401, 'staff_identity', 'Tu sesión del equipo venció. Vuelve a ingresar.'); }
  return staffPermissions(env, payload.email, admin);
}
export async function staffPermissions(env, email, admin = false) {
  email = typeof email === 'string' ? email.toLowerCase() : '';
  const employee = await first(env.DB, 'SELECT role,active FROM employees WHERE email=?', email);
  const bootstrap = (env.BOOTSTRAP_ADMINS || '').toLowerCase().split(',').map(s => s.trim()).includes(email);
  const role = employee ? (employee.active ? employee.role : null) : bootstrap ? 'admin' : null;
  if (!role || (admin && role !== 'admin')) fail(403, 'permission', 'Esta acción requiere una cuenta con los permisos correspondientes.');
  return { email, role };
}
async function twilio(env, endpoint, fields) {
  if (!/^AC[a-f0-9]{32}$/i.test(env.TWILIO_ACCOUNT_SID || '') || !/^VA[a-f0-9]{32}$/i.test(env.TWILIO_VERIFY_SERVICE_SID || '') || !env.TWILIO_AUTH_TOKEN) fail(503, 'phone_configuration', 'La verificación por mensaje todavía no está disponible. Intenta más tarde.');
  const response = await fetch(`https://verify.twilio.com/v2/Services/${env.TWILIO_VERIFY_SERVICE_SID}/${endpoint}`, {
    method: 'POST', headers: { Authorization: 'Basic ' + btoa(`${env.TWILIO_ACCOUNT_SID}:${env.TWILIO_AUTH_TOKEN}`), 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(fields), signal: AbortSignal.timeout(12000)
  });
  const data = await response.json();
  if (!response.ok) throw new Problem(400, 'verification', 'No pudimos verificar el mensaje. Revisa tu número o solicita un código nuevo.');
  return data;
}
export async function sendCode(request, env, input) {
  if (input.consent !== true) fail(400, 'consent', 'Necesitamos tu autorización para verificar el número y cuidar tus recompensas.');
  const entered = text(input.phone, 16), number = parsePhoneNumberFromString(entered);
  if (!/^\+[1-9]\d{7,14}$/.test(entered) || !number?.isValid() || !(env.PHONE_COUNTRIES || '52').split(',').map(s=>s.trim()).includes(number.countryCallingCode)) fail(400, 'phone', 'Escribe tu número con lada de país, por ejemplo +52 y los diez dígitos.');
  const phone = number.number;
  const phoneKey = await key(env, 'phone', phone), ip = await ipKey(request, env);
  await limit(env, 'sms-ip', ip, 8, 3600); await limit(env, 'sms-phone', phoneKey, 3, 3600); await limit(env, 'sms-global', 'all', 100, 3600);
  const browser = random(), id = random(16), result = await twilio(env, 'Verifications', { To: phone, Channel: 'sms', Locale: 'es' });
  await run(env.DB, 'INSERT INTO challenges(id,phone_key,provider_sid,browser_key,expires_at) VALUES(?,?,?,?,?)', id, phoneKey, result.sid, await key(env, 'browser', browser), now() + 600);
  return setCookie(json({ challenge: id }), request, 'norela_verification', browser, 600);
}
export async function checkCode(request, env, input) {
  const id = text(input.challenge, 32), code = text(input.code, 10);
  if (!/^\d{4,10}$/.test(code)) fail(400, 'verification', 'Revisa el código que recibiste.');
  await limit(env, 'code-ip', await ipKey(request, env), 20, 600);
  await limit(env, 'code-challenge', id, 5, 600);
  const challenge = await first(env.DB, 'SELECT * FROM challenges WHERE id=? AND browser_key=? AND used=0 AND expires_at>?', id, await key(env, 'browser', cookie(request, 'norela_verification')), now());
  if (!challenge) fail(400, 'verification', 'Solicita un código nuevo para continuar.');
  const result = await twilio(env, 'VerificationCheck', { VerificationSid: challenge.provider_sid, Code: code });
  if (result.status !== 'approved' || result.valid !== true) fail(400, 'verification', 'Ese código no coincide. Revisa el mensaje e inténtalo de nuevo.');
  const consumed = await first(env.DB, 'UPDATE challenges SET used=1 WHERE id=? AND used=0 AND expires_at>? RETURNING id', id, now());
  if (!consumed) fail(409, 'verification', 'Este código ya se utilizó. Solicita uno nuevo.');
  const existing = await first(env.DB, 'INSERT INTO customers(id,phone_key) VALUES(?,?) ON CONFLICT(phone_key) DO UPDATE SET phone_key=excluded.phone_key RETURNING id', random(16), challenge.phone_key);
  const token = random();
  await run(env.DB, 'INSERT INTO sessions(id,customer_id,expires_at) VALUES(?,?,?)', await key(env, 'session', token), existing.id, now() + 604800);
  await audit(env, existing.id, 'identity.verified');
  const response = setCookie(json({ verified: true }), request, 'norela_session', token, 604800);
  return setCookie(response, request, 'norela_verification', '', 0);
}
