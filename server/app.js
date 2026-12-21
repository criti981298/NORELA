import { fail, Problem, now, random, first, rows, run, body, json, privateResponse, originOf, mutation, customer, cookie, key, setCookie, limit, ipKey } from './core.js';
import { staff, sendCode, checkCode } from './auth.js';
import { stickerByToken, openGrant, granted, discover, stamp, claim, wallet, issueQR, ownedCoupon, couponView, previewQR, redeem } from './service.js';
import { save, dashboard, couponSearch, adminAction } from './admin.js';
import { experience, administration } from './templates.js';
const html = (value,status=200)=>new Response(value,{status,headers:{'Content-Type':'text/html; charset=utf-8'}});
export async function handle(request, bindings, fallback=()=>new Response('Not found',{status:404})) {
  const url=new URL(request.url),path=url.pathname.replace(/\/$/,'');
  if(!/^\/(secreto|api\/secretos|privado\/secretos)(\/|$)/.test(path)) return fallback();
  const env={...bindings,DB:bindings.DB?.withSession?bindings.DB.withSession('first-primary'):bindings.DB};
  try {
    originOf(request,env);
    if(!env.DB) fail(503,'configuration','Estamos preparando los secretos de la casa. Vuelve más tarde.');
    if(!['GET','POST'].includes(request.method)) fail(405,'method','Esta acción no está disponible.');
    if(request.method==='POST') mutation(request,env);
    if(path==='/privado/secretos'&&request.method==='GET') return privateResponse(html(administration(await staff(request,env))));
    if(path.startsWith('/secreto')&&request.method==='GET') {
      await limit(env,'entry',await ipKey(request,env),120,600);
      if(/^\/secreto\/mi-cupon\/[a-f0-9]{32}$/.test(path)) {
        if(!await first(env.DB,'SELECT id FROM coupons WHERE id=?',path.split('/').at(-1))) return privateResponse(html(experience({closed:true,message:'No encontramos esta carta. Vuelve al sello donde empezó tu encuentro.'}),404));
        return privateResponse(html(experience({coupon:true})));
      }
      const token=path.split('/')[2],sticker=path.split('/').length===3?await stickerByToken(env,token):null;
      if(!sticker) return privateResponse(html(experience({closed:true,message:'Este sello no está disponible. Ninguna cortesía se ha utilizado.'}),404));
      const grant=await openGrant(request,env,sticker);
      const response=setCookie(html(experience()),request,'norela_grant',grant,1800);
      if(!/^[a-f0-9]{64}$/.test(cookie(request,'norela_device'))) setCookie(response,request,'norela_device',random(),7776000);
      return privateResponse(response);
    }
    if(!path.startsWith('/api/secretos/')) fail(404,'route','No encontramos ese secreto.');
    await limit(env,'api',await ipKey(request,env),240,600);
    let result;
    if(path.startsWith('/api/secretos/admin/')) {
      const action=path.slice('/api/secretos/admin/'.length),employee=await staff(request,env,!['preview','redeem'].includes(action));
      if(request.method==='GET'&&action==='dashboard') result=await dashboard(env);
      else if(request.method==='GET'&&action==='coupons') result=await couponSearch(env,url.searchParams.get('folio'));
      else if(request.method==='GET'&&action==='scans') result=await rows(env.DB,'SELECT created_at,customer_id IS NOT NULL AS verified FROM scans WHERE sticker_id=? ORDER BY created_at DESC LIMIT 100',url.searchParams.get('sticker'));
      else if(request.method==='POST') {
        const input=await body(request);
        if(['campaigns','rewards','stickers'].includes(action)) result=await save(env,action,input,employee);
        else if(action==='action') result=await adminAction(env,input,employee);
        else if(action==='preview') { const {coupon}=await previewQR(env,input.payload);result={coupon:couponView(coupon)}; }
        else if(action==='redeem') result=await redeem(env,input,employee);
      }
    } else if(request.method==='GET'&&path==='/api/secretos/wallet') {
      const id=await customer(request,env,false);result=id?await wallet(env,id):{verified:false,coupons:[],stamps:[],collections:[]};
    } else if(request.method==='GET'&&/^\/api\/secretos\/coupon\/[a-f0-9]{32}$/.test(path)) result={coupon:couponView(await ownedCoupon(env,path.split('/').at(-1),await customer(request,env)))};
    else if(request.method==='POST') {
      const input=await body(request),action=path.slice('/api/secretos/'.length);
      if(action==='discover') result=await discover(request,env,input,await customer(request,env,false));
      else if(action==='auth/send') {
        if(input.token) await granted(request,env,input.token);
        else if(!/^[a-f0-9]{32}$/.test(input.coupon_id||'')||!await first(env.DB,'SELECT id FROM coupons WHERE id=?',input.coupon_id)) fail(404,'secret_closed','Abre un sello válido de Norela para continuar.');
        return privateResponse(await sendCode(request,env,input));
      } else if(action==='auth/check') return privateResponse(await checkCode(request,env,input));
      else if(action==='auth/logout') { await run(env.DB,'DELETE FROM sessions WHERE id=?',await key(env,'session',cookie(request,'norela_session')));return privateResponse(setCookie(json({signed_out:true}),request,'norela_session','',0)); }
      else if(action==='claim'||action==='collection') result=await claim(request,env,input,await customer(request,env),action==='collection');
      else if(action==='stamp') result=await stamp(request,env,input,await customer(request,env));
      else if(action==='qr') result=await issueQR(env,input.coupon_id,await customer(request,env));
    }
    if(result===undefined) fail(404,'route','No encontramos esa acción.');
    return privateResponse(json({...(!Array.isArray(result)?result:{items:result}),server_time:now()}));
  } catch(error) {
    const known=error instanceof Problem,status=known?error.status:503,message=known?error.message:'No pudimos abrir este secreto por ahora. Inténtalo de nuevo en un momento.';
    // No registrar URLs NFC, números, códigos, tokens ni contenido de las peticiones.
    if(!known) console.error('secretos.internal',{path:path.startsWith('/api/')?path.split('/').slice(0,5).join('/'):'/secreto',type:error.name});
    const response=path.startsWith('/api/')?json({error:known?error.code:'unavailable',message},status):html(experience({closed:true,message}),status);
    if(status===429) response.headers.set('Retry-After','600');
    return privateResponse(response);
  }
}
