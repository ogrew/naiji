// nest.js — naiji の画面（Auto / Manual / Series）。描画は naiji-core.js
function V(){ return {style:$('style').value,ink:$('ink').value,paper:$('paper').value,sw:+$('sw').value,taper:+$('taper').value,balance:+$('balance').value,inner:+$('inner').value,plist:$('plist').checked,plpos:$('plpos').value,plsize:+$('plsize').value,plgap:+$('plgap').value,borders:$('borders').checked,ruler:$('ruler').checked,caption:$('capt').checked,lsize:+$('lsize').value}; }
function syncCFG(){ CFG.tol=+$('tol').value; CFG.minsz=+$('minsz').value; CFG.enclose=$('enclose').checked; SCOPE=$('scope').value; }
let renderingThumb=false; window.afterRender=()=>{ if(!renderingThumb)updateThumb(); };
function renderLayers(){ const box=$('layers'); box.innerHTML=''; const mustContainFlag=$('contain').checked;
  layers.forEach((L,i)=>{ const prev=layers[i-1]; const must=(mustContainFlag&&i>0&&prev&&prev.ch&&prev.slot!=null)?leafName(leaves(layerTree(prev))[prev.slot]):null;
    const row=document.createElement('div'); row.className='layer'; if(i===sel)row.classList.add('sel'); const head=document.createElement('div'); head.className='lh'; head.innerHTML='<b>layer '+(i+1)+'</b>'+(must?' <span class="hint">must contain '+must+'</span>':'')+'<span class="hint" style="margin-left:auto">'+(i===sel?'selected':'')+'</span>'; head.style.cursor='pointer'; head.onclick=()=>{ sel=(sel===i)?-1:i; renderLayers(); render(); }; row.appendChild(head);
    // depth
    const dsel=document.createElement('select'); [1,2,3].forEach(d=>{const o=document.createElement('option');o.value=d;o.textContent='depth '+d;if(d===L.depth)o.selected=true;dsel.appendChild(o);}); dsel.onchange=()=>{L.depth=+dsel.value;L.skel=null;L.ch=null;L.slot=null;layers.length=i+1;renderLayers();render();};
    // skeleton
    const rows=skelOptions(L.depth,must,new Set(layers.slice(0,i).map(l=>l.ch))); const ssel=document.createElement('select'); const o0=document.createElement('option');o0.value='';o0.textContent='— skeleton —';ssel.appendChild(o0);
    rows.forEach(r=>{const o=document.createElement('option');o.value=r.k;o.textContent=r.k+'  ('+r.chars.length+')';if(r.k===L.skel)o.selected=true;ssel.appendChild(o);});
    ssel.onchange=()=>{L.skel=ssel.value||null;L.ch=null;L.slot=null;layers.length=i+1;renderLayers();render();};
    const rnd=document.createElement('button'); rnd.textContent='⚄'; rnd.title='骨格をランダムに'; rnd.onclick=()=>{ if(!rows.length)return; const w=rows.map(r=>Math.sqrt(r.chars.length)); const tot=w.reduce((a,b)=>a+b,0); let x=Math.random()*tot; let r=rows[0]; for(let k=0;k<rows.length;k++){x-=w[k];if(x<=0){r=rows[k];break;}} L.skel=r.k;L.ch=null;L.slot=null;layers.length=i+1;renderLayers();render(); };
    const line1=document.createElement('div'); line1.className='ll'; dsel.style.display='none'; line1.append(dsel,ssel,rnd); row.appendChild(line1);
    // chars
    if(L.skel){ const chars=(rows.find(r=>r.k===L.skel)||{chars:[]}).chars; const cl=document.createElement('div'); cl.className='chars';
      chars.slice(0,600).forEach(c=>{const b=document.createElement('button');b.textContent=c;b.className=c===L.ch?'on':'';b.onclick=()=>{L.ch=c;L.adj=null;replaceKeep(i);renderLayers();render();};cl.appendChild(b);});
      const rc=document.createElement('button'); rc.textContent='⚄'; rc.title='字をランダムに'; rc.className='rnd'; rc.onclick=()=>{L.ch=chars[Math.floor(Math.random()*chars.length)];L.adj=null;replaceKeep(i);renderLayers();render();}; cl.prepend(rc);
      row.appendChild(cl); }
    // slot
    if(L.ch){ const t=layerTree(L); const slots=slotsOf(L.ch,t); const sl=document.createElement('div'); sl.className='slots'; sl.append('slot: ');
      slots.forEach((s,k)=>{const b=document.createElement('button');b.textContent=s.name;b.className=(k===L.slot?'on ':'')+(s.g?'':'na');b.disabled=!s.g;b.title=s.shape;b.onclick=()=>{L.slot=k;keepChildren(i);renderLayers();render();};sl.appendChild(b);});
      const rs=document.createElement('button'); rs.textContent='⚄'; rs.className='rnd'; rs.onclick=()=>{const ok=slots.map((s,k)=>s.g?k:-1).filter(k=>k>=0); if(!ok.length)return; L.slot=ok[Math.floor(Math.random()*ok.length)];layers.length=i+1;renderLayers();render();}; sl.appendChild(rs);
      row.appendChild(sl); }
    const adj=L.adj||{dx:0,dy:0,s:1}; const ad=document.createElement('div'); ad.className='slots'; ad.append('adjust: ');
    const info=document.createElement('span'); info.className='hint'; info.style.fontFamily="'Mono',monospace"; info.textContent='x '+adj.dx.toFixed(1)+'  y '+adj.dy.toFixed(1)+'  ×'+adj.s.toFixed(2); ad.appendChild(info);
    const mk=(t,f)=>{const b=document.createElement('button');b.textContent=t;b.className='rnd';b.onclick=()=>{f();renderLayers();render();};ad.appendChild(b);};
    mk('−',()=>{L.adj=adj;adj.s=Math.max(0.3,adj.s/1.04);}); mk('+',()=>{L.adj=adj;adj.s=Math.min(3,adj.s*1.04);}); mk('reset',()=>{L.adj={dx:0,dy:0,s:1};});
    row.appendChild(ad);
    box.appendChild(row); });
  const last=layers[layers.length-1]; const canAdd=!last||(last.ch&&last.slot!=null); $('add').disabled=!canAdd; $('autoadd').disabled=false; }
