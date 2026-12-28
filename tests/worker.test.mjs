import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { bundle } from '../scripts/build-worker.mjs';
const source=await bundle();
const {default:worker}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
const run=(path,opts,env={})=>worker.fetch(new Request('https://example.org'+path,opts),env);
test('edge build serves the workbench, product guide, narrated demo and captions',async()=>{
  for(const path of ['/', '/resources','/demo','/narration.vtt','/BoloCircuit-Field-Guide-hi.mp4','/app.js','/fonts/display.woff','/workbench.jpg']){
    const res=await run(path);
    assert.equal(res.status,200);
    const file={'/':'/index.html','/demo':'/demo.html','/resources':'/resources.html'}[path]||path;
    assert.deepEqual(Buffer.from(await res.arrayBuffer()),await readFile(new URL('../public'+file,import.meta.url)));
  }
  for(const path of ['/.env','/server.mjs','/sarvam.mjs','/../tools/live-check.mjs','/worker/index.js','/.git/config','/constructor'])assert.equal((await run(path)).status,404);
});
test('edge player supports seeking and HEAD without altering the original MP4',async()=>{
  const name='/BoloCircuit-Demo-Voiceover.mp4',file=await readFile(new URL('../public'+name,import.meta.url));
  const head=await run(name,{method:'HEAD'});
  assert.equal(+head.headers.get('Content-Length'),file.length);
  assert.equal(head.body,null);
  for(const [range,match] of [['bytes=0-1',file.subarray(0,2)],['bytes=9023-17582',file.subarray(9023,17583)],['bytes=-55',file.subarray(-55)],['bytes=2958280-',file.subarray(2958280)]]){
    const res=await run(name,{headers:{range}});
    assert.equal(res.status,206);
    assert.deepEqual(Buffer.from(await res.arrayBuffer()),match);
  }
  assert.equal((await run(name,{headers:{range:'bytes=6000000-'}})).status,416);
});
test('edge handler distinguishes missing credentials, local budget and a successful model call',async t=>{
  const local=await run('/api/status');
  assert.equal((await local.json()).live,false);
  const options={method:'POST',headers:{'content-type':'application/json',origin:'https://example.org'},body:JSON.stringify({lang:'hi-IN',text:'Which point?'})};
  const env={SARVAM_API_KEY:'in-memory-fixture-only',SARVAM_DAILY_LIMIT:1};
  const mock=t.mock.method(globalThis,'fetch',async (u,opts)=>{
    assert.equal(u,'https://api.sarvam.ai/translate');assert.equal(opts.headers['api-subscription-key'],env.SARVAM_API_KEY);
    return Response.json({translated_text:'कौन सा बिंदु?'});
  });
  assert.equal((await run('/api/translate',options)).status,503);
  const status=await run('/api/status',{},env);
  assert.equal((await status.json()).live,true);
  assert.equal((await run('/api/translate',{...options,headers:{...options.headers,origin:'https://other.example'}},env)).status,403);
  const translated=await run('/api/translate',options,env);
  assert.deepEqual(await translated.json(),{text:'कौन सा बिंदु?'});
  assert.equal((await run('/api/translate',options,env)).status,429);
  assert.equal(mock.mock.callCount(),1);
});
