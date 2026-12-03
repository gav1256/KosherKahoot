import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {generateKeyPairSync,sign} from 'node:crypto';
import {createWebhookProxy} from './webhook-proxy.mjs';

const {privateKey,publicKey}=generateKeyPairSync('ed25519');
const verificationKey=publicKey.export({type:'spki',format:'pem'});
async function listen(server){await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));return server.address().port;}
const close=server=>new Promise(resolve=>server.close(resolve));
function request(port,path,{method='GET',raw='',headers={}}={}){
 return new Promise((resolve,reject)=>{const req=http.request({hostname:'127.0.0.1',port,path,method,headers},res=>{const chunks=[];res.on('data',b=>chunks.push(b));res.on('end',()=>resolve({status:res.statusCode,text:Buffer.concat(chunks).toString()}));});req.on('error',reject);req.end(raw);});
}
test('public webhook listener never forwards host/editor/data routes and rejects unsigned calls',async()=>{
 const received=[];
 const target=http.createServer((req,res)=>{received.push(req.url);res.end('private host response');});
 const targetPort=await listen(target),proxy=createWebhookProxy({targetPort,publicKey:verificationKey});
 const port=await listen(proxy);
 try{
  for(const path of ['/','/board','/app.js','/api/state','/api/export','/api/event','/uploads/photo.png','/api/telnyx?anything=1']){
   for(const method of ['GET','POST']) assert.equal((await request(port,path,{method})).status,404);
  }
  assert.equal((await request(port,'/api/telnyx',{method:'POST',raw:'{}'})).status,401);
  assert.equal(received.length,0);
 }finally{await close(proxy);await close(target);}
});
test('only a correctly signed raw webhook reaches the fixed local call handler',async()=>{
 const received=[];
 const target=http.createServer(async(req,res)=>{const chunks=[];for await(const chunk of req)chunks.push(chunk);received.push({url:req.url,raw:Buffer.concat(chunks).toString()});res.writeHead(200,{'content-type':'application/json'});res.end('{"accepted":true}');});
 const targetPort=await listen(target),proxy=createWebhookProxy({targetPort,publicKey:verificationKey});const port=await listen(proxy);
 try{
  const raw='{"data":{"id":"fake-event"}}',timestamp=String(Math.floor(Date.now()/1000));
  const headers={'telnyx-timestamp':timestamp,'telnyx-signature-ed25519':sign(null,Buffer.from(`${timestamp}|${raw}`),privateKey).toString('base64')};
  assert.equal((await request(port,'/api/telnyx',{method:'POST',raw,headers})).status,200);
  assert.deepEqual(received,[{url:'/api/telnyx',raw}]);
  assert.equal((await request(port,'/api/telnyx',{method:'POST',raw:raw+' ',headers})).status,401);
  assert.equal(received.length,1);
 }finally{await close(proxy);await close(target);}
});
test('public player whitelist preserves origin/auth while host APIs remain unreachable',async()=>{
 const received=[];
 const target=http.createServer(async(req,res)=>{const chunks=[];for await(const b of req)chunks.push(b);received.push({path:req.url,host:req.headers.host,origin:req.headers.origin,token:req.headers.authorization});res.writeHead(200,{'content-type':'application/json'});res.end('{"player":true}');});
 const targetPort=await listen(target),proxy=createWebhookProxy({targetPort});const port=await listen(proxy);
 try{
  for(const path of ['/join','/join/','/player.js','/player.css','/characters.js','/characters.css','/api/web/state','/play-image/abc-123.png?game=game-id&q=question-id'])assert.equal((await request(port,path,{headers:{Host:'quiz.example.com',Authorization:'Bearer fake-player-token'}})).status,200);
  assert.equal((await request(port,'/api/web/join',{method:'POST',raw:'{"name":"Example"}',headers:{Host:'quiz.example.com',Origin:'https://quiz.example.com','Content-Type':'application/json'}})).status,200);
  assert.equal((await request(port,'/api/web/animal',{method:'POST',raw:'{"avatar":23,"gameId":"example"}',headers:{Host:'quiz.example.com',Origin:'https://quiz.example.com','Content-Type':'application/json',Authorization:'Bearer fake-player-token'}})).status,200);
  assert.equal(received.at(-1).host,'quiz.example.com');assert.equal(received.at(-1).origin,'https://quiz.example.com');
  assert.equal(received.find(request=>request.path==='/api/web/state').token,'Bearer fake-player-token');
  const count=received.length;
  for(const path of ['/api/share','/api/share/qr','/api/game','/api/player','/uploads/abc.png','/play-image/abc-123.png?game=a&q=b&token=c','/api/web/state?token=secret'])assert.equal((await request(port,path)).status,404);
  assert.equal(received.length,count);
 }finally{await close(proxy);await close(target);}
});
