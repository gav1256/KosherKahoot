import test from 'node:test';
import assert from 'node:assert/strict';
import {restoreEventRouting} from './restore-event.mjs';
test('scheduled restoration does nothing before the configured cutoff',async()=>{
 const result=await restoreEventRouting({env:{TELNYX_EVENT_END_AT:'2099-01-01T00:00:00Z'},now:()=>0,request:()=>{throw new Error('must not request');},openApp:()=>{throw new Error('must not open');}});
 assert.match(result,/No routing was changed/);
});
test('restoration helper delegates to an existing local host without starting another instance',async()=>{
 const routes=[];let polls=0;
 const result=await restoreEventRouting({env:{PORT:'3000',TELNYX_EVENT_END_AT:'2000-01-01T00:00:00Z'},request:async(url,options={})=>{
  routes.push([new URL(url).pathname,options.method??'GET']);
  if(options.method==='POST'){assert.deepEqual(JSON.parse(options.body),{action:'restore'});return {ok:true};}
  return {ok:true,json:async()=>({status:{event:{phase:polls++?'restored':'active'}}})};
 },openApp:()=>{throw new Error('must not create a second app');}});
 assert.match(result,/disabled/);assert.deepEqual(routes,[['/api/state','GET'],['/api/event','POST'],['/api/state','GET']]);
});
test('uncertain restoration never reports success',async()=>{
 let n=0;
 await assert.rejects(restoreEventRouting({force:true,env:{},request:async(_url,options={})=>options.method==='POST'?{ok:true}:{ok:true,json:async()=>({status:{event:{phase:n++?'attention':'active'}}})}}),/needs attention/);
});
