// Opt-in, consumes credits. No user audio, file upload or hidden fault is needed.
import { createSarvam } from '../sarvam.mjs';
import { fileURLToPath } from 'node:url';
try { process.loadEnvFile(fileURLToPath(new URL('../.env', import.meta.url))); }
catch (e) { if (e.code!=='ENOENT') throw e; }
const key=process.env.SARVAM_API_KEY?.trim();
if(!key) {
  console.error('No SARVAM_API_KEY. Put the key in your local .env first. No request was made.');
  process.exit(1);
}
const api=createSarvam(key), signal=AbortSignal.timeout(95000);
const sentence='मुझे लगता है कि जम्पर ढीला है। मैं पॉइंट बी पर शून्य वोल्ट की उम्मीद करता हूँ।';
const lang='hi-IN';
const check=async(label,task)=>{
  const t=performance.now();
  try{
    const result=await task();
    console.log('OK',label,'·',Math.round(performance.now()-t),'ms');
    return result;
  }catch(error){
    console.error('FAILED',label,'·',error.status||'request error','· Check credits, model access and server connectivity.');
    process.exitCode=1;
    return null;
  }
};
const audio=await check('Bulbul',()=>api.speak({text:sentence,lang},signal));
const heard=audio&&await check('Saaras',()=>api.transcribe(Buffer.from(audio.audio,'base64'),signal));
if(heard) console.log('Synthetic round trip:',heard.transcript);
const guess=await check('105B prediction',()=>api.coach({
  text:'मेरा अनुमान है कि jumper ढीला है। मैं B मापना चाहता हूँ। B पर zero volts होने चाहिए।',lang,
  stage:'predict',context:{supply:5,resistance:330,readings:{}}
},signal,false));
if(guess){
  console.log('Extracted controls:',guess.hypothesis,guess.probe,guess.expected);
  if(guess.hypothesis!=='link'||guess.probe!=='B'||guess.expected!==0){
    console.warn('REVIEW expected link / B / 0 V. Inspect the visible controls before the demo.');
    process.exitCode=1;
  }
}
const translated=await check('Mayura',()=>api.translate({text:guess?.feedback||'What should the meter show at point B?',lang},signal));
if(translated) console.log('Review Hindi:',translated.text);
const after=await check('105B follow-up',()=>api.coach({
  text:'B और C दोनों पर 5 volts थे। LED को पलटने पर 9.09 mA current आया।',
  lang,stage:'explain',context:{supply:5,resistance:330,readings:{B:5,C:5},repair:'Flip LED',current:9.09}
},signal,true));
if(after?.evidence==null){
  console.error('REVIEW Prism did not return an evidence probability.');process.exitCode=1;
}else console.log('OK Prism · evidence estimate',after.evidence);
console.log('This checks API responses using fixed phrases. Check the microphone, technical terms and speaker quality with a real user separately.');

