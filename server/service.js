import { fail, now, random, sql, first, rows, run, parsed, key, cookie, setCookie, json, schedule, distance, audit, limit, integer, text } from './core.js';
const deviceKey=(request,env)=>key(env,'device',cookie(request,'norela_device')||cookie(request,'norela_grant'));

export async function stickerByToken(env, token) {
  if (!/^[a-f0-9]{64}$/.test(token || '')) return null;
  return first(env.DB, 'SELECT * FROM stickers WHERE token=? AND active=1', token);
}
export async function openGrant(request, env, sticker) {
  if (sticker.mode === 'dynamic') {
    // Contrato con un verificador especializado de etiquetas. No aceptar pruebas
    // fabricadas por el navegador ni implementar criptografía NFC ad hoc.
    if (!env.NFC_VERIFY) fail(503, 'nfc_configuration', 'Este secreto aún no está listo para despertar.');
    const result = await env.NFC_VERIFY.fetch('https://nfc-verifier/verify', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ stickerId: sticker.id, url: request.url }) });
    if (!result.ok) fail(403, 'nfc', 'Vuelve a acercar tu celular al sello de Norela.');
    const proof = await result.json();
    if (proof.valid !== true || proof.stickerId !== sticker.id || typeof proof.nonce !== 'string' || proof.nonce.length > 200 || !Number.isSafeInteger(proof.expiresAt) || proof.expiresAt <= now() || proof.expiresAt > now() + 120) fail(403, 'nfc', 'Vuelve a acercar tu celular al sello de Norela.');
    try { await run(env.DB, 'INSERT INTO nfc_nonces(nonce,sticker_id,expires_at) VALUES(?,?,?)', await key(env, 'nfc', proof.nonce), sticker.id, proof.expiresAt); }
    catch { fail(403, 'nfc_reused', 'Este encuentro ya se abrió. Vuelve a acercar tu celular al sello.'); }
  }
  const token = random();
  await run(env.DB, 'INSERT INTO grants(id,sticker_id,sticker_version,expires_at) VALUES(?,?,?,?)', await key(env, 'grant', token), sticker.id, sticker.version, now() + 1800);
  return token;
}
export async function granted(request, env, token) {
  const sticker = await stickerByToken(env, token);
  if (!sticker) fail(404, 'secret_closed', 'Este secreto todavía no puede abrirse.');
  const grant = await first(env.DB, 'SELECT id FROM grants WHERE id=? AND sticker_id=? AND sticker_version=? AND expires_at>?', await key(env, 'grant', cookie(request, 'norela_grant')), sticker.id, sticker.version, now());
  if (!grant) fail(403, 'scan_again', 'Vuelve a abrir el enlace del sello para continuar.');
  return sticker;
}
export async function campaignReady(env, sticker) {
  const campaign = await first(env.DB, 'SELECT * FROM campaigns WHERE id=?', sticker.campaign_id);
  const setting = await first(env.DB, 'SELECT paused FROM settings WHERE id=1');
  if (!campaign || setting.paused || !campaign.active || campaign.starts_at > now() || campaign.ends_at <= now() || !schedule(parsed(campaign.rules))) fail(409, 'sleeping', 'Este secreto está descansando. Su próximo encuentro llegará en otro momento.');
  return campaign;
}
export function proximity(sticker, location) {
  if (!sticker.proximity) return;
  if (!location || !Number.isFinite(location.latitude) || !Number.isFinite(location.longitude) || Math.abs(location.latitude)>90 || Math.abs(location.longitude)>180 || !Number.isFinite(location.accuracy) || location.accuracy<0 || location.accuracy>Math.max(100,sticker.radius_m) || !Number.isFinite(location.timestamp) || Math.abs(Date.now()-location.timestamp)>120000) fail(400, 'location', 'Para este secreto necesitamos una ubicación reciente y precisa. Actívala y vuelve a intentarlo.');
  if (distance(sticker, location)>sticker.radius_m) fail(403, 'far_away', 'Este secreto te espera un poco más cerca del lugar donde lo encontraste.');
}
export async function discover(request, env, input, customerId) {
  const sticker = await granted(request, env, input.token), campaign = await campaignReady(env, sticker);
  const device = await deviceKey(request,env);
  await limit(env, 'discover', device, 15, 3600);
  await run(env.DB, 'INSERT INTO scans(id,sticker_id,customer_id,device_key) SELECT ?,?,?,? WHERE NOT EXISTS(SELECT 1 FROM scans WHERE sticker_id=? AND device_key=? AND created_at>?)', random(16), sticker.id, customerId, device, sticker.id, device, now()-1800);
  const usage = await first(env.DB, 'SELECT (SELECT count(*) FROM coupons WHERE campaign_id=?) campaign,(SELECT count(*) FROM coupons WHERE sticker_id=?) sticker', campaign.id, sticker.id);
  const available=await eligibleRewards(env,campaign,sticker);
  return { campaign_id:campaign.id, name: campaign.name, messages:parsed(campaign.messages), location: sticker.location, proximity: !!sticker.proximity, radius: sticker.proximity ? sticker.radius_m : null, exhausted: usage.campaign>=campaign.max_awards || usage.sticker>=sticker.max_awards || !available.length, golden: !!sticker.golden_reward_id, identified: !!customerId };
}
export async function stamp(request, env, input, customerId) {
  const sticker = await granted(request, env, input.token); await campaignReady(env, sticker); proximity(sticker, input.location);
  await run(env.DB, 'INSERT INTO stamps(customer_id,campaign_id,sticker_id) VALUES(?,?,?) ON CONFLICT DO NOTHING', customerId, sticker.campaign_id, sticker.id);
  await run(env.DB, 'UPDATE scans SET customer_id=? WHERE sticker_id=? AND device_key=? AND customer_id IS NULL AND created_at>?',customerId,sticker.id,await deviceKey(request,env),now()-1800);
  return { saved: true };
}
export function couponView(coupon) {
  return { id:coupon.id, folio:coupon.folio, ...parsed(coupon.snapshot), issued_at:coupon.issued_at, expires_at:coupon.expires_at, state:coupon.state==='available' && coupon.expires_at<=now() ? 'expired' : coupon.state, redeemed_at:coupon.redeemed_at, kind:coupon.kind };
}
export async function ownedCoupon(env, id, customerId) {
  const coupon = await first(env.DB, 'SELECT * FROM coupons WHERE id=? AND customer_id=?', id, customerId);
  if (!coupon) fail(404, 'coupon', 'No encontramos esta cortesía en tu colección.');
  return coupon;
}
export async function wallet(env, customerId) {
  return { identified:true, coupons:(await rows(env.DB, 'SELECT * FROM coupons WHERE customer_id=? ORDER BY issued_at DESC LIMIT 100', customerId)).map(couponView),
    stamps:await rows(env.DB, 'SELECT s.campaign_id,s.sticker_id,s.created_at,t.name,t.location,t.stamp FROM stamps s JOIN stickers t ON t.id=s.sticker_id WHERE s.customer_id=? ORDER BY s.created_at', customerId),
    collections:await rows(env.DB, 'SELECT id,name,collection_stickers,max_per_customer FROM campaigns WHERE collection_reward_id IS NOT NULL AND EXISTS(SELECT 1 FROM stamps WHERE customer_id=? AND campaign_id=campaigns.id)', customerId) };
}
function choose(rewards) {
  const total = rewards.reduce((sum, reward)=>sum+reward.weight,0);
  let choice = crypto.getRandomValues(new Uint32Array(1))[0]/4294967296*total;
  return rewards.find(reward => (choice -= reward.weight)<0) || rewards.at(-1);
}
export function rewardSnapshot(reward) { return { name:reward.name, type:reward.type, ...parsed(reward.config), rules:parsed(reward.rules) }; }
async function eligibleRewards(env,campaign,sticker,collection=false) {
  let rewards=await rows(env.DB,'SELECT r.* FROM rewards r WHERE campaign_id=? AND active=1 AND (SELECT count(*) FROM coupons WHERE reward_id=r.id)<max_awards',campaign.id);
  const spent=await first(env.DB,'SELECT coalesce(sum(reserved_cents),0) amount FROM coupons WHERE campaign_id=?',campaign.id);
  rewards=rewards.filter(r=>schedule(parsed(r.rules))&&parsed(r.config).reserve_cents<=campaign.budget_cents-spent.amount);
  const forced=collection?campaign.collection_reward_id:sticker.golden_reward_id||sticker.reward_id;
  if(forced) return rewards.filter(r=>r.id===forced);
  return rewards.filter(r=>r.id!==campaign.collection_reward_id&&!parsed(r.config).golden_only);
}
function claimProblem(error) {
  const message = String(error?.message || error);
  if (/cooldown/.test(message)) fail(409, 'cooldown', 'Tu próximo encuentro necesita un poco de tiempo. Consulta las condiciones y conserva tu cortesía guardada.');
  if (/customer_limit|collection_once/.test(message)) fail(409, 'already', 'Ya guardaste una cortesía de este secreto. Puedes verla en tu colección.');
  if (/collection_incomplete/.test(message)) fail(409, 'collection', 'Todavía quedan sellos por descubrir para completar esta colección.');
  if (/empty/.test(message)) fail(409, 'exhausted', 'Llegaste a un lugar especial. Este secreto ya fue descubierto, pero todavía quedan otros escondidos esperando por ti.');
  if (/paused|changed/.test(message)) fail(409, 'changed', 'El secreto acaba de cambiar. Vuelve a abrirlo para descubrir qué te espera.');
  throw error;
}
export async function claim(request, env, input, customerId, collection = false) {
  const sticker = await granted(request, env, input.token), campaign = await campaignReady(env, sticker);
  proximity(sticker, input.location);
  const requestKey = text(input.request_key, 64);
  if (!/^[a-f0-9-]{20,64}$/.test(requestKey)) fail(400, 'request', 'Vuelve a abrir este secreto para continuar.');
  const existing = await first(env.DB, 'SELECT * FROM coupons WHERE customer_id=? AND campaign_id=? AND request_key=?', customerId,campaign.id,requestKey);
  if (existing) return { coupon:couponView(existing), clue:sticker.clue };
  if(collection){const previous=await first(env.DB,"SELECT * FROM coupons WHERE customer_id=? AND campaign_id=? AND kind='collection'",customerId,campaign.id);if(previous)return {coupon:couponView(previous),clue:sticker.clue};}
  await limit(env, 'claim', customerId, 15, 600);
  await limit(env, 'claim-device',await deviceKey(request,env),30,3600);
  if (!collection) {
    const previous = await first(env.DB, 'SELECT * FROM coupons WHERE customer_id=? AND campaign_id=? AND kind=\'standard\' ORDER BY issued_at DESC LIMIT 1',customerId,campaign.id);
    if (previous && campaign.max_per_customer===1) return { coupon:couponView(previous),clue:sticker.clue };
    const participation = await first(env.DB, 'INSERT INTO participations(id,customer_id,campaign_id,request_key) SELECT ?,?,?,? WHERE (SELECT count(*) FROM participations WHERE customer_id=? AND campaign_id=?)<? ON CONFLICT(customer_id,campaign_id,request_key) DO UPDATE SET request_key=excluded.request_key RETURNING id',random(16),customerId,campaign.id,requestKey,customerId,campaign.id,campaign.max_attempts);
    if (!participation) fail(409,'attempts','Ya exploraste este secreto por ahora. Tus cortesías guardadas siguen en tu colección.');
  }
  const rewards=await eligibleRewards(env,campaign,sticker,collection);
  if (!rewards.length) fail(409,'exhausted','Llegaste a un lugar especial. Este secreto ya fue descubierto, pero todavía quedan otros escondidos esperando por ti.');
  const reward = choose(rewards), snapshot = rewardSnapshot(reward), id = random(16);
  snapshot.recipient_name=text(input.name||'',80,false);
  if(/[\u0000-\u001f\u007f]/.test(snapshot.recipient_name)) fail(400,'name','Escribe tu nombre en una sola línea.');
  const expires = Math.min(now()+reward.validity_hours*3600,campaign.ends_at);
  if (expires<=now()) fail(409,'expired','Este secreto acaba de cerrar.');
  try {
    await run(env.DB, `INSERT INTO coupons(id,folio,customer_id,campaign_id,sticker_id,reward_id,request_key,kind,campaign_version,sticker_version,reward_version,snapshot,reserved_cents,issued_at,expires_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,id,random(8).toUpperCase(),customerId,campaign.id,sticker.id,reward.id,requestKey,collection?'collection':'standard',campaign.version,sticker.version,reward.version,JSON.stringify(snapshot),snapshot.reserve_cents,now(),expires);
  } catch (error) {
    const retry = await first(env.DB,'SELECT * FROM coupons WHERE customer_id=? AND campaign_id=? AND request_key=?',customerId,campaign.id,requestKey);
    if (retry) return {coupon:couponView(retry),clue:sticker.clue};
    await audit(env,customerId,'claim.rejected',sticker.id,{reason:String(error.message).includes('customer_limit')?'customer_limit':'policy'});
    claimProblem(error);
  }
  return { coupon:couponView(await ownedCoupon(env,id,customerId)),clue:sticker.clue };
}
export async function issueQR(env, couponId, customerId) {
  const coupon = await ownedCoupon(env,couponId,customerId);
  if (coupon.state!=='available' || coupon.expires_at<=now()) fail(409,'coupon_unavailable','Esta cortesía ya no está disponible para canjear.');
  await limit(env,'qr',customerId,6,60);
  const token = random(24),expires = Math.min(now()+30,coupon.expires_at);
  await env.DB.batch([sql(env.DB,'DELETE FROM qr_tokens WHERE coupon_id=?',coupon.id),sql(env.DB,'INSERT INTO qr_tokens(id,coupon_id,expires_at,created_at) VALUES(?,?,?,?)',await key(env,'qr',token),coupon.id,expires,now())]);
  return { payload:`norela:v1:${token}`,expires_at:expires,server_time:now() };
}
export async function previewQR(env, payload) {
  if (typeof payload!=='string' || !/^norela:v1:[a-f0-9]{48}$/.test(payload)) fail(400,'qr','Este código no corresponde a una cortesía de Norela.');
  const qrKey = await key(env,'qr',payload.slice(10));
  const coupon = await first(env.DB,'SELECT c.* FROM qr_tokens q JOIN coupons c ON c.id=q.coupon_id WHERE q.id=? AND q.expires_at>?',qrKey,now());
  if (!coupon || coupon.state!=='available' || coupon.expires_at<=now()) fail(409,'qr_expired','El QR venció o la cortesía ya no está disponible. Pide al cliente que muestre uno nuevo.');
  return { coupon,qrKey };
}
export function discount(snapshot, total, units=1) {
  integer(total,0,100000000);integer(units,1,100);
  if (total<snapshot.minimum_cents) fail(400,'minimum','La compra no alcanza el mínimo de esta cortesía.');
  let value;
  if (snapshot.type==='percent') value=Math.floor(total*snapshot.value/100);
  else if (snapshot.type==='two_for_one') { if(units<2) fail(400,'units','El 2×1 requiere al menos dos unidades elegibles.'); value=Math.min(Math.floor(units/2),snapshot.max_units)*snapshot.value; }
  else value=snapshot.value;
  return Math.min(value,snapshot.cap_cents,total);
}
export async function redeem(env, input, employee) {
  const {coupon,qrKey}=await previewQR(env,input.payload),snapshot=parsed(coupon.snapshot);
  const total=integer(input.receipt_total_cents,0,100000000),amount=discount(snapshot,total,input.eligible_units??1);
  const reference=text(input.reference,100);
  if (snapshot.non_stackable && input.other_promotion!==false) fail(400,'stacking','Confirma que la compra no tiene otra promoción aplicada.');
  if (!schedule(snapshot.rules)) fail(409,'hours','Esta cortesía no se puede canjear en este horario.');
  try { await run(env.DB,'INSERT INTO redemptions(id,coupon_id,qr_key,employee,receipt_total_cents,discount_cents,reference,created_at) VALUES(?,?,?,?,?,?,?,?)',random(16),coupon.id,qrKey,employee.email,total,amount,reference,now()); }
  catch(error) { if (/coupon_unavailable|qr_expired|UNIQUE/.test(String(error.message))) fail(409,'used','El cupón o el QR ya no están disponibles. No se aplicó un segundo canje.'); if(/paused/.test(String(error.message))) fail(409,'paused','Las promociones están pausadas.'); throw error; }
  return {redeemed:true,discount_cents:amount,folio:coupon.folio};
}
