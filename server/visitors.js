import { fail, now, random, first, run, key, cookie, customer, setCookie, json, audit, limit, ipKey } from './core.js';
import { granted, campaignReady } from './service.js';

// El nombre es solamente presentación. El límite se vincula al identificador
// aleatorio HttpOnly del navegador; nunca se deduce una identidad del nombre.
export async function startVisitor(request, env, input) {
  const sticker=await granted(request,env,input.token);
  await campaignReady(env,sticker);
  const device=cookie(request,'norela_device');
  if(!/^[a-f0-9]{64}$/.test(device)) fail(403,'browser','Vuelve a abrir el sello y permite las cookies para guardar tu carta.');
  const deviceKey=await key(env,'visitor',device);
  await limit(env,'visitor-device',deviceKey,15,3600);
  await limit(env,'visitor-ip',await ipKey(request,env),40,3600);
  let id=await customer(request,env,false);
  if(!id){
    // phone_key es el campo único heredado. El prefijo separa los visitantes
    // actuales de las identidades telefónicas anteriores, que se conservan.
    const visitor=await first(env.DB,'INSERT INTO customers(id,phone_key) VALUES(?,?) ON CONFLICT(phone_key) DO UPDATE SET phone_key=excluded.phone_key RETURNING id',random(16),'browser:'+deviceKey);
    id=visitor.id;
  }
  const token=random();
  await run(env.DB,'INSERT INTO sessions(id,customer_id,expires_at) VALUES(?,?,?)',await key(env,'session',token),id,now()+604800);
  await audit(env,id,'visitor.opened',sticker.id);
  return setCookie(json({identified:true}),request,'norela_session',token,604800);
}
