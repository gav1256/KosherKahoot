import http from 'node:http';
import {verifyWebhook} from '../lib/telnyx.mjs';

// The public tunnel targets this listener, never the host/editor listener.
export function createWebhookProxy({targetPort=3000,publicKey=process.env.TELNYX_PUBLIC_KEY ?? ''}={}) {
  if(!Number.isInteger(targetPort)||targetPort<1||targetPort>65535) throw new Error('Invalid target port.');
  return http.createServer(async(req,res)=>{
    const reply=(code,error)=>{res.writeHead(code,{'content-type':'application/json','cache-control':'no-store'});res.end(JSON.stringify({error}));};
    if(req.method!=='POST'||req.url!=='/api/telnyx') {reply(404,'Route not found.');return;}
    try {
      const chunks=[];let size=0;
      for await(const chunk of req) {size+=chunk.length;if(size>256*1024){reply(413,'Request is too large.');return;}chunks.push(chunk);}
      const raw=Buffer.concat(chunks);
      verifyWebhook(raw,req.headers,publicKey);
      const upstream=http.request({hostname:'127.0.0.1',port:targetPort,path:'/api/telnyx',method:'POST',headers:{'content-type':'application/json','content-length':raw.length,'telnyx-timestamp':req.headers['telnyx-timestamp'],'telnyx-signature-ed25519':req.headers['telnyx-signature-ed25519']}},result=>{
        const parts=[];let length=0;
        result.on('data',part=>{length+=part.length;if(length>65536)result.destroy();else parts.push(part);});
        result.on('end',()=>{if(!res.headersSent){res.writeHead(result.statusCode??502,{'content-type':'application/json','cache-control':'no-store'});res.end(Buffer.concat(parts));}});
        result.on('error',()=>{if(!res.headersSent)reply(502,'The local phone handler did not respond.');});
      });
      upstream.setTimeout(5000,()=>upstream.destroy());
      upstream.on('error',()=>{if(!res.headersSent)reply(502,'Start the local game server first.');});
      upstream.end(raw);
    } catch(error) {if(!res.headersSent)reply([400,401,413,503].includes(error.status)?error.status:400,'Webhook verification failed.');}
  });
}
