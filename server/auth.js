import { createRemoteJWKSet, jwtVerify } from 'jose';
import { fail, first } from './core.js';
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
