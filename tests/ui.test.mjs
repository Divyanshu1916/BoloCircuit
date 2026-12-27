import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {Script} from 'node:vm';
import '../public/languages.js';
import {languages} from '../sarvam.mjs';

test('all eleven practice locales carry every exercise prompt and repair',()=>{
  assert.deepEqual(Object.keys(LANGS).sort(), [...languages].sort());
  const reference=Object.keys(LANGS['en-IN']).sort();
  assert.equal(reference.length,22);
  for(const [key,dict] of Object.entries(LANGS)){
    assert.deepEqual(Object.keys(dict).sort(),reference);
    for(const [field,string] of Object.entries(dict)){
      assert.ok(string.trim().length>0);
      if(key!=='en-IN')assert.notEqual(string,LANGS['en-IN'][field]);
      assert.doesNotMatch(string,/[<>]/);
    }
  }
});
test('browser scripts parse and the server key is not referenced in public assets',async()=>{
  const read=file=>readFile(new URL('../public/'+file,import.meta.url),'utf8');
  const html=await read('index.html');
  const scripts=Array.from(html.matchAll(/script defer src="\.\/([^"]+)"/g),m=>m[1]);
  assert.equal(scripts.length,6);
  for(const file of scripts){
    const code=await read(file);
    assert.doesNotMatch(code,/SARVAM_API_KEY|api-subscription-key|api\.sarvam\.ai/);
    new Script(code,{filename:file});
  }
});
test('illustration reflects resistor, terminal and power states for every part',async()=>{
  await import('../public/board.js');
  for(const resistance of [220,330,470,680]){
    for(const lit of [true,false]){
      const svg=drawCircuit({board:{resistance,supply:3.6},lit,point:'B',value:3.6,seen:{B:3.6}});
      assert.ok(svg.includes(resistance+'Ω'));
      assert.ok(svg.includes('3.6V DC'));
      assert.equal(svg.includes('class="flow"'),lit);
      assert.doesNotMatch(svg,/undefined|NaN/);
      assert.equal((svg.match(/Test point/g)||[]).length,3);
    }
  }
});

