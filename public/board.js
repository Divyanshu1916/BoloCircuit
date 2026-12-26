// Interactive PCB illustration. The model alone supplies readings and light state.
(() => {
  const x = {A:198,B:383,C:574};
  const screws = [[66,48],[694,48],[66,268],[694,268]];
  const band = {220:['#bc4029','#bc4029'],330:['#f48026','#f48026'],470:['#efc426','#854897'],680:['#086ba2','#858789']};
  const circles = (cx,cy,outer=12) => `<circle cx="${cx}" cy="${cy}" r="${outer+2}" fill="#0c3432"/>
    <circle cx="${cx}" cy="${cy}" r="${outer}" fill="url(#gold)"/><circle cx="${cx}" cy="${cy}" r="${outer*.62}" fill="#66451f"/>
    <circle cx="${cx}" cy="${cy-1}" r="${outer*.55}" fill="#152522"/>`;
  const screw=(X,Y,r=12)=>`<g transform="translate(${X} ${Y}) rotate(-28)">
      <circle r="${r+4}" fill="#001818" opacity=".65"/><circle r="${r+1}" cy="1.5" fill="#3d4951"/>
      <circle r="${r}" fill="url(#silver)"/><path d="M-${r*.69} 1 H${r*.69} M0 -${r*.69} v${r*1.38}" stroke="#e4e4e1" stroke-width="4"/>
      <path d="M-${r*.69} 0 H${r*.69} M0 -${r*.69} v${r*1.38}" stroke="#455057" stroke-width="3.6"/></g>`;
  const cable=(path,red)=>`<path d="${path}" stroke="#000" stroke-width="13" transform="translate(1,4)" opacity=".35"/>
    <path d="${path}" stroke="${red?'#982828':'#060709'}" stroke-width="11"/>
    <path d="${path}" stroke="${red?'#f54735':'#25282e'}" stroke-width="8" transform="translate(0 -1)"/>
    <path d="${path}" stroke="${red?'#ff8f6f':'#545960'}" stroke-width="1.7" transform="translate(0 -3)"/>`;
  const gradient = (name,colors,h=false)=>`<linearGradient id="${name}" x2="${h?'100%':'0%'}" y2="${h?'0%':'100%'}">${colors.map((c,i)=>`<stop offset="${i/(colors.length-1)}" stop-color="${c}"/>`).join('')}</linearGradient>`;
  function digits(value){
    const codes={0:63,1:6,2:91,3:79,4:102,5:109,6:125,7:7,8:127,9:111,'-':64};
    const bars=['M3 1H20','M22 4V20','M22 26V42','M20 45H3','M1 42V26','M1 20V4','M3 23H20'];
    const display=value==null?'---':value.toFixed(2).replace('.','');
    return `<g transform="translate(301 350) skewX(-5)" fill="#9ffeca" stroke="#9ffeca" stroke-linecap="round" stroke-width="4">
      ${[...display].map((v,i)=>`<g transform="translate(${[0,45,79][i]} 0)">${bars.map((b,k)=>`<path d="${b}" opacity="${codes[v]&(1<<k)?1:0.08}"/>`).join('')}</g>`).join('')}
      <circle cx="32" cy="44" r="2.7" stroke="none"/></g>`;
  }
  globalThis.drawCircuit=({board,lit,point,value,seen})=>{
    const bands=band[board.resistance];
    const dx=point?x[point]:640;
    const probe=point?`M${dx} 137 L${dx+23} 184`:'M625 342 L659 374';
    const tail=point?`M${dx+40} 216 C${Math.min(dx+112,695)} 348 690 264 689 359 Q685 412 562 378`:'M680 394 C732 442 636 435 562 378';
    const testPoints=Object.entries(x).map(([n,cx])=>`<g transform="translate(${cx} 137)">
      <circle r="24" fill="#062c29" stroke="#b0e0cb" stroke-opacity=".48" stroke-width="1.6"/>
      ${circles(0,0,16)}
      <path d="M0 -25V-34" stroke="#92baba" stroke-width="1.75"/></g>`).join('');
    return `<svg viewBox="0 0 760 455" aria-hidden="true" xmlns="http://www.w3.org/2000/svg" class="pcb">
    <defs>
      ${gradient('pcb',['#147867','#095448','#0c5149','#083a37'])}
      ${gradient('gold',['#ffefb8','#efc96c','#ae7628','#ffe3a3'])}
      ${gradient('steel',['#8c978f','#f7faf9','#9ea6ad','#555f65'])}
      ${gradient('silver',['#f6f4e8','#afb8ba','#808992'])}
      ${gradient('blue',['#92dcff','#4297df','#2362ad'])}
      ${gradient('rubber',['#5e6268','#373c43','#272a32','#15191e'])}
      ${gradient('bead',['#ad895b','#fbe6b5','#fae2ba','#d6b17e','#88643d'])}
      ${gradient('glass',['#0a1012','#182927','#10191c'])}
      ${gradient('redtip',['#a61817','#fd5237','#ff9180','#da291e','#8b1310'],true)}
      <radialGradient id="lens" cx=".36" cy=".31" r=".7">
        <stop stop-color="${lit?'#fffbd7':'#cc6158'}"/><stop offset=".43" stop-color="${lit?'#fff1a0':'#871f25'}"/>
        <stop offset=".85" stop-color="${lit?'#ff4226':'#501321'}"/><stop offset="1" stop-color="${lit?'#fb2214':'#9d3430'}"/>
      </radialGradient>
      <radialGradient id="light"><stop stop-color="#ffcf73" stop-opacity="1"/><stop offset=".45" stop-color="#ff4221" stop-opacity=".7"/><stop offset="1" stop-color="#ff220d" stop-opacity="0"/></radialGradient>
      <pattern id="holes" width="13" height="13" patternUnits="userSpaceOnUse">
        <circle cx="6" cy="6" r="2.7" fill="#051f1d" stroke="#91d8aa" stroke-opacity=".5" stroke-width="1.2"/>
      </pattern>
      <pattern id="grid" width="20" height="20" patternUnits="userSpaceOnUse"><circle cx="10" cy="10" r="1" fill="#afccde" opacity=".17"/></pattern>
      <filter id="shadow" x="-30%" y="-30%" height="175%" width="160%"><feDropShadow dx="0" dy="6" stdDeviation="5" flood-opacity=".38"/></filter>
    </defs>
    <rect width="760" height="455" fill="url(#grid)"/>
    <g filter="url(#shadow)"><rect x="40" y="28" width="680" height="271" rx="19" fill="#032422"/>
      <rect x="40" y="23" width="680" height="269" rx="18" fill="url(#pcb)" stroke="#44aa89" stroke-width="1.7"/></g>
    <rect x="51" y="34" width="658" height="247" rx="12" stroke="#96e6cb" stroke-opacity=".3" fill="none"/>
    <g fill="none" stroke="#8ec7ad" stroke-width="1.3" opacity=".23">
      <path d="M87 42H253l18 18h70l18-18h170l26 26h63l8-8h44 M91 48h159l18 18h76l18-18h165l25 26h71l8-8h37 M88 54h157l19 19h84l20-19h150l14 14"/>
      <path d="M156 264h81l19-19h46l16 16h214l21-21h38 M159 270h85l19-19h36l16 16h222l20-20h45 M160 258h74l18-19h54l16 16h207l20-21h34"/>
    </g>
    <path d="M88 246h66v28H88zM414 70h104v25H414zM242 183h101v26H242z" fill="url(#holes)"/>
    ${screws.map(([a,b])=>screw(a,b,10)).join('')}
    <g font-size="17" font-weight="400" text-anchor="middle" fill="#cdf6df">
      <text x="113" y="93">${board.supply}V DC</text><text x="292" y="170">J1</text>
      <text x="480" y="185">R1 · ${board.resistance}Ω</text><text x="648" y="103">D1</text>
      <text x="207" y="255">GND</text><text x="608" y="274" font-size="14" letter-spacing="2" opacity=".75">BC / 01</text>
    </g>
    <g stroke-linejoin="round" fill="none" stroke-linecap="round">
      <path d="M114 137H239 M346 137H426 M536 137H651V151 M651 209V222H114" stroke="#07322d" stroke-width="17"/>
      <path d="M114 137H239 M346 137H426 M536 137H651V151 M651 209V222H114" stroke="#69c2a5" stroke-width="10"/>
      ${lit?'<path class="flow" d="M114 137H239 M346 137H426 M536 137H651V151 M651 209V222H114" stroke="#f8ffb5" stroke-dasharray="6 14" stroke-width="4"/>':''}
    </g>
    <g filter="url(#shadow)"><rect x="83" y="110" width="64" height="129" fill="#113b76" rx="6"/>
      ${[110,176].map(y=>`<rect x="81" y="${y}" width="64" height="60" rx="5" fill="url(#blue)" stroke="#143961"/>
      <rect x="87" y="${y+5}" width="52" height="44" rx="4" fill="#215897" stroke="#82cbfc"/>${screw(113,y+27,16)}`).join('')}
      <g text-anchor="middle" font-size="22" fill="#defbdf"><text x="161" y="126">+</text><text x="161" y="210">−</text></g>
    </g>
    ${circles(239,137)}${circles(346,137)}
    <g filter="url(#shadow)" fill="none" stroke-linecap="round">
      <path d="M239 137C239 58 346 58 346 137" stroke="#843400" stroke-width="15"/>
      <path d="M239 135C239 58 346 58 346 135" stroke="#ff9519" stroke-width="11"/>
      <path d="M236 129C236 60 338 55 348 125" stroke="#ffe181" stroke-width="3.2"/>
      <path d="M239 131v5 M346 131v5" stroke="#22252b" stroke-width="12"/>
    </g>
    ${circles(420,137,9)}${circles(536,137,9)}
    <g filter="url(#shadow)">
      <rect x="419" y="133" width="117" height="8" rx="4" fill="url(#steel)"/>
      <path d="M433 125Q436 116 446 117L461 120H495L509 117Q523 116 524 128V145Q523 158 510 157L496 154H461L446 157Q433 158 433 145Z" fill="url(#bead)"/>
      <path d="M446 117v40" stroke="${bands[0]}" stroke-width="8"/><path d="M463 120v34" stroke="${bands[1]}" stroke-width="8"/>
      <path d="M480 120v34" stroke="#743624" stroke-width="8"/><path d="M508 118v38" stroke="#b5912c" stroke-width="6"/>
      <path d="M441 126h74" stroke="#fff" stroke-opacity=".31" stroke-width="5" stroke-linecap="round"/>
    </g>
    ${testPoints}
    <rect x="611" y="125" width="79" height="107" rx="12" fill="none" stroke="#b9e9d6" stroke-dasharray="6 4" opacity=".6"/>
    <path d="M651 139V222" stroke="url(#steel)" stroke-width="8"/>
    <g filter="url(#shadow)"><circle cx="651" cy="178" r="35" fill="#44131a" stroke="#cc6055" stroke-width="2"/>
      <circle cx="651" cy="177" r="30" fill="url(#lens)" stroke="#b33431" stroke-width="1.5"/>
      <path d="M629 172Q630 160 644 155" stroke="#ffeee2" opacity=".66" stroke-width="5" stroke-linecap="round" fill="none"/>
    </g>
    ${lit?'<circle cx="651" cy="178" r="88" fill="url(#light)"/><circle cx="651" cy="178" r="16" fill="#fffadd"/>':''}
    <g filter="url(#shadow)"><rect x="152" y="328" width="458" height="111" rx="20" fill="#090c10"/>
      <rect x="152" y="319" width="458" height="112" rx="20" fill="url(#rubber)" stroke="#797e84" stroke-width="1.6"/>
      <rect x="261" y="334" width="207" height="81" rx="12" fill="url(#glass)" stroke="#090b0c" stroke-width="6"/>
      <path d="M269 412H460" stroke="#838c8c" stroke-opacity=".45" stroke-width="2.4"/>
      <text x="177" y="361" fill="#f0f5f4" font-size="21">V⎓</text>
      <text x="177" y="390" fill="#bdc6cd" font-size="15">METER</text>
      ${digits(value)}
      <text x="424" y="394" font-size="26" fill="#a4ffd4">V</text>
      <g fill="#e3eaef" font-size="13.5" text-anchor="middle"><text x="508" y="414">COM</text><text x="562" y="414">VΩ</text></g>
      <circle cx="508" cy="374" r="21" stroke="#777d89" stroke-width="2" fill="#0b0d12"/>
      <circle cx="562" cy="374" r="21" stroke="#ff7961" stroke-width="2" fill="#ad261c"/>
    </g>
    <g fill="none" stroke-linecap="round" stroke-linejoin="round">
      ${cable("M508 373 C510 326 504 307 437 307 H313 Q270 307 259 274L239 222",false)}
      ${circles(239,222,12)}
      <circle cx="239" cy="222" r="8" fill="#121518" stroke="#50575e" stroke-width="4"/>
      ${cable(tail,true)}
      <path d="${probe}" stroke="#2b2423" stroke-width="7"/><path d="${probe}" stroke="#ced2cf" stroke-width="4"/>
      <g transform="translate(${point?dx:625} ${point?137:342}) rotate(${point?-27:-47})">
        <rect x="-8" y="24" width="16" height="65" rx="7" fill="url(#redtip)" stroke="#832522" stroke-width="1.5"/>
        <path d="M-12 44h24" stroke="#b41f15" stroke-width="9"/><path d="M-12 42h24" stroke="#fe503a" stroke-width="5"/>
        <path d="M-6 61h12 M-6 67h12 M-6 73h12" stroke="#98281e" stroke-width="3"/>
      </g>
    </g>
    </svg>${Object.entries(x).map(([n,cx])=>`<button class="pin p${n} ${point===n?'active':seen[n]!=null?'tested':''}" data-act="point" data-value="${n}" aria-label="Test point ${n}" aria-pressed="${point===n}"><span>${n}</span></button>`).join('')}`;
  };
})();
