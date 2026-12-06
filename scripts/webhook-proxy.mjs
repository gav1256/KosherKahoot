import http from 'node:http';
import {verifyWebhook} from '../lib/telnyx.mjs';

const playerFiles=new Set(['/join','/join/','/player.js','/player.css','/characters.js','/characters.css']);
function publicPath(req) {
  if(!req.url?.startsWith('/')||req.url.startsWith('//')||req.url.length>2048)return null;
  const u=new URL(req.url,'http://localhost');
  if(req.method==='GET'&&!u.search&&(playerFiles.has(u.pathname)||u.pathname==='/api/web/state'))return u.pathname;
  if(req.method==='POST'&&!u.search&&['/api/web/join','/api/web/answer','/api/web/animal'].includes(u.pathname))return u.pathname;
  if(req.method==='GET'&&/^\/play-image\/[a-f0-9-]+\.(png|jpg|webp|gif)$/.test(u.pathname)&&u.searchParams.getAll('game').length===1&&u.searchParams.getAll('q').length===1&&[...u.searchParams.keys()].length===2)return req.url;
  return null;
}

export function createWebhookProxy({targetPort=3000,publicKey=process.env.TELNYX_PUBLIC_KEY ?? '',phoneOnly=false,guestHost=''}={}) {
  if(!Number.isInteger(targetPort)||targetPort<1||targetPort>65535) throw new Error('Invalid target port.');
  return http.createServer(async(req,res)=>{
    const reply=(code,error)=>{res.writeHead(code,{'content-type':'application/json','cache-control':'no-store'});res.end(JSON.stringify({error}));};
    const onGuestHost=Boolean(guestHost&&req.headers.host?.toLowerCase()===guestHost);
    const phone=!onGuestHost&&req.method==='POST'&&req.url==='/api/telnyx';
    const player=!phoneOnly&&(!guestHost||onGuestHost)&&publicPath(req);
    if(!phone&&!player) {reply(404,'Route not found.');return;}
    try {
      const chunks=[];let size=0;
      for await(const chunk of req) {size+=chunk.length;if(size>256*1024){reply(413,'Request is too large.');return;}chunks.push(chunk);}
      const raw=Buffer.concat(chunks);
      if(phone)verifyWebhook(raw,req.headers,publicKey);
      const headers={'content-length':raw.length};
      for(const key of ['content-type','host','origin','sec-fetch-site','authorization'])if(typeof req.headers[key]==='string')headers[key]=req.headers[key];
      if(phone)for(const key of ['telnyx-timestamp','telnyx-signature-ed25519'])headers[key]=req.headers[key];
      const upstream=http.request({hostname:'127.0.0.1',port:targetPort,path:phone?'/api/telnyx':req.url,method:req.method,headers},result=>{
        const responseHeaders={'cache-control':'no-store','referrer-policy':'no-referrer','x-content-type-options':'nosniff'};
        for(const key of ['content-type','content-security-policy'])if(result.headers[key])responseHeaders[key]=result.headers[key];
        let length=0;
        result.on('data',part=>{length+=part.length;if(length>9*1024*1024){result.destroy();res.destroy();}});
        result.on('error',()=>{if(!res.headersSent)reply(502,'The local player handler did not respond.');else res.destroy();});
        res.writeHead(result.statusCode??502,responseHeaders);result.pipe(res);
      });
      upstream.setTimeout(5000,()=>upstream.destroy());
      upstream.on('error',()=>{if(!res.headersSent)reply(502,'Start the local game server first.');else res.destroy();});
      upstream.end(raw);
    } catch(error) {if(!res.headersSent)reply([400,401,413,503].includes(error.status)?error.status:400,'Webhook verification failed.');}
  });
}