// 層 i の字を変えたとき：下の層が新しい葉の条件を満たせるなら残す（満たす葉を自動で選ぶ）。無理なら下を消す
function replaceKeep(i){ const L=layers[i]; const next=layers[i+1]; if(!next||!next.ch){ L.slot=null; layers.length=i+1; return; }
  const slots=slotsOf(L.ch,layerTree(L)); const must=$('contain').checked; const ok=slots.map((s,k)=>({s,k})).filter(x=>x.s.g&&(!must||contains(next.ch,x.s.name)));
  if(ok.length){ const prefer=ok.find(x=>x.k===L.slot)||ok[0]; L.slot=prefer.k; } else { L.slot=null; layers.length=i+1; } }
// 層 i の葉を変えたとき：下の層がその葉を含んでいれば残す
function keepChildren(i){ const L=layers[i]; const next=layers[i+1]; if(!next||!next.ch)return; const slots=slotsOf(L.ch,layerTree(L)); const name=slots[L.slot]&&slots[L.slot].name; const must=$('contain').checked; if(!(slots[L.slot]&&slots[L.slot].g)||(must&&!contains(next.ch,name))) layers.length=i+1; }
function addLayer(){ const last=layers[layers.length-1]; layers.push({depth:last?last.depth:1,skel:null,ch:null,slot:null}); renderLayers(); }
function autoFill(L,i){ const mustContainFlag=$('contain').checked; const prev=layers[i-1]; const must=(mustContainFlag&&i>0&&prev&&prev.ch&&prev.slot!=null)?leafName(leaves(layerTree(prev))[prev.slot]):null; const rows=skelOptions(L.depth,must,new Set(layers.slice(0,i).map(l=>l.ch))); if(!rows.length)return false;
  const w=rows.map(r=>Math.sqrt(r.chars.length)); const tot=w.reduce((a,b)=>a+b,0); let x=Math.random()*tot; let r=rows[0]; for(let k=0;k<rows.length;k++){x-=w[k];if(x<=0){r=rows[k];break;}} L.skel=r.k; L.ch=r.chars[Math.floor(Math.random()*r.chars.length)];
  const slots=slotsOf(L.ch,layerTree(L)); let ok=slots.map((s,k)=>s.g?k:-1).filter(k=>k>=0); if(!ok.length){L.slot=null;return true;}
  // 次の層に続けられる葉（その部品を含む字がプールにある）を優先
  L.cont=true; if(mustContainFlag){ const ex=new Set(layers.slice(0,i+1).map(l=>l.ch)); const cont=ok.filter(k=>skelOptions(L.depth,slots[k].name,ex).length); if(cont.length)ok=cont; else L.cont=false; }
  // 面積の大きい葉を少し優先
  const areas=ok.map(k=>{const b=slots[k].g.bb;return (b[2]-b[0])*(b[3]-b[1]);}); const ta=areas.reduce((a,b)=>a+b,0); let y=Math.random()*ta; L.slot=ok[0]; for(let k=0;k<ok.length;k++){y-=areas[k];if(y<=0){L.slot=ok[k];break;}} return true; }
