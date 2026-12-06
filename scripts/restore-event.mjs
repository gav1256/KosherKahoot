import {pathToFileURL} from 'node:url';
import path from 'node:path';
import {createApp} from '../server.mjs';

export async function restoreEventRouting({env=process.env,now=Date.now,request=fetch,openApp=createApp,force=false}={}){
  const cutoff=Date.parse(env.TELNYX_EVENT_END_AT ?? '');
  if(!force && (!Number.isFinite(cutoff)||now()<cutoff)) return 'The configured cutoff has not arrived. No routing was changed.';
  const port=Number(env.PORT || 3000);
  if(!Number.isInteger(port)||port<1||port>65535) throw new Error('Invalid local port.');
  const base=`http://127.0.0.1:${port}`;
  let online=false;
  try{
    const res=await request(`${base}/api/state`,{signal:AbortSignal.timeout(3000)});
    if(res.ok){
      const state=await res.json();
      if(!force&&state.status?.event?.untilClose)return 'The running host restores this phone session on shutdown. No routing was changed.';
      online=Boolean(state.status?.event);
    }
  }catch{/* If no host is listening, the data lock guards standalone recovery. */}
  if(online){
    const res=await request(`${base}/api/event`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({action:'restore'}),signal:AbortSignal.timeout(5000)});
    if(!res.ok)throw new Error('The local host could not start restoration. Check Phone setup.');
    for(let i=0;i<60;i++){
      const state=await (await request(`${base}/api/state`,{signal:AbortSignal.timeout(3000)})).json();
      const phase=state.status?.event?.phase;
      if(phase==='restored'||phase==='disabled')return 'Event routing is disabled; the host reports restoration complete or no owned event.';
      if(phase==='attention')throw new Error('Phone routing needs attention. Inspect the original assignment in Telnyx.');
      await new Promise(resolve=>setTimeout(resolve,250));
    }
    throw new Error('Restoration is still unconfirmed. Check Phone setup and Telnyx.');
  }
  const app=openApp({env});
  try{
    await app.ready;
    app.event.restore();await app.event.running;
    const phase=app.event.status().phase;
    if(!['restored','disabled'].includes(phase))throw new Error('Restoration could not be confirmed. Inspect the number assignment in Telnyx.');
    return 'Event routing is disabled; the original assignment was restored or no owned event exists.';
  }finally{await app.close();}
}

if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href){
  try{console.log(await restoreEventRouting({force:process.argv.includes('--now')}));}
  catch{console.error('Phone restoration needs attention. Check local Phone setup and the number assignment in Telnyx. No activation was attempted.');process.exitCode=1;}
}
