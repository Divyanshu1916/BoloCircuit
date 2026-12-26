// No provider credentials in this browser. The local device never records by default.
(() => {
  'use strict';
  const webLocale = lang => lang === 'od-IN' ? 'or-IN' : lang;
  let player, stream, recorder, timer, epoch = 0, playId = 0;
  async function post(route, body) {
    const audio = body instanceof Blob;
    const res = await fetch('/api/' + route, {
      method:'POST', headers:{'Content-Type':audio?'audio/wav':'application/json'},
      body:audio?body:JSON.stringify(body), signal:AbortSignal.timeout(33000)
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Request failed. Continue with the manual controls.');
    return data;
  }
  // Re-render to one channel at 16 kHz, even when the input device uses a different rate.
  async function monoWav(blob) {
    const data = await blob.arrayBuffer();
    const decoder = new OfflineAudioContext(1,16000,16000);
    const decoded = await decoder.decodeAudioData(data);
    const ctx = new OfflineAudioContext(1, Math.max(1, Math.min(400000,Math.ceil(decoded.duration*16000))),16000);
    const clip = ctx.createBufferSource();
    clip.buffer=decoded;
    clip.connect(ctx.destination);
    clip.start();
    const samples=(await ctx.startRendering()).getChannelData(0);
    const b=new ArrayBuffer(samples.length*2+44);
    const view=new DataView(b);
    function str(offset,text) { [...text].forEach((v,i)=>view.setUint8(offset+i,v.charCodeAt(0))); }
    str(0,'RIFF'); str(8,'WAVEfmt '); str(36,'data');
    for (const [offset,val] of [[4,b.byteLength-8],[16,16],[24,16000],[28,32000],[40,b.byteLength-44]]) view.setUint32(offset,val,true);
    for (const [offset,val] of [[20,1],[22,1],[32,2],[34,16]]) view.setUint16(offset,val,true);
    for (let i=0;i<samples.length;i++) view.setInt16(44+i*2,Math.min(32767,Math.max(-32768,Math.round(32768*samples[i]))),true);
    return new Blob([b],{type:'audio/wav'});
  }
  function finish(){
    clearTimeout(timer);
    if (recorder?.state==='recording') recorder.stop();
    stream?.getTracks().forEach(t=>t.stop());
    stream=null;
  }
  function cancel(){epoch++; finish();}
  function silence(){
    playId++;
    if (player) {player.pause(); player=null;}
    window.speechSynthesis?.cancel();
  }
  async function record(status,done,failed,route='transcribe'){
    cancel(); silence();
    const id=epoch;
    try{
      if(!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder || !window.OfflineAudioContext) throw Error();
      status('await');
      const source=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:true},video:false});
      if(id!==epoch){source.getTracks().forEach(t=>t.stop()); return;}
      stream=source;
      const chunks=[], rec=new MediaRecorder(source);
      recorder=rec;
      rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};
      rec.onerror=()=>{if(id===epoch){cancel(); failed('Recording stopped. Try typing your idea.');}};
      rec.onstop=async()=>{
        if(id!==epoch)return;
        finish();
        status('process');
        try{
          const wav=await monoWav(new Blob(chunks,{type:rec.mimeType}));
          if(id!==epoch)return;
          const result=await post(route,wav);
          if(id===epoch)done(result);
        }catch(e){if(id===epoch) failed(e.name==='Error'?e.message:'Try speaking for a few seconds or type your answer.');}
      };
      rec.start();status('recording');timer=setTimeout(finish,22000);
    }catch{if(id===epoch){cancel();failed('Microphone unavailable. Allow access on HTTPS or localhost, or type your answer.');}}
  }
  async function listen(text,lang,live,notice){
    silence();
    const call=playId;
    if(live){
      try{
        const {audio}=await post('speak',{text:text.slice(0,600),lang});
        if(call!==playId)return;
        player=new Audio('data:audio/wav;base64,'+audio);
        await player.play();return 'Bulbul';
      }catch{if(call!==playId)return;notice('Bulbul unavailable. Trying a device voice.');}
    }
    const speech=window.speechSynthesis;
    const locale=webLocale(lang);
    const voices=speech?.getVoices().filter(v=>v.localService&&v.lang.toLowerCase().startsWith(locale.slice(0,2)));
    if(!voices?.length){notice('No matching device voice. Use the text prompts or connect Sarvam on the server.');return;}
    const utterance=new SpeechSynthesisUtterance(text);
    utterance.voice=voices.find(v=>v.lang===locale)||voices[0];
    utterance.lang=locale;
    utterance.onerror=()=>{if(call===playId)notice('This device could not read aloud. Text is still available.');};
    speech.speak(utterance);
  }
  async function worksheet(file,lang){
    if(!file||!['image/jpeg','image/png'].includes(file.type)||file.size>1048576) throw new Error('Choose a JPEG or PNG up to 1 MiB.');
    const res=await fetch('/api/worksheet',{method:'POST',headers:{'content-type':file.type,'x-practice-language':lang},
      body:file,signal:AbortSignal.timeout(33000)});
    const data=await res.json();
    if(!res.ok||!data.text)throw new Error(data.error||'Could not read this worksheet. Try typing instead.');
    return data.text;
  }
  globalThis.Voice={post,webLocale,record,finish,cancel,listen,silence,worksheet};
})();