function autoN(n){ const start=layers.length; const last=layers[start-1]; if(last&&(!last.ch||last.slot==null)){ layers.length=start-1; } for(let k=0;k<n;k++){ const L={depth:+$('adepth').value,skel:null,ch:null,slot:null}; layers.push(L); let got=false; for(let tries=0;tries<25;tries++){ if(!autoFill(L,layers.length-1))break; if(L.cont||k===n-1){got=true;break;} } /* 続けられる字が引けるまで引き直す */ if(!got){ if(!L.ch){layers.pop();} break; } } renderLayers(); render(); }

// ---------- 系列（部首・部品を固定して、残りを引き直す） ----------
// pin（層ごと）: {m:'skel'} 骨格だけ同じ / {m:'keep'} 字ごと固定 / {m:'part',k} 骨格と k 番目の葉を固定（同じ位置に同じ部品）
let LN={}; const leafNamesOf=(ch,depth)=>LN[depth+ch]||(LN[depth+ch]=leaves(truncate(expand(ch,6),depth)).map(leafName));
// 部首（の近似）：流し込み先でない葉のうち、同じ骨格・同じ位置でいちばん多くの字と共有されるもの（語 → 言、頭 → 頁、問 → 門）
function radicalPin(L,hasNext){ const names=leafNamesOf(L.ch,L.depth); const sk=L.skel||skel(layerTree(L)); const pool=(SK[L.depth]||buildSkeletons(L.depth))[sk]||[];
  let best=null; names.forEach((nm,k)=>{ if(hasNext&&k===L.slot)return; const cnt=pool.filter(c=>leafNamesOf(c,L.depth)[k]===nm).length; if(cnt>=2&&(!best||cnt>best.cnt))best={k,cnt}; });
  return best?{m:'part',k:best.k}:{m:'skel'}; }
