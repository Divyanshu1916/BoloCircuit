// Tiny allowlisted bundler for this dependency-free project.
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {fileURLToPath,pathToFileURL} from 'node:url';
const root=new URL('../',import.meta.url);
const read=async file=>readFile(new URL(file,root),'utf8');
const files={
  'index.html':'text/html; charset=utf-8', 'resources.html':'text/html; charset=utf-8',
  'demo.html':'text/html; charset=utf-8', 'icon.svg':'image/svg+xml', 'style.css':'text/css',
  'BoloCircuit-Demo-Voiceover.mp4':'video/mp4', 'narration.vtt':'text/vtt; charset=utf-8',
  'BoloCircuit-Demo-Narrated.mp4':'video/mp4', 'BoloCircuit-Field-Guide-Recap.mp4':'video/mp4', 'BoloCircuit-Field-Guide-hi.mp4':'video/mp4',
  'workbench.jpg':'image/jpeg',
};
for(const name of ['board','engine','app','languages','speech','study-plan'])files[name+'.js']='text/javascript; charset=utf-8';
for(const name of ['mono','display','text','bold'])files['fonts/'+name+'.woff']='font/woff';
for(const name of ['inter','space-grotesk','dm-mono']) files['fonts/'+name+'-LICENSE.txt']='text/plain; charset=utf-8';
export async function bundle(){
  const assets={};
  for(const [name,mime] of Object.entries(files)){
    const b=await readFile(new URL('public/'+name,root));
    assets['/'+name]=[mime,b.toString('base64'),b.length];
  }
  const code=[];
  for(const filename of ['sarvam.mjs','worksheet.mjs','api.mjs']){
    const module=(await read(filename)).replace(/^import \{[^\n]+\} from '\.\/(?:sarvam|worksheet)\.mjs';\s*$/gm,'').replace(/^export /gm,'');
    if(/^import /m.test(module))throw new Error('Unsupported import in '+filename);
    code.push(module);
  }
  return code.join('\n')+'\nconst assets='+JSON.stringify(assets)+';\n'+await read('worker/handler.js');
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  const out=new URL('worker/index.js',root);
  await mkdir(new URL('worker/',root),{recursive:true});
  await writeFile(out,await bundle());
  console.log('Built '+fileURLToPath(out));
}
