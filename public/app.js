(() => {
  'use strict';
  const $ = s => document.querySelector(s);
  const modal=$('#window'), panel=$('#coach');
  const paths={
    chip:'M8 3v3m8-3v3M8 18v3m8-3v3M3 8h3m-3 8h3m12-8h3m-3 8h3M6 6h12v12H6z M10 10h4v4h-4z',
    book:'M12 6C8 3 5 4 2 4v15c4-.7 7-.5 10 1 4-2 6-2 10-1V4c-4-.4-7 0-10 2v14',
    help:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M9 9a3 3 0 1 1 5 2.3c-1.6 1-2 1.4-2 2.7m0 3v.15',
    down:'M6 9l6 6 6-6',
    globe:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M3 12h18 M12 3c-5 5-5 13 0 18 5-5 5-13 0-18',
    settings:'M4 7h5m4 0h7M4 17h10m4 0h2M9 7a2 2 0 1 1 4 0 2 2 0 1 1-4 0m5 10a2 2 0 1 1 4 0 2 2 0 1 1-4 0',
    reset:'M4 4v6h6M4 10a8.3 8.3 0 1 1 1 7',
    shuffle:'M3 5h2c6 0 7 14 13 14h3m-3-3 3 3-3 3M3 19h2c2 0 4-2 5-4m4-6c1-2 3-4 5-4h2m-3-3 3 3-3 3',
    ground:'M12 3v9M3 12h18M6 16h12M9 20h6',
    supply:'M12 2v10M6 6a9 9 0 1 0 12 0',
    link:'M9 5v3c0 4-4 4-4 8v1a4 4 0 0 0 8 0v-4c0-3 4-3 4-6V5 M7 6h4V2H7zM15 6h4V2h-4z',
    resistor:'M1 12h3l2-5 3 10 3-10 3 10 3-10 2 5h3',
    led:'M7 15v-5a5 5 0 0 1 10 0v5M5 15h14M10 15v6M14 15v4M3 8l-1-1m19 1 1-1M18 3l1-1M6 3 5 2',
    mic:'M9 6a3 3 0 1 1 6 0v6a3 3 0 1 1-6 0z M5 10v2a7 7 0 0 0 14 0v-2m-7 9v3m-3 0h6',
    ear:'M3 9h5l5-4v14l-5-4H3zM17 8c2 2 2 6 0 8M20 5c4 4 4 10 0 14',
    pen:'M4 16 16 4a2.8 2.8 0 0 1 4 4L8 20l-5 1zM14 6l4 4M13 21h7',
    check:'M4 12l5 5L20 6',
    cross:'M6 6l12 12M18 6 6 18',
    wave:'M2 10v4m4-7v10m4-14v18m4-16v14m4-11v8m4-6v4',
    meter:'M3 19a10 10 0 1 1 18 0zM12 15l4-6M5 11l2 1M12 6v2M17 13l2-1',
    save:'M4 4h13l3 3v13H4zM8 4v6h8V4M8 20v-6h8v6',
    lock:'M6 10h12v11H6zM8 10V7a4 4 0 0 1 8 0v3',
    info:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 11v5m0-9v.2',
    target:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
    stop:'M6 6h12v12H6z', download:'M12 3v12M7 10l5 5 5-5 M4 17v4h16v-4',
    wifi:'M2 8Q12-1 22 8M6 12q6-5 12 0m-9 4q3-3 6 0m-3 4v.2',
    local:'M3 4h18v13H3zM8 21h8m-4-4v4'
  };
  const icon = (name,size=19) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${paths[name]}"/></svg>`;
  document.querySelectorAll('i[data-i]').forEach(el=>el.outerHTML=icon(el.dataset.i));
  const safe=value=>String(value??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
  const names=['A','B','C'],fixKeys={supply:'fixSupply',link:'fixLink',resistor:'fixResistor',led:'fixLed'};
  const english=LANGS['en-IN'];
  let voiceViva=false, coworkAvailable=false, endViva;
  let lang='en-IN', L=english, live=false, modalEpoch=0, noticeTimer, s, records=[];
  try{
    const saved=JSON.parse(localStorage.getItem('bolocircuit-v1')||'[]');
    if(Array.isArray(saved))records=saved.filter(r=>r&&Bench.faults.includes(r.fault)&&Array.isArray(r.products)&&typeof r.date==='string'&&Array.isArray(r.tests)&&Array.isArray(r.attempts)&&r.actual).slice(0,20);
    const previous=localStorage.getItem('bolocircuit-language');
    if(Object.hasOwn(LANGS,previous)){lang=previous;L=LANGS[lang];}
  }catch{}
  $('#language').innerHTML=Object.entries(LANGS).map(([key,l])=>`<option value="${key}">${l.name}</option>`).join('');
  $('#language').value=lang;
  $('#language').addEventListener('change',e=>{
    lang=e.target.value;L=LANGS[lang]; Voice.silence(); s.feedback=null;
    try{localStorage.setItem('bolocircuit-language',lang);}catch{}
    render();
  });
  function notify(text){
    clearTimeout(noticeTimer);
    $('#feedback').textContent=text;
    noticeTimer=setTimeout(()=>$('#feedback').textContent='',4800);
  }
  function start(blind=false,board=Bench.make('led')){
    Voice.silence();
    s={board,blind,phase:'idea',guess:'',point:null,expect:null,readings:{},tests:[],attempts:[],fixed:false,started:Date.now(),hint:false,
       intent:'',note:'',feedback:null,repair:'',explanation:'',evidence:null,suggested:null,suggestedV:null,saved:false,used:[]};
    render();
  }
  const nV=v=>v==null?'—':v.toFixed(2)+' V';
  const truth=()=>Bench.solve(s.fixed?Bench.repair(s.board,s.board.fault):s.board);
  const candidates=()=>Bench.remaining(s.board,s.readings);
  const action=(id,label,kind='primary',disabled=false)=>`<button type="button" class="${kind}" data-act="${id}" ${disabled?'disabled':''}>${label}</button>`;
  const line=(label,value)=>`<div class="kv"><span>${label}</span><strong>${safe(value)}</strong></div>`;
  const translateHTML=(x)=>`<span lang="${Voice.webLocale(lang)}">${x}</span>`;
  function updates(){
    $('#count').textContent=records.length?' '+records.length:'';
    $('#connection').innerHTML=live?icon('wifi',16)+(s.used.length?' '+[...new Set(s.used)].join(' · '):' Sarvam configured'):icon('local',16)+' Local practice';
  }
  function choosePage(){
    const board=s.board;
    const done=truth();
    $('#mobile-spec').textContent=board.supply+' V · '+board.resistance+' Ω';
    $('#board').setAttribute('aria-label','Rated supply '+board.supply+' volts, resistance '+board.resistance+' ohms. Test points.');
    $('#kicker').innerHTML=`<span>${icon(s.blind?'shuffle':'target',16)} ${s.blind?'Blind challenge':'Guided lab'}</span> <b>•</b> DC circuits`;
    $('#title').textContent=s.fixed?'The LED is on.':s.blind?'Same symptom. New fault.':'Why is the LED dark?';
    $('#switch').innerHTML=s.blind?icon('target')+' Guided lab':icon('shuffle')+' Blind challenge';
    $('#state').innerHTML=`<span class="signal ${s.fixed?'on':''}">${s.fixed?'LED on':'LED off'}</span>${done.current.toFixed(2)} mA`;
    const selected=s.point;
    const display=selected?(s.fixed?done[selected]:s.readings[selected]):null;
    $('#board').innerHTML=drawCircuit({board,lit:s.fixed,point:selected,value:display,seen:s.readings});
    const labels=['Supply','After jumper','Before LED'];
    $('#readings').innerHTML=names.map((n,i)=>`<button data-act="point" data-value="${n}" class="reading ${selected===n?'active':''}" aria-label="${labels[i]} ${n}, ${nV(s.fixed?done[n]:s.readings[n])}">
      <span class="point-name">${n}</span><span><small>${labels[i]}</small><strong>${nV(s.fixed?done[n]:s.readings[n])}</strong></span></button>`).join('');
    updates();
  }
  function graph(state){
    return `<div class="steps" aria-label="Progress">${['Predict','Measure','Repair','Explain'].map((x,i)=>`<div class="${state===i?'now':state>i?'done':''}" ${state===i?'aria-current="step"':''}><span></span>${x}</div>`).join('')}</div>`;
  }
  function heading(title,prompt){
    return `<div class="coachbox"><div class="hrow"><h2>${title}</h2>
      <button class="sound" title="${L.listen} · ${live?'Bulbul':'Device voice'}" aria-label="${L.listen}" data-act="listen">${icon('ear',20)}</button></div>
      <p id="prompt" lang="${Voice.webLocale(lang)}">${prompt}</p></div>`;
  }
  function choices(isRepair=false){
    const chosen=isRepair?s.repair:s.guess;
    return `<div class="choices">${Bench.faults.map(id=>`<button class="choice ${chosen===id?'pick':''}" data-act="${isRepair?'repair':'guess'}" data-value="${id}" aria-pressed="${chosen===id}">
       ${icon(id,23)}${translateHTML(L[isRepair?fixKeys[id]:id])}${chosen===id?icon('check',15):''}</button>`).join('')}</div>`;
  }
  function askButton(){
    const label=s.intent?'Review your idea':live?'Speak or type your idea':'Write your idea';
    return action('talk',icon(live?'mic':'pen',18)+label,'soft');
  }
  const canAskCoach=()=>live&&(!s.blind||s.fixed);
  const canAskFollowUp=()=>live&&!s.blind&&s.phase==='result'&&candidates().length>1;
  function coachReply(){
    if (s.blind&&!s.fixed) return '';
    return s.feedback?`<aside class="tutor"><b>${icon('wave',15)} Sarvam 105B ${s.feedback.translated?' · Mayura':''}</b>
      ${safe(s.feedback.text)} ${action('listenFeedback',icon('ear',16)+' '+L.listen,'link mini')}
      ${s.evidence!=null?`<small>Prism · ${Math.round(s.evidence*100)}% model estimate that you cited a reading. This is not a grade.</small>`:''}</aside>`:'';
  }
  function displayCoach(){
    const phase=s.phase;
    const step={idea:0,test:1,result:1,repair:2,justify:3,complete:4}[phase];
    const last=s.tests.at(-1);
    const possible=candidates();
    let inner='';
    if(phase==='idea'){
      inner=heading('What’s your hunch?',s.blind?L.blind:L.intro)+
        (live?askButton()+`<div class="or">or choose a fault</div>`:'')+choices()+coachReply()+
        (!live?askButton():'')+
        `<div class="push">${action('predict',translateHTML(L.next),'primary',!s.guess)}</div>`;
    }else if(phase==='test'){
      const v=s.board.supply;
      const already=s.point&&s.readings[s.point]!=null;
      inner=heading('Predict the reading',L.predict)+
        `<div class="rows"><div class="label">Test point</div><div class="options">${names.map(n=>`<button data-act="point" data-value="${n}" aria-pressed="${s.point===n}" class="${s.point===n?'pick':''}">${n} ${s.readings[n]!=null?icon('check',16):''}</button>`).join('')}</div>
        <div class="label">Expected voltage</div><div class="options">${[0,2,v].map(n=>`<button data-act="expect" data-value="${n}" class="${s.expect===n?'pick':''}" aria-pressed="${s.expect===n}" ${already?'disabled':''}>${n} V</button>`).join('')}</div></div>`+
        (already?`<p>${s.point} was ${nV(s.readings[s.point])}. Choose an unmeasured point.</p>`:s.hint?`<p class="hint">${L.hint}</p>`:coachReply())+
        `<div class="push">${action('measure',icon('meter')+translateHTML(L.measure),'primary',!s.point||s.expect==null||already)}
        <div class="hrow">${action('back',last?'Last reading':'Edit hunch','link')}${!s.blind&&!last?action('hint',icon('led',17)+' Get a hint','link'):''}</div></div>`;
    }else if(phase==='result'){
      const correct=last.actual===last.predict, unique=possible.length===1;
      const hunchReadings=Bench.solve({...s.board,fault:s.guess});
      const contradiction=s.tests.find(test=>hunchReadings[test.node]!==test.actual);
      const evidence=contradiction||last;
      inner=heading(last.node+' reads '+nV(last.actual),correct?L.match:L.mismatch)+
         `<div class="comparison">${line('Your prediction',nV(last.predict))}${line('Meter at '+last.node,nV(last.actual))}</div>`+
        (s.blind?`<p>${unique?'You have enough readings to choose a repair.':'Another reading is needed to separate the possible faults.'}</p>`:
         `<div class="finding"><strong>${contradiction?'Your hunch is ruled out':'Your hunch still fits'}</strong>
          <p>${translateHTML(L[s.guess])} would give ${nV(hunchReadings[evidence.node])} at ${evidence.node}.
          ${contradiction?'You measured '+nV(contradiction.actual)+' there. ':''}${unique?'One fault fits.':possible.length+' faults still fit.'}</p>
          <div class="tags">${possible.map(id=>`<span>${translateHTML(L[id])}</span>`).join('')}</div></div>`)+
          `<div class="push">${unique?action('torepair','Choose a repair'):action('more','Test another point')}
          ${unique&&s.tests.length<3?action('more','Test another point','plain'):''}</div>`+
        (canAskFollowUp()?coachReply()+action('talk','Get a coaching question','soft'):'');
    }else if(phase==='repair'){
      inner=heading('Make one change',L.repair)+
        (s.attempts.length?`<p class="warn">${L.again}</p>`:'')+choices(true)+
        `<div class="push">${action('apply','Test repair','primary',!s.repair)}${action('back','Review readings','plain')}</div>`;
    }else if(phase==='justify'){
      inner=heading('Explain the fix',L.explain)+
         `<div class="comparison">${line('Before repair',s.tests.map(t=>t.node+' '+t.actual+' V').join(' · '))}${line('Repair',L[fixKeys[s.board.fault]])}${line('Current after repair',truth().current.toFixed(2)+' mA')}</div>
         <textarea id="explain" rows="3" maxlength="600" placeholder="Use a reading from your tests…" aria-label="Your explanation">${safe(s.explanation)}</textarea>`+
         (live?action('talk',icon('wave')+' Speak or get feedback','soft'):'')+coachReply()+
         (live?action('secondExplanation','Get a second explanation · Gemma 4','soft'):'')+
         (voiceViva&&s.board.fault==='led'&&!s.blind?action('voiceViva','Start spoken viva','soft'):'')+
         action('localViva','Try a practice viva','link')+
         `<div class="push">${action('save',icon('save',18)+' Save to lab book','primary',!s.explanation.trim())}${action('summary','Finish without a note','plain')}</div>`;
    }else{
      const restored=truth();
      inner=heading(s.saved?'Lab entry saved':'Circuit restored',L.success)+
      `<div class="comparison">${line('First hunch',s.guess===s.board.fault?'Correct':'Revised') }${line('Probe predictions',s.tests.filter(x=>x.predict===x.actual).length+' / '+s.tests.length)}
       ${line('Repair attempts',s.attempts.length)}${line('LED current',restored.current.toFixed(2)+' mA')}</div>
       <p class="reason">${why(s.board.fault)} The resistor drops ${+(s.board.supply-2).toFixed(2)} V. At ${s.board.resistance} Ω, that gives ${restored.current.toFixed(2)} mA.</p>
       <div class="push">${action('new',icon('shuffle')+(s.blind?'Another blind challenge':'Try a blind challenge'))}${action('book','Review lab book','plain')}
         ${s.saved&&coworkAvailable?action('studyPlan','Plan my next practice with Cowork','soft'):''}</div>`;
    }
    panel.innerHTML=graph(step)+inner;
  }
  function why(id){
    return {supply:'The supply rail itself was at zero. Restoring power lets current flow.',
      link:'Power reached A but stopped at the jumper. Reconnecting it restores the path.',
      resistor:'B had voltage, but C was at ground. A new resistor restores the path to the LED.',
      led:'C was at the supply voltage. The reversed LED blocked current, so the resistor had no voltage drop.'}[id];
  }
  function render(){
    const focus=document.activeElement;
    const restore=focus?.dataset.act;
    const val=focus?.dataset.value;
    const region=focus?.closest('#coach, #board, #readings')||document;
    choosePage();displayCoach();
    if(restore&&!focus.isConnected){
      const target=[...region.querySelectorAll('button[data-act]')].find(el=>el.dataset.act===restore&&el.dataset.value===val&&!el.disabled);
      target?.focus({preventScroll:true});
    }
  }
  function advance(next){
    s.phase=next;Voice.silence();render();
    const heading=$('#coach h2');
    heading.tabIndex=-1;heading.focus({preventScroll:true});
    if(window.innerWidth<880) panel.scrollIntoView({block:'nearest'});
  }
  function storeCase(withNote){
    if(s.saved||!s.fixed)return;
    const entry={
      date:new Date().toISOString(),locale:lang,mode:s.blind?'Blind':'Guided',...s.board,guess:s.guess,
      tests:s.tests.slice(),attempts:s.attempts.slice(),actual:truth(),hint:s.hint,seconds:Math.round((Date.now()-s.started)/1000),
      idea:withNote?s.intent:'',explanation:withNote?s.explanation.trim():'',products:[...new Set(s.used)],evidence:withNote?s.evidence:null
    };
    records=[entry,...records].slice(0,20);
    s.saved=true;
    try{localStorage.setItem('bolocircuit-v1',JSON.stringify(records));}catch{notify('Saved for this tab only. Export the lab book before closing.');}
    advance('complete');
  }
  function show(title,body){
    endViva?.();Voice.silence();modalEpoch++;
    $('#inside').innerHTML=`<div class="hrow"><h2 id="modalTitle">${title}</h2><button data-act="close" class="circle" aria-label="Close">${icon('cross')}</button></div>${body}`;
    if(!modal.open)modal.showModal();
    modal.scrollTop=0;
  }
  function shut(){
    endViva?.();modalEpoch++;Voice.cancel();Voice.silence();modal.close();
  }
  modal.addEventListener('cancel',e=>{e.preventDefault();shut();});
  modal.addEventListener('click',e=>{if(e.target===modal)shut();});
  const help=()=>show('Field guide',`<p>Find the one hidden fault in this virtual series circuit. The drawing shows the intended layout. Only measurements reveal the fault.</p>
    <h3>Trace the path</h3><ol><li><b>A</b> measures the supply terminal. The printed voltage is its rating.</li><li><b>B</b> follows the jumper J1. The jumper should connect A and B.</li><li><b>C</b> follows resistor R1. A working red LED D1 holds C at 2 V in this model.</li></ol>
    <h3>How to play</h3><p>Pick a possible cause. Select a test point and predict its voltage. Measure it, then repeat until only one fault fits. Test a repair, explain the result and retry with different values.</p>
    <p>In a blind challenge you get no candidate list or coach hints. The meter still compares your prediction with each result.</p>
    <p><a href="./demo.html#field-guide-recap" target="_blank" rel="noopener">Watch the 15-second field guide recap</a></p>
    <h3>What’s simplified?</h3><p>One ideal voltage source, one fault, weak pull-downs on disconnected points and a fixed 2 V LED drop. Ground is the reference for every reading. The LED current in milliamps is 1,000 × (supply voltage − 2) ÷ resistance when healthy.</p>
    <p class="sub">This is a simulation. Real disconnected nodes can float. Reversed LEDs can be damaged. Keep experiments inside this lab.</p>${action('close','Back to workbench')}`);
  function practiceComparison(){
    const rows=['Guided','Blind'].map(mode=>{
      const { solved_boards, first_fix_count, probes }=StudyPlan.summarize(records.filter(entry=>entry.mode===mode));
      const predictions=names.reduce((total,point)=>total+probes[point].predictions,0);
      const correct=names.reduce((total,point)=>total+probes[point].correct,0);
      return `<tr><th scope="row">${mode}</th><td>${solved_boards}</td>
        <td>${predictions?correct+' / '+predictions:'—'}</td>
        <td>${solved_boards?first_fix_count+' / '+solved_boards:'—'}</td></tr>`;
    }).join('');
    const nextPractice=records.some(entry=>entry.mode==='Blind')?'':'<p>Try a blind challenge to add an independent attempt.</p>';
    return `<section class="practice-comparison" aria-labelledby="practiceTitle">
      <h3 id="practiceTitle">Guided vs blind practice</h3>
      <table><thead><tr><th scope="col">Mode</th><th scope="col">Solved</th>
        <th scope="col">Correct predictions</th><th scope="col">First-try repairs</th></tr></thead>
        <tbody>${rows}</tbody></table>
      <p class="sub">Saved repairs only. Each probe counts once per board.</p>${nextPractice}
    </section>`;
  }
  function book(){
    const entries=records.map((r,i)=>`<details ${i===0?'open':''}><summary>${safe(r.mode)} · ${english[r.fault]} <small>${safe(new Date(r.date).toLocaleString('en-IN',{dateStyle:'short',timeStyle:'short'}))}</small></summary>
      ${line('Board',r.supply+' V · '+r.resistance+' Ω')}${line('First hunch',english[r.guess])}
      ${r.tests.map(m=>line('Point '+safe(m.node)+' · predicted / actual',m.predict+' V / '+m.actual+' V')).join('')}
      ${line('Repair',english[fixKeys[r.fault]])}${line('Attempts · time',r.attempts.length+' · '+r.seconds+' s')}
      ${line('Restored current',r.actual.current+' mA')}${r.idea?`<p><b>First idea</b> ${safe(r.idea)}</p>`:''}
      ${r.explanation?`<p><b>Explanation</b> ${safe(r.explanation)}</p>`:''}
      <p class="sub">${why(r.fault)}</p>
      ${r.products?.length?line('Sarvam calls succeeded',r.products.join(', ')):''}</details>`).join('');
    show('Lab book',records.length?`<p>Up to 20 recent repairs on this device. Notes are included in the download.</p>${practiceComparison()}${action('export',icon('download')+' Export lab book','soft')}${globalThis.StudyPlan?action('studyPlan','Prepare a Cowork study plan','soft'):''}${entries}${action('clear','Clear saved entries','plain')}`:
      `<p>Your first entry will appear here after you repair a circuit and finish the explanation step.</p>${action('close','Back to the lab')}`);
  }
  function studyPlan(){
    const summary=StudyPlan.summarize(records);
    if(!summary.solved_boards){
      show('Study plan','<p>Save a completed repair first so the plan can use your practice counts.</p>'+action('book','Back to lab book'));
      return;
    }
    const probeCounts=names.map(point=>{
      const {correct,predictions}=summary.probes[point];
      return line('Point '+point,predictions?correct+' of '+predictions+' correct':'Untested');
    }).join('');
    show('Plan your next practice',`<p>Review your counts. ${coworkAvailable?'Generate a plan here or copy the request into your Cowork workspace.':'Copy the request into your Cowork workspace.'} The request includes counts only. Your lab notes, dates and recordings stay here.</p>
      <div class="comparison">${line('Solved boards',summary.solved_boards)}${line('Fixed on first try',summary.first_fix_count)}${probeCounts}</div>
      ${coworkAvailable?action('generateStudyPlan','Generate with Cowork','primary'):''}
      <p id="studyPlanStatus" class="sub" role="status"></p>
      <div id="studyPlanAnswer" hidden><h3 tabindex="-1">Your 10-minute study plan</h3><p></p></div>
      <details id="studyPlanCopy" ${coworkAvailable?'':'open'}><summary>Copy the request for Indus Cowork</summary>
        <textarea id="studyPlanRequest" rows="6" readonly aria-label="Cowork study-plan request">${safe(StudyPlan.request(summary))}</textarea>
        <div class="push">${action('copyStudyPlan','Copy Cowork request','soft')}
          <a href="https://indus.sarvam.ai/indus" target="_blank" rel="noopener noreferrer">Open Indus Cowork</a>
        </div>
      </details>
      ${action('book','Back to lab book','plain')}`);
  }
  async function generateStudyPlan(button){
    const status=$('#studyPlanStatus'), answer=$('#studyPlanAnswer'), id=modalEpoch;
    button.disabled=true;
    answer.hidden=true;
    status.textContent='Asking Cowork to make your study plan…';
    try {
      const response=await fetch('/api/cowork',{
        method:'POST',headers:{'content-type':'application/json'},
        body:JSON.stringify(StudyPlan.summarize(records)),signal:AbortSignal.timeout(60_000)
      });
      const data=await response.json();
      if(id!==modalEpoch)return;
      if(!response.ok||typeof data.text!=='string'){
        status.textContent=data.error||'Cowork did not return a study plan. You can copy the request instead.';
        return;
      }
      answer.querySelector('p').textContent=data.text;
      answer.hidden=false;
      status.textContent='Your Cowork study plan is ready.';
      answer.querySelector('h3').focus();
    }catch{
      if(id===modalEpoch)status.textContent='Could not reach Cowork. You can copy the request instead.';
    }finally{
      if(id===modalEpoch)button.disabled=false;
    }
  }
  async function copyStudyPlan(){
    const box=$('#studyPlanRequest'), status=$('#studyPlanStatus');
    try {
      await navigator.clipboard.writeText(box.value);
      status.textContent='Copied. Paste the request into your Cowork study coach.';
    } catch {
      box.focus();box.select();
      status.textContent='Copy the selected text, then paste it into Cowork.';
    }
  }
  function settings(){
    show('Connection & privacy',`<h3>${live?'Sarvam configured':'Local practice'}</h3><p>${live?'A server key is configured. A successful model response confirms access.':'Practice with a local circuit model and built-in prompts in 11 languages. The speaker uses a local device voice when available. AI coaching and speech input need a server configured with a Sarvam key.'}</p>
    <p><a href="./resources.html#products" target="_blank" rel="noopener">How the Sarvam tools work</a></p>
    <h3>What leaves the browser?</h3><p>In connected mode, your first recording goes to Saaras. Dictate turns your recorded explanation into a draft. If you choose to read a worksheet, the image goes to Document AI. A second explanation sends your explanation and readings to Gemma 4 via Token Factory. Starting the spoken viva sends microphone audio to Sarvam Voice Agents. Generating a Cowork plan sends only aggregate lab-book counts. Asking for coaching sends your words and visible measurements to Sarvam 105B. Prism looks for a reference to evidence in your final explanation. Mayura translates the coach’s question. Listening sends the prompt to Bulbul.</p>
    <p>Record only your own voice. Omit sensitive details. The app server does not save audio. Lab entries and selected practice language stay in this browser unless you export them. The interface around the practice prompts is in English.</p>
    ${action('close','Done')}`);
  }
  function track(name){s.used.push(name);updates();}
  function talk(){
    if(canAskFollowUp()){
      show('Think about your reading',`<p>Say what your reading suggests, then ask for a question to help you decide what to test next.</p>
        ${action('record',icon('mic')+' Record up to 22 seconds','soft')}
        <textarea id="transcript" maxlength="600" rows="4" aria-label="Your reasoning"></textarea>
        <p class="sub" id="talkStatus" role="status">Speak or type in your practice language.</p>
        ${action('ask','Ask the coach','primary',true)}
        ${action('close','Back to readings','plain')}`);
      $('#transcript').focus();
      return;
    }
    const after=s.phase==='justify';
    const text=after?s.explanation:s.intent;
    show(after?'Explain your repair':'Your working theory',`<p lang="${Voice.webLocale(lang)}">${after?L.explain:L.intro}</p>
      ${live?action('record',icon('mic')+' Record up to 22 seconds','soft'):''}
      ${live&&after?'<details hidden><summary>Compare with the raw recording transcript</summary><p id="rawText"></p></details>':''}
      ${s.blind&&!s.fixed?'<p class="sub">Choose the fault, probe and voltage yourself. This note records your reasoning.</p>':''}
      <textarea id="transcript" maxlength="600" rows="4" aria-label="Editable transcript or idea" placeholder="${after?'Which measurement changed your mind?':'I think the jumper is loose. I’d check B.'}">${safe(text)}</textarea>
      <p class="sub" id="talkStatus" role="status">${live?(after?'Dictate will prepare your spoken lab note. Verify all voltages and letters.':'Saaras transcribes your voice. Include a test point and voltage, then review the draft.'):'Local note only. Choose the matching fault on the workbench.'}</p>
      ${canAskCoach()?action('ask',icon('wave')+' Ask the coach','primary',!text.trim()):''}
      ${action('note',live?'Keep this note':'Use this note',live?'plain':'primary',!text.trim())}
      ${live?'<details class="worksheet"><summary>Read a worksheet with Document AI</summary><p class="sub">Crop to your own exercise. Remove names and personal details. Reading sends the selected JPEG or PNG (up to 1 MiB) to Sarvam. Check the draft before using it.</p><input type="file" accept="image/jpeg,image/png" aria-label="Worksheet image" id="sheet"><button data-act="readSheet" class="soft" disabled>Read selected image</button><p role="status" class="sub" id="sheetStatus"></p><div hidden id="draftBox"><textarea id="draft" rows="3" readonly aria-label="Extracted worksheet text"></textarea><button class="soft" data-act="appendSheet">Add draft to note</button></div></details>':''}`);
    $('#transcript').focus();
  }
  function recording(){
    const button=$('[data-act=record]');
    if(button.dataset.busy==='recording'){Voice.finish();return;}
    const label=$('#talkStatus'), after=s.phase==='justify', product=after?'Dictate':'Saaras';
    const enable=()=>{
      button.innerHTML=icon('mic')+' Record again';button.disabled=false;button.dataset.busy='';
      $('#transcript').disabled=false;
      toggleSend();
    };
    Voice.record(state=>{
      const isOn=state==='recording';
      button.dataset.busy=state;button.disabled=!isOn;
      button.innerHTML=isOn?icon('stop')+' Stop recording':state==='await'?'Waiting for microphone…':'Transcribing…';
      label.textContent=isOn?'Recording your answer. Tap Stop when done.':state==='await'?'Allow the microphone to record.':product+' is preparing your draft.';
      $('#transcript').disabled=true;toggleSend();
    },data=>{
      if(!data.degraded)track(product);
      $('#transcript').value=data.transcript.slice(0,600);
      label.textContent=product+' · '+data.language+(data.degraded?' · Raw transcript only.':'')+' Check point letters, units and voltages before using.';
      const raw=$('#rawText');
      if(raw){raw.textContent=data.raw||''; raw.parentElement.hidden=!data.raw||data.raw===data.transcript;}
      enable();
    },err=>{label.textContent=err;enable();},after?'dictate':'transcribe');
  }
  function toggleSend(){
    const box=$('#transcript');if(!box)return;
    const read=$('[data-act=readSheet]');if(read)read.disabled=box.disabled||!$('#sheet')?.files?.length;
    const append=$('[data-act=appendSheet]');if(append)append.disabled=box.disabled;
    ['note','ask'].forEach(id=>{const b=$('[data-act='+id+']');if(b)b.disabled=!box.value.trim()||box.disabled;});
  }
  document.addEventListener('change',e=>{
    if(e.target.id==='sheet'){
      $('#draftBox').hidden=true;$('#sheetStatus').textContent='';toggleSend();
    }
  });
  async function readSheet(){
    const file=$('#sheet').files[0], id=modalEpoch;
    if(!file)return;
    const status=$('#sheetStatus'),box=$('#transcript'),record=$('[data-act=record]');
    $('#draftBox').hidden=true;status.textContent='Reading the worksheet…';
    $('#sheet').disabled=record.disabled=box.disabled=true;toggleSend();
    try {
      const draft=await Voice.worksheet(file,lang);
      if(id!==modalEpoch)return;
      track('Document AI');$('#draft').value=draft;$('#draftBox').hidden=false;
      status.textContent='Check this draft. Only the first 600 characters are available.';
    }catch(err){
      if(id===modalEpoch)status.textContent=err.name==='Error'?err.message:'Could not read the worksheet. Type your idea instead.';
    }finally{
      if(id===modalEpoch){$('#sheet').disabled=record.disabled=box.disabled=false;toggleSend();}
    }
  }
  function appendSheet(){
    const draft=$('#draft').value,box=$('#transcript'),combined=[box.value.trim(),draft].filter(Boolean).join('\n');
    box.value=combined.slice(0,600);$('#draftBox').hidden=true;$('#sheetStatus').textContent='';
    $('#talkStatus').textContent=combined.length>600?'The note was trimmed to 600 characters. Review the last line.':'Review the draft, then keep the note or ask for coaching.';
    toggleSend();box.focus();
  }
  function useNote(text){
    if(s.phase==='justify'){
      if(s.explanation!==text){s.evidence=null;s.feedback=null;}
      s.explanation=text;
    }else{if(s.intent!==text){s.suggested=null;s.suggestedV=null;}s.intent=text;s.feedback=null;}
  }
  async function ask(){
    if(!canAskCoach())return;
    const box=$('#transcript'),status=$('#talkStatus'),id=modalEpoch;
    const text=box.value.trim();if(!text)return;
    const after=s.phase==='justify', followUp=canAskFollowUp();
    const context={supply:s.board.supply,resistance:s.board.resistance,readings:s.readings};
    if(after)Object.assign(context,{repair:english[fixKeys[s.board.fault]],current:truth().current});
    const btn=$('[data-act=record]');
    btn.disabled=true;box.disabled=true;toggleSend();status.textContent='Checking your reasoning…';
    try{
      const result=await Voice.post('coach',{text,lang,stage:after?'explain':'predict',context});
      if(id!==modalEpoch)return;
      track('Sarvam 105B');
      let reply=result.feedback,translated=false;
      if(lang!=='en-IN'){
        try{reply=(await Voice.post('translate',{text:reply,lang})).text;translated=true;}
        catch{if(id===modalEpoch)notify('Translation unavailable. Showing the English question.');}
      }
      if(id!==modalEpoch)return;
      if(translated)track('Mayura');
      if(followUp){
        s.feedback={text:reply,translated};
        shut();render();
        return;
      }
      useNote(text);
      s.feedback={text:reply,translated};
      if(after){
        s.evidence=result.evidence;
        if(s.evidence!=null)track('Prism');
      }else{
        s.guess=Bench.faults.includes(result.hypothesis)?result.hypothesis:'';
        s.suggested=names.includes(result.probe)?result.probe:null;
        s.suggestedV=result.expected??null;
        if(s.suggested)s.point=s.suggested;
      }
      shut();render();
      if(!after)notify(s.guess?'Review the selected fault and edit your prediction before measuring.':'Choose the fault you want to test.');
    }catch(e){
      if(id!==modalEpoch)return;
      box.disabled=false;btn.disabled=false;toggleSend();
      status.textContent=followUp
        ? 'Coaching unavailable. Go back to your readings and choose another point.'
        : 'Coaching unavailable. '+e.message+' You can keep your note.';
    }
  }
  function practiceCard(){
    const {supply,resistance}=s.board;
    const current=Bench.solve(Bench.make('ok',supply,resistance*2)).current;
    return {question:'Keep the '+supply+' V supply. If the resistance doubles to '+(2*resistance)+' Ω, what happens to the LED current?',
      answer:'The current halves to '+current.toFixed(2)+' mA. The voltage across the resistor stays at '+(supply-2).toFixed(2)+' V.'};
  }
  function showCard(card,source){
    show('One more question',`<p class="sub">${safe(source)}</p><p><b>${safe(card.question)}</b></p>
      <p class="sub">Say your answer aloud or work it out on paper. Your microphone stays off.</p>
      <details><summary>Check your answer</summary><p>${safe(card.answer)}</p></details>
      ${action('close','Back to my explanation')}`);
  }
  async function secondExplanation(){
    if(!s.fixed || !s.explanation.trim())return notify('Write your explanation first.');
    const context={supply:s.board.supply,resistance:s.board.resistance,readings:s.readings,
      repair:english[fixKeys[s.board.fault]],current:truth().current};
    show('Second explanation','<p role="status">Asking Gemma 4 about your readings…</p>');
    const id=modalEpoch;
    try {
      const response=await Voice.post('secondExplanation',{text:s.explanation.trim(),lang,stage:'explain',context});
      if(id!==modalEpoch)return;
      track('Token Factory');
      show('Second explanation · Gemma 4','<p>'+safe(response.text)+'</p>'+action('close','Back to my note'));
    }catch{
      if(id===modalEpoch)show('Second explanation unavailable','<p>Your typed lab note is still here.</p>'+action('close','Back to my note'));
    }
  }
  function voiceVivaDialog(){
    show('Spoken viva',`<p>The examiner asks two questions in English. Starting sends your microphone audio to Sarvam Voice Agents. You can stop the call at any time.</p>
      <p id="vivaStatus" role="status"></p>
      ${action('startVoiceViva','Start call','primary')}
      ${action('close','Back to my note','plain')}`);
  }
  async function startVoiceViva(button){
    const id=modalEpoch, status=$('#vivaStatus');
    let agent, timer;
    const stop=()=>{
      clearTimeout(timer);
      endViva=undefined;
      return agent?.stop().catch(()=>{});
    };
    endViva=stop;
    button.disabled=true;
    status.textContent='Connecting to the examiner…';
    try {
      const { BrowserAudioInterface, ConversationAgent, InteractionType } = await import(
        'https://cdn.jsdelivr.net/npm/@sarvam/voice-agents-sdk@0.0.42/dist/browser.js/+esm'
      );
      if(id!==modalEpoch||endViva!==stop)return;
      agent=new ConversationAgent({
        apiKey:'bolocircuit',baseUrl:location.origin+'/api/sarvam/',
        config:{
          org_id:'viva', workspace_id:'viva', app_id:'viva', interaction_type:InteractionType.CALL,
          user_identifier:crypto.randomUUID(), user_identifier_type:'custom',
          input_sample_rate:16000, output_sample_rate:16000,
        },
        audioInterface:new BrowserAudioInterface(),
        transcriptCallback:message=>{
          if(id===modalEpoch&&(message.role==='bot'||message.role==='assistant')&&message.content){
            track('Voice Agents');status.textContent=message.content;
          }
        },
        endCallback:()=>{
          if(endViva===stop){clearTimeout(timer);endViva=undefined;}
          if(id===modalEpoch)status.textContent='Viva ended. Return to your note.';
        },
      });
      await agent.start();
      if(id!==modalEpoch||endViva!==stop){await agent.stop();return;}
      status.textContent='Listen for the examiner. Close this dialog to end the call.';
      timer=setTimeout(stop,55_000);
    }catch{
      if(endViva===stop)await stop();
      if(id===modalEpoch)status.textContent='The spoken viva could not start. You can still type your note.';
    }
  }
  async function speak(feedback){
    const text=feedback?s.feedback?.text:$('#prompt').textContent;
    const locale=feedback&&!s.feedback.translated?'en-IN':lang;
    if(!text)return;
    const run=s;
    const product=await Voice.listen(text,locale,live,notify);
    if(product&&s===run){track(product);updates();}
  }
  document.addEventListener('input',e=>{
    if(e.target.id==='transcript')toggleSend();
    if(e.target.id==='explain'){
      s.explanation=e.target.value;s.feedback=null;s.evidence=null;panel.querySelector('.tutor')?.remove();
      $('[data-act=save]').disabled=!s.explanation.trim();
    }
  });
  function selectPoint(n){
    s.point=n;s.expect=(n===s.suggested?s.suggestedV:null);render();
    if(s.phase==='idea')notify('Probe '+n+' selected. Choose a possible fault to continue.');
    else if(!s.fixed&&s.phase!=='test'&&s.readings[n]==null){
      advance('test');
    }
  }
  function measure(){
    if(!s.point||s.expect==null||s.readings[s.point]!=null)return;
    const actual=truth()[s.point];
    s.tests.push({node:s.point,predict:s.expect,actual});
    s.readings[s.point]=actual;s.feedback=null;
    advance('result');
  }
  function apply(){
    if(!s.repair||candidates().length!==1)return;
    s.attempts.push(s.repair);
    s.fixed=Bench.solve(Bench.repair(s.board,s.repair)).lit;
    if(s.fixed){s.point='C';s.feedback=null;advance('justify');}
    else{
      s.repair='';advance('repair');
      notify(L.again);
    }
  }
  function switchTo(mode){
    const change=()=>{start(mode,mode?Bench.next(s.board):Bench.make('led'));window.scrollTo(0,0);};
    if(s.saved||(!s.tests.length&&!s.guess&&!s.intent))return change();
    show('Switch labs?',`<p>This will discard this unfinished attempt. Saved entries will stay in your lab book.</p>${action('confirmSwitch','Switch labs')}${action('close','Keep working','plain')}`);
    $('[data-act=confirmSwitch]').onclick=()=>{shut();change();};
  }
  document.addEventListener('click',e=>{
    const b=e.target.closest('button[data-act]');if(!b||b.disabled)return;
    const act=b.dataset.act,v=b.dataset.value;
    switch(act){
      case 'home':window.scrollTo(0,0);break;
      case 'guide':if(s.blind&&!s.fixed){show('Blind challenge',`<p>Try to find the fault without the field guide. Choose a cause, test voltages, then select a repair. The guide returns after you solve the challenge.</p>${action('close','Keep working')}`);}else help();break;
      case 'book':book();break;
      case 'settings':settings();break;
      case 'close':shut();break;
      case 'point':selectPoint(v);break;
      case 'reset':
        if(!s.tests.length&&!s.intent&&!s.guess||s.saved){start(s.blind,s.board);break;}
        show('Restart this board?',`<p>Your unsaved measurements and notes will be cleared.</p>${action('restart','Restart lab')}${action('close','Keep working','plain')}`);break;
      case 'restart':shut();start(s.blind,s.board);break;
      case 'switch':switchTo(!s.blind);break;
      case 'new':switchTo(true);break;
      case 'guess':s.guess=v;render();break;
      case 'predict':if(s.guess){s.point=s.point||s.suggested;s.expect=(s.point&&s.point===s.suggested)?s.suggestedV:null;advance('test');}break;
      case 'expect':s.expect=Number(v);render();break;
      case 'hint':s.hint=true;render();break;
      case 'back':s.point=s.tests.at(-1)?.node||null;s.expect=null;advance(s.tests.length?'result':'idea');break;
      case 'measure':measure();break;
      case 'more':s.point=null;s.expect=null;advance('test');break;
      case 'torepair':s.point=s.tests.at(-1).node;advance('repair');break;
      case 'repair':s.repair=v;render();break;
      case 'apply':apply();break;
      case 'talk':talk();break;
      case 'record':recording();break;
      case 'readSheet':readSheet();break;
      case 'appendSheet':appendSheet();break;
      case 'secondExplanation':secondExplanation();break;
      case 'voiceViva':voiceVivaDialog();break;
      case 'startVoiceViva':startVoiceViva(b);break;
      case 'localViva':showCard(practiceCard(),'Local practice · Ohm’s law');break;
      case 'ask':ask();break;
      case 'note':useNote($('#transcript').value.trim());shut();render();break;
      case 'listen':speak(false);break;
      case 'listenFeedback':speak(true);break;
      case 'save':storeCase(true);break;
      case 'summary':storeCase(false);break;
      case 'studyPlan':studyPlan();break;
      case 'generateStudyPlan':generateStudyPlan(b);break;
      case 'copyStudyPlan':copyStudyPlan();break;
      case 'export':{
        const href=URL.createObjectURL(new Blob([JSON.stringify(records,null,2)],{type:'application/json'}));
        const a=document.createElement('a');a.href=href;a.download='BoloCircuit-lab-book.json';a.click();setTimeout(()=>URL.revokeObjectURL(href),5000);break;
      }
      case 'clear':show('Clear the lab book?',`<p>All entries saved in this browser will be removed. This cannot be undone.</p>${action('erase','Delete entries')}${action('close','Cancel','plain')}`);break;
      case 'erase':records=[];try{localStorage.removeItem('bolocircuit-v1');}catch{} updates();book();break;
    }
  });
  async function checkConnection(retry=true){
    try {
      const response=await fetch('/api/status',{signal:AbortSignal.timeout(4000)});
      if(response.status>=500)throw new Error("Connection check failed.");
      if(!response.ok)return;
      const data=await response.json();
      voiceViva=data?.voiceViva===true;
      coworkAvailable=data?.coworkStudyPlan===true;
      live=data?.live===true;
      if(live||voiceViva||coworkAvailable){
        updates();
        if(!modal.open&&document.activeElement?.id!=='explain')render();
      }
    } catch {
      if(retry)setTimeout(()=>checkConnection(false),2000);
    }
  }
  start();
  // The single-file edition intentionally has no remote traffic.
  if(location.protocol!=='file:'&&!window.LOCAL_EDITION)checkConnection();
})();