function presetPins(base,mode){ return base.map((L,i)=>{ const hasNext=i+1<base.length; if(mode==='all'||(mode==='outer'&&i===0))return radicalPin(L,hasNext); return {m:'skel'}; }); }
function variantOf(tpl,pins){ const must0=$('contain').checked; const out=[]; const n=tpl.filter(l=>l.ch).length;
  for(let i=0;i<n;i++){ const T=tpl[i]; const pin=(pins&&pins[i])||{m:'skel'}; const sk=T.skel||skel(layerTree(T)); const prev=out[i-1]; const need=(must0&&prev&&prev.slot!=null)?leafName(leaves(layerTree(prev))[prev.slot]):null;
    if(pin.m==='keep'){ if(need&&!contains(T.ch,need))return null; out.push(Object.assign({},T,{adj:T.adj?Object.assign({},T.adj):null})); continue; }
    const pname=pin.m==='part'?leafNamesOf(T.ch,T.depth)[pin.k]:null;
    const rows=skelOptions(T.depth,need,new Set(out.map(l=>l.ch))).filter(r=>r.k===sk); if(!rows.length)return null; const hasNext=i+1<n; const N=hasNext?tpl[i+1]:null; const nsk=hasNext?(N.skel||skel(layerTree(N))):null;
    const np=hasNext?((pins&&pins[i+1])||{m:'skel'}):null; const npn=np&&np.m==='part'?leafNamesOf(N.ch,N.depth)[np.k]:null;
    // 次の層がこの葉の部品を含む字を（次の層の固定条件のもとで）引けるか
    const nextOK=(name,ex)=>np.m==='keep'?contains(N.ch,name):skelOptions(N.depth,name,ex).some(r=>r.k===nsk&&(npn==null||r.chars.some(c=>leafNamesOf(c,N.depth)[np.k]===npn)));
    let pool=rows[0].chars; if(pname!=null)pool=pool.filter(c=>leafNamesOf(c,T.depth)[pin.k]===pname); if(!pool.length)return null;
    const cand=pool.slice().sort(()=>Math.random()-0.5).slice(0,pname!=null?40:12); let L=null;
    for(const c of cand){ const cL={depth:T.depth,skel:sk,ch:c,slot:null}; if(!hasNext){L=cL;break;} const slots=slotsOf(c,layerTree(cL)); let ok=slots.map((s,k)=>s.g?k:-1).filter(k=>k>=0);
      if(pname!=null&&pin.k!==T.slot)ok=ok.filter(k=>k!==pin.k); // 固定した部品は流し込み先にしない（見える側に残す）
      if(must0){ const ex=new Set(out.map(l=>l.ch).concat([c])); ok=ok.filter(k=>nextOK(slots[k].name,ex)); }
      if(ok.length){ cL.slot=ok.includes(T.slot)?T.slot:ok[Math.floor(Math.random()*ok.length)]; L=cL; break; } }
    if(!L)return null; out.push(L); }
  return out; }
let series=null; // {n, cells:[layers...], cur, pins:[pin...]}
const copyLayers=ls=>ls.filter(l=>l.ch).map(l=>Object.assign({},l,{adj:l.adj?Object.assign({},l.adj):null}));
function seriesCells(n,base,pins){ const total=n*n; const cells=[copyLayers(base)]; const seen=new Set([cells[0].map(l=>l.ch).join('')]);
  for(let tries=0;cells.length<total&&tries<80;tries++){ const v=variantOf(cells[0],pins); if(!v)continue; const key=v.map(l=>l.ch).join(''); if(seen.has(key))continue; seen.add(key); cells.push(v); }
  return cells; }
const baseKey=ls=>ls.filter(l=>l.ch).map(l=>l.ch+(l.slot==null?'':l.slot)).join('');
function enterSeries(){ const n=+$('grid').value; const base=copyLayers(layers);
  if(!(series&&baseKey(series.cells[0])===baseKey(base))){ series={n,cells:null,cur:0,pins:presetPins(base,$('bind').value)}; series.cells=seriesCells(n,base,series.pins); }
  else if(series.n!==n){ series.n=n; series.cells=seriesCells(n,series.cells[0],series.pins); series.cur=0; }
  else { series.cells[0]=base; series.cur=0; }
  layers=series.cells[0]; sel=-1; renderSeries(); render(); }
