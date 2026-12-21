export class Problem extends Error {
  constructor(status, code, message) { super(message); Object.assign(this, { status, code }); }
}
export const fail = (status, code, message) => { throw new Problem(status, code, message); };
export const now = () => Math.floor(Date.now() / 1000);
export const random = (bytes = 32) => [...crypto.getRandomValues(new Uint8Array(bytes))].map(v => v.toString(16).padStart(2, '0')).join('');
export const sql = (db, text, ...args) => db.prepare(text).bind(...args);
export const first = (db, text, ...args) => sql(db, text, ...args).first();
export const rows = async (db, text, ...args) => (await sql(db, text, ...args).all()).results;
export const run = (db, text, ...args) => sql(db, text, ...args).run();
export const parsed = (text, fallback = {}) => { try { return JSON.parse(text); } catch { return fallback; } };
export const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const json = (value, status = 200) => new Response(JSON.stringify(value), { status, headers: { 'Content-Type': 'application/json; charset=utf-8' } });
export function privateResponse(response) {
  const h = new Headers(response.headers);
  h.set('Cache-Control', 'no-store, private'); h.set('X-Robots-Tag', 'noindex, nofollow, noarchive');
  h.set('Referrer-Policy', 'no-referrer'); h.set('X-Frame-Options', 'DENY'); h.set('X-Content-Type-Options', 'nosniff');
  h.set('Permissions-Policy', 'camera=(self), geolocation=(self), microphone=()');
  h.set('Content-Security-Policy', "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; media-src 'self' blob:; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
  return new Response(response.body, { status: response.status, headers: h });
}
export function originOf(request, env) {
  const origin = env.APP_ORIGIN;
  if (!origin || new URL(origin).origin !== origin || new URL(request.url).origin !== origin) fail(503, 'configuration', 'Este secreto está descansando. Vuelve a intentarlo más tarde.');
  return origin;
}
export function mutation(request, env) {
  if (request.headers.get('Origin') !== originOf(request, env) || request.headers.get('X-Norela') !== '1' || !request.headers.get('Content-Type')?.startsWith('application/json')) fail(403, 'origin', 'Vuelve a abrir esta página para continuar.');
}
export async function body(request) {
  if (Number(request.headers.get('Content-Length')) > 16384) fail(413, 'size', 'El mensaje es demasiado largo.');
  const reader = request.body?.getReader(); if (!reader) return {};
  let size = 0, text = ''; const decoder = new TextDecoder();
  while (true) { const { done, value } = await reader.read(); if (done) break; size += value.length; if (size > 16384) { await reader.cancel(); fail(413, 'size', 'El mensaje es demasiado largo.'); } text += decoder.decode(value, { stream: true }); }
  let data; try { data = JSON.parse(text + decoder.decode()); } catch { fail(400, 'json', 'No pudimos leer tu solicitud.'); }
  if (!data || typeof data !== 'object' || Array.isArray(data)) fail(400, 'json', 'Revisa los datos e inténtalo de nuevo.');
  return data;
}
export async function key(env, purpose, value) {
  if (!env.IDENTITY_PEPPER || env.IDENTITY_PEPPER.length < 32) fail(503, 'configuration', 'Este secreto está descansando. Vuelve a intentarlo más tarde.');
  const encoder = new TextEncoder();
  const k = await crypto.subtle.importKey('raw', encoder.encode(env.IDENTITY_PEPPER), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return [...new Uint8Array(await crypto.subtle.sign('HMAC', k, encoder.encode(`${purpose}:${value}`)))].map(v => v.toString(16).padStart(2, '0')).join('');
}
export function cookie(request, name) { return (request.headers.get('Cookie') || '').split(';').map(x => x.trim()).find(x => x.startsWith(name + '='))?.slice(name.length + 1) || ''; }
export function setCookie(response, request, name, value, age) {
  response.headers.append('Set-Cookie', `${name}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${age}${new URL(request.url).protocol === 'https:' ? '; Secure' : ''}`);
  return response;
}
export async function customer(request, env, required = true) {
  const token = cookie(request, 'norela_session');
  const session = /^[a-f0-9]{64}$/.test(token) ? await first(env.DB, 'SELECT customer_id,id FROM sessions WHERE id=? AND expires_at>?', await key(env, 'session', token), now()) : null;
  if(session) return session.customer_id;
  const device=cookie(request,'norela_device');
  const visitor=/^[a-f0-9]{64}$/.test(device)?await first(env.DB,'SELECT id FROM customers WHERE phone_key=?','browser:'+await key(env,'visitor',device)):null;
  if(!visitor&&required) fail(401,'identity','Abre de nuevo el sello en este navegador para guardar tu carta.');
  return visitor?.id||null;
}
export async function audit(env, actor, action, target = null, detail = {}) { await run(env.DB, 'INSERT INTO audit(actor,action,target,detail) VALUES(?,?,?,?)', actor, action, target, JSON.stringify(detail)); }
export async function limit(env, scope, identity, max, seconds) {
  const bucket = Math.floor(now() / seconds), id = await key(env, 'limit', `${scope}:${identity}:${bucket}`);
  const result = await first(env.DB, 'INSERT INTO rate_limits(key,hits,expires_at) VALUES(?,1,?) ON CONFLICT(key) DO UPDATE SET hits=hits+1 RETURNING hits', id, (bucket + 1) * seconds);
  if (result.hits > max) { if (result.hits === max + 1) await audit(env, id.slice(0, 16), 'suspicious.rate_limit', scope); fail(429, 'rate_limit', 'Hagamos una pequeña pausa. Intenta de nuevo más tarde.'); }
}
export const ipKey = (request, env) => key(env, 'ip-' + new Date().toISOString().slice(0, 7), request.headers.get('CF-Connecting-IP') || 'local');
export function text(value, max = 250, required = true) { if (typeof value !== 'string' || value.length > max || (required && !value.trim())) fail(400, 'validation', 'Revisa los textos y campos obligatorios.'); return value.trim(); }
export function integer(value, min, max) { if (!Number.isSafeInteger(value) || value < min || value > max) fail(400, 'validation', `Usa un número entero entre ${min} y ${max}.`); return value; }
export function schedule(rules, timestamp = now()) {
  if (!rules || !Object.keys(rules).length) return true;
  const zone = rules.timezone || 'America/Mexico_City';
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: zone, weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(timestamp * 1000));
  const get = type => parts.find(p => p.type === type)?.value;
  const day = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].indexOf(get('weekday'));
  if (rules.weekdays?.length && !rules.weekdays.includes(day)) return false;
  if (!rules.start || !rules.end) return true;
  const time = `${get('hour')}:${get('minute')}`;
  return rules.start <= rules.end ? time >= rules.start && time < rules.end : time >= rules.start || time < rules.end;
}
export function validateRules(rules = {}) {
  const out = {};
  out.timezone = text(rules.timezone || 'America/Mexico_City', 80);
  try { new Intl.DateTimeFormat('en', { timeZone: out.timezone }); } catch { fail(400, 'timezone', 'La zona horaria no es válida.'); }
  if (rules.weekdays !== undefined) { if (!Array.isArray(rules.weekdays) || rules.weekdays.some(d => !Number.isInteger(d) || d < 0 || d > 6)) fail(400, 'days', 'Revisa los días de la semana.'); out.weekdays = [...new Set(rules.weekdays)]; }
  if (rules.start || rules.end) { if (![rules.start, rules.end].every(t => typeof t === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(t)) || rules.start === rules.end) fail(400, 'hours', 'Configura un inicio y un fin de horario diferentes.'); out.start = rules.start; out.end = rules.end; }
  return out;
}
export function distance(a, b) {
  const rad = d => d * Math.PI / 180, dLat = rad(b.latitude - a.latitude), dLon = rad(b.longitude - a.longitude);
  const h = Math.sin(dLat/2)**2 + Math.cos(rad(a.latitude))*Math.cos(rad(b.latitude))*Math.sin(dLon/2)**2;
  const clamped=Math.max(0,Math.min(1,h));
  return 6371000 * 2 * Math.atan2(Math.sqrt(clamped), Math.sqrt(1-clamped));
}
