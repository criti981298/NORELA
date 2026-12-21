import { fail, now, random, first, rows, run, sql, parsed, text, integer, validateRules, audit } from './core.js';
import { couponView } from './service.js';
const bool = value => value === true || value === 1 ? 1 : 0;
const idList = value => { if (!Array.isArray(value) || value.length>100 || value.some(id=>typeof id!=='string'||!/^[a-f0-9]{32}$/.test(id))) fail(400,'ids','Selecciona ubicaciones válidas para la colección.'); return [...new Set(value)]; };
async function relation(env, table, id, campaign) {
  if (id && !await first(env.DB,`SELECT id FROM ${table} WHERE id=? AND campaign_id=?`,id,campaign)) fail(400,'relation','La recompensa o ubicación debe pertenecer a la misma campaña.');
  return id || null;
}
export function validateRewardConfig(input, type) {
  const value=integer(input.value,0,type==='percent'?100:10000000),minimum_cents=integer(input.minimum_cents??0,0,10000000);
  const cap_cents=integer(input.cap_cents,1,10000000),reserve_cents=integer(input.reserve_cents,1,10000000);
  if (reserve_cents<cap_cents) fail(400,'budget','La reserva de presupuesto debe cubrir el descuento máximo.');
  if (type!=='percent'&&type!=='two_for_one'&&value>cap_cents) fail(400,'cap','El descuento máximo no puede ser menor que la cortesía configurada.');
  return {value,minimum_cents,cap_cents,reserve_cents,max_units:integer(input.max_units??1,1,100),non_stackable:input.non_stackable!==false,conditions:text(input.conditions,2000),product:text(input.product||'',150,false),golden_only:input.golden_only===true};
}
export async function save(env, entity, input, actor) {
  let data;
  if (entity==='campaigns') {
    const start=integer(input.starts_at,0,4102444800),end=integer(input.ends_at,start+1,4102444800);
    const collection=idList(input.collection_stickers||[]);
    if (input.id) { for(const id of collection) await relation(env,'stickers',id,input.id); await relation(env,'rewards',input.collection_reward_id,input.id); }
    else if (collection.length||input.collection_reward_id) fail(400,'collection','Guarda primero la campaña; después asigna sus ubicaciones y recompensa de colección.');
    const messages=Object.fromEntries(['welcome_title','welcome_note','empty_message'].map(k=>[k,text(input.messages?.[k]||'',500,false)]));
    data={name:text(input.name,150),active:bool(input.active),starts_at:start,ends_at:end,max_awards:integer(input.max_awards,1,1000000),max_per_customer:integer(input.max_per_customer??1,1,100),max_attempts:integer(input.max_attempts??5,1,100),cooldown_seconds:integer(input.cooldown_seconds??86400,0,31536000),budget_cents:integer(input.budget_cents,1,100000000),rules:JSON.stringify(validateRules(input.rules)),messages:JSON.stringify(messages),collection_reward_id:input.collection_reward_id||null,collection_stickers:JSON.stringify(collection)};
  } else if(entity==='rewards') {
    const campaign=await first(env.DB,'SELECT id FROM campaigns WHERE id=?',input.campaign_id);
    if (!campaign) fail(400,'campaign','Selecciona una campaña existente.');
    const type=text(input.type,20);
    if (!['percent','fixed','drink','dessert','two_for_one','extra','upgrade','special'].includes(type)) fail(400,'type','Selecciona un tipo de cortesía válido.');
    data={campaign_id:campaign.id,name:text(input.name,150),type,active:bool(input.active),max_awards:integer(input.max_awards,1,1000000),weight:integer(input.weight??1,1,10000),validity_hours:integer(input.validity_hours,1,8760),config:JSON.stringify(validateRewardConfig(input.config||{},type)),rules:JSON.stringify(validateRules(input.rules))};
  } else if(entity==='stickers') {
    if (!await first(env.DB,'SELECT id FROM campaigns WHERE id=?',input.campaign_id)) fail(400,'campaign','Selecciona una campaña existente.');
    const proximity=bool(input.proximity),lat=input.latitude??null,lon=input.longitude??null;
    if ((lat!==null&&(!Number.isFinite(lat)||Math.abs(lat)>90))||(lon!==null&&(!Number.isFinite(lon)||Math.abs(lon)>180))||(proximity&&(lat===null||lon===null))) fail(400,'coordinates','Revisa las coordenadas de la ubicación.');
    if (!['static','dynamic'].includes(input.mode||'static')) fail(400,'mode','Selecciona el tipo de etiqueta.');
    if (input.mode==='dynamic'&&!env.NFC_VERIFY) fail(400,'nfc_configuration','Conecta un verificador de etiquetas dinámicas antes de activarlas.');
    if (!['taza','grano','flor','mesa','luna'].includes(input.stamp||'taza')) fail(400,'stamp','Selecciona un sello disponible.');
    data={campaign_id:input.campaign_id,name:text(input.name,150),active:bool(input.active),location:text(input.location,250),latitude:lat,longitude:lon,proximity,radius_m:integer(input.radius_m??150,10,5000),max_awards:integer(input.max_awards,1,1000000),reward_id:await relation(env,'rewards',input.reward_id,input.campaign_id),golden_reward_id:await relation(env,'rewards',input.golden_reward_id,input.campaign_id),mode:input.mode||'static',clue:text(input.clue||'',500,false),stamp:input.stamp||'taza'};
    if (!input.id) data.token=random();
  } else fail(404,'resource','No encontramos ese apartado.');
  const id=input.id||random(16),columns=Object.keys(data);
  if(input.id) {
    const old=await first(env.DB,`SELECT * FROM ${entity} WHERE id=?`,id);
    if(!old) fail(404,'resource','No encontramos ese registro.');
    if(entity!=='campaigns'&&data.campaign_id!==old.campaign_id) fail(400,'campaign','Para cambiar de campaña, crea un registro nuevo. El historial permanece en su campaña original.');
    const updated=await first(env.DB,`UPDATE ${entity} SET ${columns.map(c=>`${c}=?`).join(',')},version=version+1 WHERE id=? AND version=? RETURNING id`,...Object.values(data),id,integer(input.version,1,100000000));
    if(!updated) fail(409,'version','Otra persona modificó este registro. Recarga antes de guardar.');
  } else await run(env.DB,`INSERT INTO ${entity}(id,${columns.join(',')}) VALUES(${columns.map(()=>'?').join(',')},?)`,id,...Object.values(data));
  await audit(env,actor.email,`${entity}.saved`,id);
  return first(env.DB,`SELECT * FROM ${entity} WHERE id=?`,id);
}
export async function dashboard(env) {
  const [totals,campaigns,rewards,stickers,locations,campaignStats,employees,audits,settings]=await Promise.all([
    first(env.DB,`SELECT (SELECT count(*) FROM stickers WHERE active=1) active_stickers,(SELECT count(*) FROM scans) scans,(SELECT count(DISTINCT customer_id) FROM scans WHERE customer_id IS NOT NULL) participants,(SELECT count(*) FROM coupons) issued,(SELECT count(*) FROM coupons WHERE state='redeemed') redeemed,(SELECT count(*) FROM coupons WHERE state='available' AND expires_at>unixepoch()) pending,(SELECT count(*) FROM coupons WHERE state='expired' OR (state='available' AND expires_at<=unixepoch())) expired,(SELECT coalesce(sum(discount_cents),0) FROM redemptions) discount_cents,(SELECT count(*) FROM audit WHERE action LIKE 'suspicious.%' OR action='claim.rejected') suspicious`),
    rows(env.DB,'SELECT * FROM campaigns ORDER BY created_at DESC'),rows(env.DB,'SELECT * FROM rewards ORDER BY created_at DESC'),rows(env.DB,'SELECT * FROM stickers ORDER BY created_at DESC'),
    rows(env.DB,'SELECT t.id,t.name,t.location,count(s.id) scans FROM stickers t LEFT JOIN scans s ON s.sticker_id=t.id GROUP BY t.id ORDER BY scans DESC'),
    rows(env.DB,`SELECT c.id,c.name,(SELECT count(*) FROM scans s JOIN stickers t ON t.id=s.sticker_id WHERE t.campaign_id=c.id) scans,(SELECT count(*) FROM coupons WHERE campaign_id=c.id) issued,(SELECT count(*) FROM coupons WHERE campaign_id=c.id AND state='redeemed') redeemed FROM campaigns c`),
    rows(env.DB,'SELECT email,role,active FROM employees ORDER BY email'),rows(env.DB,'SELECT * FROM audit ORDER BY id DESC LIMIT 100'),first(env.DB,'SELECT paused FROM settings WHERE id=1')
  ]);
  return {totals,campaigns,rewards,stickers,locations,campaignStats,employees,audits,paused:!!settings.paused};
}
export async function couponSearch(env, query) {
  const term=text(query||'',40,false);
  return (await rows(env.DB,'SELECT c.*,s.name sticker_name FROM coupons c JOIN stickers s ON s.id=c.sticker_id WHERE c.folio LIKE ? ORDER BY c.issued_at DESC LIMIT 100',term.replace(/[%_]/g,'')+'%')).map(c=>({...couponView(c),sticker_name:c.sticker_name,redeemed_by:c.redeemed_by}));
}
export async function adminAction(env,input,actor) {
  if(input.action==='pause') { await run(env.DB,'UPDATE settings SET paused=? WHERE id=1',bool(input.paused)); await audit(env,actor.email,'system.pause',null,{paused:!!input.paused}); return {saved:true}; }
  if(input.action==='rotate') {
    const token=random(),id=text(input.id,32);
    const changed=await first(env.DB,'UPDATE stickers SET token=?,version=version+1 WHERE id=? RETURNING id',token,id);
    if(!changed) fail(404,'sticker','No encontramos ese sello.');
    await audit(env,actor.email,'sticker.rotated',id);return {token};
  }
  if(input.action==='coupon_state') {
    if(!['cancelled','blocked','available'].includes(input.state)) fail(400,'state','Selecciona un estado válido.');
    const id=text(input.id,32),reason=text(input.reason,250);
    const result=await first(env.DB,'UPDATE coupons SET state=? WHERE id=? AND state!=\'redeemed\' AND expires_at>unixepoch() RETURNING id',input.state,id);
    if(!result) fail(409,'state','No se puede cambiar una cortesía canjeada o vencida.');
    await run(env.DB,'DELETE FROM qr_tokens WHERE coupon_id=?',id);await audit(env,actor.email,'coupon.'+input.state,id,{reason});return {saved:true};
  }
  if(input.action==='employee') {
    const email=text(input.email,250).toLowerCase();if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||!['admin','cashier'].includes(input.role)) fail(400,'employee','Revisa el correo y el permiso.');
    if(email===actor.email&&(input.role!=='admin'||!input.active)) fail(400,'employee','No puedes retirar tus propios permisos desde esta sesión.');
    await run(env.DB,'INSERT INTO employees(email,role,active) VALUES(?,?,?) ON CONFLICT(email) DO UPDATE SET role=excluded.role,active=excluded.active',email,input.role,bool(input.active));
    await audit(env,actor.email,'employee.saved',email);return {saved:true};
  }
  if(input.action==='maintenance') {
    await env.DB.batch([
      sql(env.DB,'DELETE FROM sessions WHERE expires_at<unixepoch()'),sql(env.DB,'DELETE FROM challenges WHERE expires_at<unixepoch()'),sql(env.DB,'DELETE FROM grants WHERE expires_at<unixepoch()'),sql(env.DB,'DELETE FROM qr_tokens WHERE expires_at<unixepoch()'),sql(env.DB,'DELETE FROM nfc_nonces WHERE expires_at<unixepoch()'),sql(env.DB,'DELETE FROM rate_limits WHERE expires_at<unixepoch()'),sql(env.DB,'DELETE FROM scans WHERE created_at<unixepoch()-7776000'),sql(env.DB,'DELETE FROM audit WHERE created_at<unixepoch()-15552000'),sql(env.DB,"UPDATE coupons SET state='expired' WHERE state='available' AND expires_at<=unixepoch()")
    ]);await audit(env,actor.email,'system.maintenance');return {saved:true};
  }
  fail(400,'action','No encontramos esa acción.');
}