function reshuffle(){ series.cells=seriesCells(series.n,series.cells[0],series.pins); series.cur=0; layers=series.cells[0]; sel=-1; renderSeries(); render(); }
const pinLabel=(L,p)=>p.m==='keep'?L.ch:p.m==='part'?leafNamesOf(L.ch,L.depth)[p.k]:'·';
function leaveSeries(){ if(series){ layers=copyLayers(series.cells[0]); } sel=-1; }
function thumbOf(k){ const keep=layers, ks=sel; layers=series.cells[k]; sel=-1; renderingThumb=true; render(); renderingThumb=false; const sv=$('stage').cloneNode(true); sv.querySelectorAll('.ui').forEach(x=>x.remove()); sv.removeAttribute('id'); layers=keep; sel=ks; return sv; }
function renderSeries(){ const n=series.n, total=n*n; const g=$('sgrid'); g.innerHTML=''; g.style.gridTemplateColumns='repeat('+n+',1fr)';
  for(let k=0;k<total;k++){ let sv; if(series.cells[k]){ sv=thumbOf(k); } else { sv=document.createElementNS(NS,'svg'); sv.setAttribute('viewBox','0 0 10 10'); } sv.dataset.k=k; if(k===series.cur)sv.classList.add('cur'); sv.onclick=()=>{ if(!series.cells[k])return; series.cur=k; layers=series.cells[k]; sel=-1; renderSeries(); render(); }; g.appendChild(sv); }
  const base=series.cells[0]; const fixed=series.pins.map((p,i)=>pinLabel(base[i],p)).join(' / ');
  $('status').textContent=(series.cells.length<total?('series: '+series.cells.length+'/'+total+'（条件に合う字が少ない）'):'series '+n+'×'+n)+'  fix '+fixed;
  // 層の一覧：fix で層ごとに何を固定するか選ぶ（cell 1 の字が基準）。層を選ぶと位置と大きさを調整できる
  const box=$('layers'); box.innerHTML=''; const note=document.createElement('div'); note.className='hint'; note.style.margin='0 0 8px'; note.textContent='cell '+(series.cur+1)+' — fix で固定する部品を選ぶと全コマを引き直す。層を選んでドラッグ／ホイールで位置と大きさを調整'; box.appendChild(note);
  layers.forEach((L,i)=>{ const B=base[i], p=series.pins[i]||{m:'skel'}; const row=document.createElement('div'); row.className='layer'+(i===sel?' sel':''); row.style.cursor='pointer'; row.innerHTML='<div class="lh"><b>layer '+(i+1)+'</b> <span style="font-size:18px;margin-left:8px">'+L.ch+'</span><span class="hint" style="margin-left:auto">'+(i===sel?'selected':'')+'</span></div>'; row.onclick=()=>{ sel=(sel===i)?-1:i; renderSeries(); render(); };
    const fx=document.createElement('div'); fx.className='slots'; fx.append('fix: '); const hasNext=i+1<base.length;
    const mk=(text,pin,title,on)=>{ const b=document.createElement('button'); b.textContent=text; b.title=title; if(on)b.className='on'; b.onclick=e=>{ e.stopPropagation(); series.pins[i]=pin; reshuffle(); }; fx.appendChild(b); return b; };
    mk('骨格',{m:'skel'},'骨格だけ同じ。字は引き直す',p.m==='skel').classList.add('rnd');
    leafNamesOf(B.ch,B.depth).forEach((nm,k)=>{ const b=mk(nm,{m:'part',k},(hasNext&&k===B.slot)?'この部品を含む字に限る（流し込み先なので見えない）':'同じ位置にこの部品を持つ字に限る',p.m==='part'&&p.k===k); if(hasNext&&k===B.slot)b.style.opacity='.55'; });
    mk('字',{m:'keep'},'この層は字ごと固定',p.m==='keep').classList.add('rnd');
    row.appendChild(fx); box.appendChild(row); }); }
function updateThumb(){ if(MODE!=='series'||!series)return; const g=$('sgrid'); const old=g.children[series.cur]; if(!old)return; const sv=$('stage').cloneNode(true); sv.querySelectorAll('.ui').forEach(x=>x.remove()); sv.removeAttribute('id'); sv.dataset.k=series.cur; sv.classList.add('cur'); sv.onclick=old.onclick; g.replaceChild(sv,old); }
$('gnew').onclick=()=>{ if(!series)return; reshuffle(); };
$('gcell').onclick=()=>{ if(!series||series.cur===0){ $('status').textContent='cell 1 は元の作品（引き直せません）'; return; } const seen=new Set(series.cells.map(c=>c.map(l=>l.ch).join(''))); for(let t=0;t<40;t++){ const v=variantOf(series.cells[0],series.pins); if(v&&!seen.has(v.map(l=>l.ch).join(''))){ series.cells[series.cur]=v; break; } } layers=series.cells[series.cur]; sel=-1; renderSeries(); render(); };
$('grid').onchange=()=>{ if(MODE==='series')enterSeries(); };
$('bind').onchange=()=>{ if(MODE!=='series'||!series)return; series.pins=presetPins(series.cells[0],$('bind').value); reshuffle(); };
async function seriesSVG(){ if(!series)enterSeries(); const n=series.n, total=n*n, cells=series.cells;
  const saved=layers, keep=sel; sel=-1; const parts=[]; renderingThumb=true; for(const c of cells){ layers=c; render(); const sv=$('stage').cloneNode(true); sv.querySelectorAll('.ui').forEach(x=>x.remove()); sv.removeAttribute('id'); parts.push(sv); } renderingThumb=false; layers=saved; sel=keep; render();
  const W=+$('size').value, cw=W/n; const doc=document.createElementNS(NS,'svg'); doc.setAttribute('xmlns',NS); doc.setAttribute('width',W); doc.setAttribute('height',W); doc.setAttribute('viewBox','0 0 '+W+' '+W);
  const bg=document.createElementNS(NS,'rect'); bg.setAttribute('width',W); bg.setAttribute('height',W); bg.setAttribute('fill',$('paper').value); doc.appendChild(bg);
  const css=await loadFontCss(); if(css){ const st=document.createElementNS(NS,'style'); st.textContent=css; doc.appendChild(st); }
  parts.forEach((sv,k)=>{ sv.setAttribute('x',(k%n)*cw); sv.setAttribute('y',Math.floor(k/n)*cw); sv.setAttribute('width',cw); sv.setAttribute('height',cw); doc.appendChild(sv); });
  ExportCredits.decorate(doc,{project:'naiji',paper:$('paper').value}); await ExportCredits.embedFontLicense(doc);
  return new XMLSerializer().serializeToString(doc); }
const gname=(n,ext)=>'naiji_series_'+n+'x'+n+'_'+series.cells[0].map(l=>l.ch).join('')+'_'+series.cells.slice(1,4).map(c=>c[c.length-1].ch).join('')+'.'+ext; // 元の作品＋2〜4コマ目の末尾の字で区別
$('gsvgbtn').onclick=async()=>{ const svg=await seriesSVG(); download(new Blob([svg],{type:'image/svg+xml'}),gname(series.n,'svg')); };
$('gpngbtn').onclick=async()=>{ const n=series?series.n:+$('grid').value; const W=+$('size').value; const svg=await seriesSVG(); const url=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml'})); const img=new Image(); img.onload=()=>{ const c=document.createElement('canvas'); c.width=W;c.height=W; const g=c.getContext('2d'); g.fillStyle=$('paper').value; g.fillRect(0,0,W,W); g.drawImage(img,0,0,W,W); c.toBlob(b=>download(b,gname(series.n,'png')),'image/png'); URL.revokeObjectURL(url); }; img.src=url; };

// ---------- 書き出し ----------
let fontCss=null; async function loadFontCss(){ if(fontCss!==null)return fontCss; const b64=async u=>{const r=await fetch(u); const buf=await r.arrayBuffer(); let s=''; const a=new Uint8Array(buf); for(let i=0;i<a.length;i+=0x8000)s+=String.fromCharCode.apply(null,a.subarray(i,i+0x8000)); return btoa(s);};
  try{ const [r,b]=await Promise.all([b64('mono.woff2'),b64('mono-bold.woff2')]); fontCss="@font-face{font-family:'Mono';font-weight:400;src:url(data:font/woff2;base64,"+r+") format('woff2')}@font-face{font-family:'Mono';font-weight:700;src:url(data:font/woff2;base64,"+b+") format('woff2')}"; }catch(e){ fontCss=''; } return fontCss; }
async function svgText(){ const keep=sel; sel=-1; render(); const svg=$('stage').cloneNode(true); sel=keep; render(); svg.querySelectorAll('.ui').forEach(n=>n.remove()); svg.setAttribute('xmlns',NS); const W=+$('size').value; svg.setAttribute('width',W); svg.setAttribute('height',W); const css=await loadFontCss(); if(css){ const st=document.createElementNS(NS,'style'); st.textContent=css; svg.insertBefore(st,svg.firstChild); } ExportCredits.decorate(svg,{project:'naiji',paper:$('paper').value}); await ExportCredits.embedFontLicense(svg); return new XMLSerializer().serializeToString(svg); }
function fname(ext){ const ids=$('caption').textContent||'nest'; return 'nest_'+layers.filter(l=>l.ch).map(l=>l.ch).join('')+'.'+ext; }
let downloads=null; (async()=>{try{if(window.claude&&claude.use){downloads=await claude.use('downloads');}}catch(e){downloads=null;}})();
async function download(blob,name){ if(downloads){ try{ await downloads.save({filename:name,data:blob}); $('status').textContent='saved '+name; return; }catch(e){} } // Artifact の外（GitHub Pages など）では通常のダウンロード
  const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download=name; document.body.appendChild(a); a.click(); setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},1000); }
$('svgbtn').onclick=async()=>download(new Blob([await svgText()],{type:'image/svg+xml'}),fname('svg'));
$('pngbtn').onclick=async()=>{ const W=+$('size').value; const url=URL.createObjectURL(new Blob([await svgText()],{type:'image/svg+xml'})); const img=new Image(); img.onload=()=>{ const c=document.createElement('canvas'); c.width=W;c.height=W; const g=c.getContext('2d'); g.fillStyle=$('paper').value; g.fillRect(0,0,W,W); g.drawImage(img,0,0,W,W); c.toBlob(b=>download(b,fname('png')),'image/png'); URL.revokeObjectURL(url); }; img.src=url; };

let settingsOpen=true; $('settoggle').onclick=()=>{ settingsOpen=!settingsOpen; $('settings').style.display=settingsOpen?'':'none'; $('settoggle').classList.toggle('on',!settingsOpen); };
let MODE='auto'; function setMode(m){ const was=MODE; MODE=m; document.querySelectorAll('#mode button').forEach(b=>b.classList.toggle('on',b.dataset.m===m)); $('autoctl').style.display=m==='auto'?'':'none'; $('manctl').style.display=m==='manual'?'':'none'; $('serctl').style.display=m==='series'?'':'none'; $('sgrid').style.display=m==='series'?'':'none';
  if(m==='series'){ if(!layers.length||!layers[0].ch){ $('status').textContent='先に Auto か Manual で作品を作ってください'; } else enterSeries(); } else if(was==='series'){ leaveSeries(); renderLayers(); render(); } }
const panel=()=>MODE==='series'&&series?renderSeries():renderLayers();
document.querySelectorAll('#mode button').forEach(b=>b.onclick=()=>setMode(b.dataset.m));
$('add').onclick=()=>{addLayer();};
$('auto').onclick=()=>{ layers=[]; autoN(+$('an').value); };
$('autoadd').onclick=()=>{ autoN(+$('an').value); };
$('clear').onclick=()=>{ layers=[]; renderLayers(); render(); $('caption').textContent=''; };
['style','ink','paper','sw','taper','balance','inner','borders','ruler','capt','plist','plpos','plsize','plgap','lsize'].forEach(k=>{ $(k).oninput=()=>{$('taperv').textContent=(+$('taper').value).toFixed(2);$('balancev').textContent=(+$('balance').value).toFixed(2);$('innerv').textContent=(+$('inner').value).toFixed(2);$('plsizev').textContent=(+$('plsize').value).toFixed(1);$('plgapv').textContent=(+$('plgap').value).toFixed(2);render();}; $(k).onchange=render; });
$('slotpreset').onchange=()=>{ const [t,m]=$('slotpreset').value.split(','); $('tol').value=t; $('minsz').value=m; syncCFG(); SK={}; renderLayers(); render(); };
$('contain').onchange=()=>{ renderLayers(); };
$('scope').onchange=()=>{ syncCFG(); SK={}; renderLayers(); };
$('enclose').onchange=()=>{ syncCFG(); SK={}; renderLayers(); render(); };

attachPointer($('stage'),()=>panel());
document.addEventListener('mousedown',e=>{ if(e.target.closest&&e.target.closest('button'))e.preventDefault(); },true);
// ---------- 状態（Export ページとの受け渡し。URL の # に JSON） ----------
function stateObj(){ const src=(MODE==='series'&&series)?series.cells[0]:layers; return {layers:copyLayers(src),v:V(),cfg:{tol:+$('tol').value,minsz:+$('minsz').value,enclose:$('enclose').checked,scope:$('scope').value,contain:$('contain').checked,slotpreset:$('slotpreset').value},size:$('size').value}; }
function applyState(st){ try{ const v=st.v||{}; ['style','ink','paper','sw','taper','balance','inner','plpos','plsize','plgap','lsize'].forEach(k=>{ if(v[k]!==undefined)$(k).value=v[k]; }); if(v.plist!==undefined)$('plist').checked=v.plist; if(v.borders!==undefined)$('borders').checked=v.borders; if(v.ruler!==undefined)$('ruler').checked=v.ruler; if(v.caption!==undefined)$('capt').checked=v.caption;
    const c=st.cfg||{}; if(c.slotpreset)$('slotpreset').value=c.slotpreset; if(c.tol!==undefined)$('tol').value=c.tol; if(c.minsz!==undefined)$('minsz').value=c.minsz; if(c.enclose!==undefined)$('enclose').checked=c.enclose; if(c.scope)$('scope').value=c.scope; if(c.contain!==undefined)$('contain').checked=c.contain; if(st.size)$('size').value=st.size;
    syncCFG(); SK={}; $('taper').oninput(); if(st.layers&&st.layers.length){ layers=copyLayers(st.layers); setMode('manual'); renderLayers(); render(); return true; } }catch(e){} return false; }
$('exportbtn').onclick=()=>{ if(!layers.length||!layers[0].ch){ $('status').textContent='先に作品を作ってください'; return; } location.href='naiji-export.html#'+encodeURIComponent(JSON.stringify(stateObj())); };
Promise.all([fetch('kvg_all.json').then(r=>r.json()),fetch('ids.json').then(r=>r.json())]).then(([d,ids])=>{ D=d; IDS=ids; syncCFG(); $('status').textContent='ready'; if(innerWidth<=820)$('settoggle').click();
  let st=null; try{ if(location.hash.length>1)st=JSON.parse(decodeURIComponent(location.hash.slice(1))); }catch(e){} history.replaceState(null,'',location.pathname);
  if(!(st&&applyState(st))){ layers=[]; autoN(+$('an').value); } });
