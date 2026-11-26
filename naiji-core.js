// naiji-core.js — IDS の骨格・KanjiVG の部品・層の入れ子・描画。index と export の両方で使う
const $=id=>document.getElementById(id);
const OPS={'⿰':2,'⿱':2,'⿲':3,'⿳':3,'⿴':2,'⿵':2,'⿶':2,'⿷':2,'⿸':2,'⿹':2,'⿺':2,'⿻':2};
const STROKES=new Set(['一','丨','丶','丿','乙','亅','乚','㇏','㇒','㇇','㇉','乛','㇀','𠃌','乀','丆','㐅','⺀','丷','幺','𠂉','𠂇','𠂊','𠂒','亼','丂','乂','八']);
let D=null, IDS=null, cache={}, SCOPE='all';
const CFG={tol:1.5,minsz:30,enclose:false}; // プールの条件（UI から流し込む）
const NS='http://www.w3.org/2000/svg';

// ---------- IDS ----------
function parse(s){ const cs=[...s]; let i=0; function node(){ const c=cs[i++]; if(OPS[c]){ const n=OPS[c]; const kids=[]; for(let k=0;k<n;k++)kids.push(node()); return {op:c,kids}; } return c; } return node(); }
// 葉を IDS で広げる（depth 段まで）。KanjiVG に字形のある葉だけ広げる（場所が取れるように）
function expand(ch,depth){ const s=IDS[ch]; if(!s||depth<=0)return ch; const t=parse(s); const r=(function rec(n){ if(typeof n==='string'){ if(n!==ch&&IDS[n]&&D.tree[n]&&!STROKES.has(n))return expand(n,depth-1); return n; } return {op:n.op,kids:n.kids.map(rec)}; })(t); if(typeof r!=='string')r.ch=ch; return r; }
// 深さ d より下の部分木は「複合の葉」{sub} にする（骨格を d 段で切る）
function truncate(t,d){ if(typeof t==='string')return t; if(d<=0)return {sub:t,ch:t.ch||null}; return {op:t.op,ch:t.ch,kids:t.kids.map(k=>truncate(k,d-1))}; }
const isLeaf=n=>typeof n==='string'||n.sub!==undefined;
function skel(t){ return isLeaf(t)?'·':t.op+t.kids.map(skel).join(''); }
function leaves(t,out){ out=out||[]; if(isLeaf(t))out.push(t); else t.kids.forEach(k=>leaves(k,out)); return out; }
const leafName=l=>typeof l==='string'?l:(l.ch||toStr(l.sub));
function toStr(t){ return typeof t==='string'?t:t.sub!==undefined?(t.ch||toStr(t.sub)):t.op+t.kids.map(toStr).join(''); }
let REV=null; function charOfIDS(str){ if(!REV){REV={}; Object.keys(IDS).forEach(c=>{REV[IDS[c]]=REV[IDS[c]]||c;});} return REV[str]||null; }
// 葉 i を別の木で置き換える
function replaceLeaf(t,i,sub){ let c=0; return (function rec(n){ if(isLeaf(n)){ return (c++===i)?sub:n; } return {op:n.op,kids:n.kids.map(rec)}; })(t); }

// ---------- KanjiVG ----------
function tree(ch){ if(cache[ch])return cache[ch]; const sc=n=>({e:n.e,orig:n.orig,bb:n.bb?n.bb.map(v=>v/10):null,own:n.own.map(s=>s.map(p=>[p[0]/10,p[1]/10])),kids:n.kids.map(sc)}); return cache[ch]=sc(D.tree[ch]); }
function strokes(n){ let o=n.own.slice(); n.kids.forEach(k=>o=o.concat(strokes(k))); return o; }
// IDS の葉（字）に当たる KanjiVG の部品を探す（名前 or 元の字が一致。浅い順。すでに使った部品は除く）
function findGroup(ch,leaf,used){ const t=tree(ch); let best=null; (function rec(n,d){ n.kids.forEach(k=>{ if(!used.has(k)&&(k.e===leaf||k.orig===leaf)&&k.bb){ if(!best||d<best.d)best={n:k,d}; } rec(k,d+1); }); })(t,0); return best?best.n:null; }
// 字の IDS の葉それぞれに KanjiVG の部品を割り当てる（同じ葉が複数ある時は順に別の部品）
function squareOK(g,ch){ if(!g||!g.bb)return false; const w=g.bb[2]-g.bb[0], h=g.bb[3]-g.bb[1]; if(w<=0||h<=0)return false; const tol=CFG.tol, mn=CFG.minsz; if(!(Math.max(w/h,h/w)<=tol && Math.min(w,h)>=mn))return false;
  // 枠の中に他の部品の画が入っていないこと（囲む側・はみ出す側の部品は流し込み先にしない）
  if(ch){ const mine=new Set(strokes(g)); const b=g.bb, pad=1.5; let inside=0,total=0; strokes(tree(ch)).forEach(st=>{ if(mine.has(st))return; st.forEach(q=>{ total++; if(q[0]>b[0]+pad&&q[0]<b[2]-pad&&q[1]>b[1]+pad&&q[1]<b[3]-pad)inside++; }); }); if(total&&inside/total>0.03)return false; }
  return true; }
function slotsOf(ch,t){ const L=leaves(t); const used=new Set(); return L.map(l=>{ const name=typeof l==='string'?l:(l.ch||charOfIDS(toStr(l.sub))); let g=name?findGroup(ch,name,used):null; if(g)used.add(g); const ok=squareOK(g,ch); return {leaf:l,name:leafName(l),g:ok?g:null,shape:g?(ok?'':'潰れる'):'部品なし'}; }); }
function hasSlot(ch,depth){ return slotsOf(ch,truncate(expand(ch,6),depth)).some(s=>s.g); }
function bbOf(polys){ let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9; polys.forEach(s=>s.forEach(q=>{x0=Math.min(x0,q[0]);y0=Math.min(y0,q[1]);x1=Math.max(x1,q[0]);y1=Math.max(y1,q[1]);})); return [x0,y0,x1,y1]; }

// ---------- 候補 ----------
const inScope=ch=>{ const g=(D.grade||{})[ch]||0; return SCOPE==='all'?!!D.info[ch]: SCOPE==='jinmei'?(g>0&&g<=10):(g>0&&g<=8); };
let SK={}; // skeleton → chars（depth ごと）
const ENCLOSE=new Set(['⿴','⿵','⿶','⿷','⿸','⿹','⿺']);
function buildSkeletons(depth){ const m={}; const encl=CFG.enclose; D.order.forEach(ch=>{ if(!inScope(ch)||!IDS[ch])return; const t=truncate(expand(ch,6),depth); if(typeof t==='string')return; if(encl&&!ENCLOSE.has(t.op))return; /* 囲み系のみ：最上位の演算子が囲む・角に収まるもの */ if(!slotsOf(ch,t).some(s=>s.g))return; /* 正方形に近い葉を持つ字だけ */ const k=skel(t); (m[k]=m[k]||[]).push(ch); }); SK[depth]=m; return m; }
function contains(ch,leaf){ if(ch===leaf)return false; const idx=D.index[ch]||[]; if(idx.includes(leaf))return true; const s=IDS[ch]; if(s&&[...s].includes(leaf))return true; const t=tree(ch); let hit=false; (function rec(n){ n.kids.forEach(k=>{ if(k.e===leaf||k.orig===leaf)hit=true; rec(k); }); })(t); return hit; }

// ---------- 層 ----------
// layer: {depth, skel, ch, slot(index of leaf)}
let layers=[]; let sel=-1; // 選択中の層（キャンバス操作の対象）
function skelOptions(depth,mustContain,exclude){ const m=SK[depth]||buildSkeletons(depth); const ex=exclude||new Set(); const rows=Object.keys(m).map(k=>({k,chars:m[k].filter(c=>!ex.has(c)&&(!mustContain||contains(c,mustContain)))})).filter(r=>r.chars.length); rows.sort((a,b)=>b.chars.length-a.chars.length); return rows; }
function layerTree(L){ return truncate(expand(L.ch,6),L.depth); }
function compositeIDS(i){ i=i||0; const L=layers[i]; if(!L||!L.ch)return null; const t=layerTree(L); if(i+1<layers.length&&layers[i+1].ch&&L.slot!=null){ const sub=compositeIDS(i+1); if(sub)return replaceLeaf(t,L.slot,sub); } return t; }

// ---------- IDC の図記号（10×10） ----------
const IDC={
 '⿰':{d:'M0,0h10v10h-10z M5,0v10'}, '⿱':{d:'M0,0h10v10h-10z M0,5h10'}, '⿲':{d:'M0,0h10v10h-10z M3.3,0v10 M6.7,0v10'}, '⿳':{d:'M0,0h10v10h-10z M0,3.3h10 M0,6.7h10'},
 '⿴':{d:'M0,0h10v10h-10z M3,3h4v4h-4z'}, '⿵':{d:'M0,10v-10h10v10 M3,5h4v5'}, '⿶':{d:'M0,0v10h10v-10 M3,5h4v-5'}, '⿷':{d:'M10,0h-10v10h10 M5,3h5 M5,3v4h5'},
 '⿸':{d:'M0,10v-10h10 M4,4h6v6h-6z'}, '⿹':{d:'M0,0h10v10 M0,4h6v6'}, '⿺':{d:'M0,0v10h10 M4,0h6v6h-6'}, '⿻':{d:'M0,0h7v7h-7z M3,3h7v7h-7z'} };
// 合成物の IDS をキャンバス内の中央下に描く（演算子は図記号、葉は文字）
// 設計図（合成物の IDS）を、どの文字がどの層のものか分かる形で並べる → [{c, layer}]
function captionTokens(i){ i=i||0; const L=layers[i]; if(!L||!L.ch)return []; const t=layerTree(L); const out=[]; let leafNo=0; const nested=(i+1<layers.length&&layers[i+1].ch&&L.slot!=null)?captionTokens(i+1):null;
  (function rec(n){ if(isLeaf(n)){ const k=leafNo++; if(nested&&k===L.slot){ nested.forEach(tk=>out.push(tk)); } else { [...toStr(n)].forEach(c=>out.push({c,layer:i})); } return; } out.push({c:n.op,layer:i}); n.kids.forEach(rec); })(t); return out; }
function drawCaption(svg,t,v,X0,X1,Y1){ const toks=captionTokens(0); const u=6, gap=1.4; let w=0; toks.forEach(tk=>{w+=(IDC[tk.c]?u:u*1.05)+gap;}); w-=gap; let x=(X0+X1)/2-w/2; const y=Y1-11.5;
  { const str=toStr(t); const ex=charOfIDS(str); const cp=c=>'U+'+c.codePointAt(0).toString(16).toUpperCase().padStart(4,'0'); const tx=txt(svg,(X0+X1)/2,Y1-7.2,ex?('in Unicode  '+ex+'  '+cp(ex)):'not in Unicode',2.6,mix(v.ink,v.paper,0.4),'middle'); tx.setAttribute('font-weight','700'); tx.setAttribute('stroke',v.paper); tx.setAttribute('stroke-width',0.7); tx.setAttribute('paint-order','stroke fill'); }
  const groups={}; toks.forEach(tk=>{ if(!groups[tk.layer]){ const g=document.createElementNS(NS,'g'); g.setAttribute('data-layer',tk.layer); g.setAttribute('class','cap'); g.setAttribute('fill','none'); g.setAttribute('stroke-width',0.45); g.setAttribute('stroke-linecap','butt'); g.setAttribute('stroke-linejoin','miter'); g.style.cursor='pointer'; svg.appendChild(g); groups[tk.layer]=g; }
    const g=groups[tk.layer]; const on=(tk.layer===sel&&!v.exporting); const col=on?'#2a7fff':mix(v.ink,v.paper,0.4); const c=tk.c; const tw=IDC[c]?u:u*1.05;
    const hit=document.createElementNS(NS,'rect'); hit.setAttribute('class','ui'); hit.setAttribute('x',x-gap/2);hit.setAttribute('y',y-u-1.5);hit.setAttribute('width',tw+gap);hit.setAttribute('height',u+3);hit.setAttribute('fill','#000');hit.setAttribute('fill-opacity','0');hit.setAttribute('stroke','none');hit.setAttribute('pointer-events','all'); g.appendChild(hit);
    if(IDC[c]){ const p=document.createElementNS(NS,'path'); p.setAttribute('d',IDC[c].d); p.setAttribute('transform','translate('+x+','+(y-u)+') scale('+(u/10)+')'); p.setAttribute('stroke-dasharray','1.4 0.9'); p.setAttribute('stroke',col); g.appendChild(p); }
    else { const tx=document.createElementNS(NS,'text'); tx.setAttribute('x',x); tx.setAttribute('y',y-0.3); tx.setAttribute('font-size',u*1.05); tx.setAttribute('font-family','"Hiragino Mincho ProN","Yu Mincho","Noto Serif JP",serif'); tx.setAttribute('fill',col); tx.setAttribute('stroke','none'); tx.textContent=c; g.appendChild(tx); }
    if(on){ const ul=document.createElementNS(NS,'path'); ul.setAttribute('class','ui'); ul.setAttribute('d','M'+(x-gap/2)+','+(y+1.6)+'h'+(tw+gap)); ul.setAttribute('stroke','#2a7fff'); ul.setAttribute('stroke-width',0.5); g.appendChild(ul); }
    x+=tw+gap; }); }
// 使われている部品の一覧（左上、Ruler の内側に縦に）
function drawPartsList(svg,v,X0,Y0,X1,Y1){ const col=mix(v.ink,v.paper,0.55); const fs=v.plsize, lh=fs*v.plgap; const cp=c=>'U+'+c.codePointAt(0).toString(16).toUpperCase().padStart(4,'0');
  const lines=[]; // {text, bold, layer}
  layers.forEach((L,i)=>{ if(!L.ch)return; const t=layerTree(L); const ls=leaves(t); const slot=(L.slot!=null&&ls[L.slot])?leafName(ls[L.slot]):null; const parts=ls.map(leafName).filter(n=>n!==slot||!(i+1<layers.length&&layers[i+1]&&layers[i+1].ch));
    lines.push({text:String(i+1).padStart(2,'0')+'  '+L.ch+'  '+cp(L.ch),bold:true,layer:i}); parts.forEach(n=>{ const one=[...n].length===1; lines.push({text:'·  '+n+(one?'  '+cp(n):''),layer:i}); }); lines.push({text:'',layer:i}); });
  while(lines.length&&!lines[lines.length-1].text)lines.pop();
  const right=v.plpos==='tr'||v.plpos==='br', bottom=v.plpos==='bl'||v.plpos==='br'; const x=right?X1-17:X0+17; const anchor=right?'end':'start';
  const n=lines.length; let y=bottom?(Y1-12-(n-1)*lh):(Y0+14);
  let g=null, cur=null; lines.forEach(ln=>{ if(ln.layer!==cur){ g=document.createElementNS(NS,'g'); g.setAttribute('data-layer',ln.layer); if(ln.layer>=0)g.style.cursor='pointer'; svg.appendChild(g); cur=ln.layer; }
    if(ln.text){ const on=(ln.layer===sel&&ln.layer>=0&&!v.exporting); const t=txt(g,x,y,ln.text,ln.bold?fs*1.08:fs,on?'#2a7fff':col,anchor); if(ln.bold)t.setAttribute('font-weight','700'); } y+=ln.text?lh:lh*0.4; }); }
// 空いている側へ非対称に広げる（内側の字の画数比^0.3 × balance）
function balancedBox(ch,g,innerCh,balance){ const b=g.bb.slice(); if(!balance||balance<=0)return b; const nIn=strokes(tree(innerCh)).length, nLeaf=strokes(g).length; const want=Math.pow(Math.max(1,nIn/Math.max(1,nLeaf)),0.3);
  const target=1+(want-1)*balance; if(target<=1.001)return b;
  const mine=new Set(strokes(g)); const others=[]; strokes(tree(ch)).forEach(st=>{ if(mine.has(st))return; st.forEach(q=>others.push(q)); });
  const M=2.5, LIM=[-3,-3,112,112]; const w=b[2]-b[0], h=b[3]-b[1];
  const free=(side)=>{ let d=Infinity; others.forEach(q=>{ if(side==='L'&&q[1]>b[1]-M&&q[1]<b[3]+M&&q[0]<b[0])d=Math.min(d,b[0]-q[0]-M); if(side==='R'&&q[1]>b[1]-M&&q[1]<b[3]+M&&q[0]>b[2])d=Math.min(d,q[0]-b[2]-M); if(side==='T'&&q[0]>b[0]-M&&q[0]<b[2]+M&&q[1]<b[1])d=Math.min(d,b[1]-q[1]-M); if(side==='B'&&q[0]>b[0]-M&&q[0]<b[2]+M&&q[1]>b[3])d=Math.min(d,q[1]-b[3]-M); });
    const edge=side==='L'?b[0]-LIM[0]:side==='R'?LIM[2]-b[2]:side==='T'?b[1]-LIM[1]:LIM[3]-b[3]; return Math.max(0,Math.min(d,edge)); };
  const split=(total,f1,f2)=>{ let a=Math.min(total/2,f1), c=Math.min(total/2,f2); const rest=total-a-c; if(rest>0){ a=Math.min(f1,a+rest); c=Math.min(f2,c+(total-a-c)); } return [a,c]; };
  const [eL,eR]=split((target-1)*w,free('L'),free('R')); const [eT,eB]=split((target-1)*h,free('T'),free('B'));
  return [b[0]-eL, b[1]-eT, b[2]+eR, b[3]+eB]; }
// ---------- 描画 ----------
// V()（描画の設定）は各ページ側で定義する
function mix(ink,pap,t){ const h=x=>[parseInt(x.slice(1,3),16),parseInt(x.slice(3,5),16),parseInt(x.slice(5,7),16)]; const a=h(ink),b=h(pap); return 'rgb('+a.map((v,i)=>Math.round(v+(b[i]-v)*t)).join(',')+')'; }
const MONO="'Mono',ui-monospace,Menlo,monospace";
function txt(parent,x,y,str,size,fill,anchor){ const t=document.createElementNS(NS,'text'); t.setAttribute('x',x);t.setAttribute('y',y);t.setAttribute('font-size',size);t.setAttribute('font-family',MONO);t.setAttribute('fill',fill);t.setAttribute('stroke','none'); if(anchor)t.setAttribute('text-anchor',anchor); t.textContent=str; parent.appendChild(t); return t; }
// 層の縮尺 k（<1）に対する線の太さ：sw × k^taper。taper 0 = 全層同じ太さ、1 = 縮尺どおり細くなる
const widthAt=(v,k)=>v.sw*Math.pow(k,v.taper);
// 線の見た目（rigo と同じ）：round / flat / hairline / brush（筆の抑揚）/ nib（横細・縦太）
function outlineD(pts,wfn){ const n=pts.length;const L=[],R=[];
  for(let i=0;i<n;i++){const a=pts[Math.max(0,i-1)],b=pts[Math.min(n-1,i+1)];let dx=b[0]-a[0],dy=b[1]-a[1];const len=Math.hypot(dx,dy)||1;dx/=len;dy/=len;
    const w=wfn(i/(n-1),Math.atan2(dy,dx))/2;L.push([pts[i][0]-dy*w,pts[i][1]+dx*w]);R.push([pts[i][0]+dy*w,pts[i][1]-dx*w]);}
  const f=q=>q[0].toFixed(2)+','+q[1].toFixed(2); return 'M'+L.map(f).join('L')+'L'+R.reverse().map(f).join('L')+'Z'; }
function drawRuler(svg,v,X0,Y0,X1,Y1){ svg.setAttribute('data-ruler-inset','4'); if(!v.ruler)return; const rc=mix(v.ink,v.paper,0.55); const L0=X0+4,R0=X1-4,T0=Y0+4,B0=Y1-4; const len=x=>x%10===0?(x%50===0?7.2:3.2):0.8; let d='';
    for(let x=Math.ceil((X0+6)/2)*2;x<=X1-7;x+=2){ const L=len(x); d+='M'+x+','+T0+'v'+L+' M'+x+','+B0+'v'+(-L)+' '; }
    for(let y=Math.ceil((Y0+6)/2)*2;y<=Y1-7;y+=2){ const L=len(y); d+='M'+L0+','+y+'h'+L+' M'+R0+','+y+'h'+(-L)+' '; }
    const p=document.createElementNS(NS,'path'); p.setAttribute('d',d); p.setAttribute('data-ruler-frame',''); p.setAttribute('stroke',rc); p.setAttribute('stroke-width',0.25); p.setAttribute('stroke-linecap','butt'); svg.appendChild(p);
    for(let x=0;x<=100;x+=50){ txt(svg,L0+8,x+0.8,String(x),2.2,rc,'start'); txt(svg,x+1.2,T0+5.5,String(x),2.2,rc,'start'); } }
function render(){ const svg=$('stage'); const v=V(); svg.innerHTML=''; const X0=-18,Y0=-18,X1=127,Y1=127; svg.setAttribute('viewBox',X0+' '+Y0+' '+(X1-X0)+' '+(Y1-Y0)); const bg=document.createElementNS(NS,'rect'); bg.setAttribute('x',X0);bg.setAttribute('y',Y0);bg.setAttribute('width',X1-X0);bg.setAttribute('height',Y1-Y0);bg.setAttribute('fill',v.paper);bg.setAttribute('stroke','none'); svg.appendChild(bg);
  svg.setAttribute('stroke',v.ink); svg.setAttribute('stroke-width',v.sw); svg.setAttribute('fill','none'); svg.setAttribute('stroke-linecap','round'); svg.setAttribute('stroke-linejoin','round');
  drawRuler(svg,v,X0,Y0,X1,Y1);
  if(!layers.length||!layers[0].ch)return;
  MS=[]; const g=drawLayer(0,v,T_ID); if(g)svg.appendChild(g);
  // キャプション（合成物の IDS）
  const ct=compositeIDS(0); { const str=ct?toStr(ct):''; const ex=str?charOfIDS(str):null; const cap=$('caption'); if(cap)cap.textContent=str?(str+(ex?'   = '+ex+'  (in Unicode)':'   not in Unicode')):''; } if(ct&&v.caption)drawCaption(svg,ct,v,X0,X1,Y1); if(v.plist)drawPartsList(svg,v,X0,Y0,X1,Y1); if(v.exportCredits)ExportCredits.decorate(svg,{project:'naiji',paper:v.paper}); if(!v.exporting&&window.afterRender)afterRender(v); }
// 変換（拡大縮小＋平行移動のみ）：{a,d,e,f} … x' = a*x+e, y' = d*y+f
const T_ID={a:1,d:1,e:0,f:0}; const tp=(M,q)=>[M.a*q[0]+M.e, M.d*q[1]+M.f]; const tbox=(M,b)=>{const p=tp(M,[b[0],b[1]]),q=tp(M,[b[2],b[3]]);return [Math.min(p[0],q[0]),Math.min(p[1],q[1]),Math.max(p[0],q[0]),Math.max(p[1],q[1])];};
const tmul=(M,N)=>({a:M.a*N.a, d:M.d*N.d, e:M.a*N.e+M.e, f:M.d*N.f+M.f}); // M∘N（先に N）
let MS=[]; // 各層の、根の座標系への変換（ドラッグの換算に使う）
// 入れ子の変換は座標に焼き込む（<g transform> を使わない）。WebKit で非等方の拡大縮小＋太い線の継ぎ目に白い筋が出るのを避け、線の太さも等方にする
function drawLayer(i,v,M){ const L=layers[i]; if(!L||!L.ch)return null; const t=layerTree(L); const slots=slotsOf(L.ch,t); const slot=(L.slot!=null)?slots[L.slot]:null; const next=layers[i+1]; const nested=!!(slot&&slot.g&&next&&next.ch);
  const adj=L.adj||(L.adj={dx:0,dy:0,s:1}); const T=tree(L.ch);
  // この層の変換：親から渡された M に、自分のずらし（枠の中心まわりの拡大＋移動）を重ねる
  let cx=54.5, cy=54.5; if(i>0){ const bb=bbOf(strokes(T)); cx=(bb[0]+bb[2])/2; cy=(bb[1]+bb[3])/2; }
  const A={a:adj.s, d:adj.s, e:adj.dx+cx-adj.s*cx, f:adj.dy+cy-adj.s*cy}; M=tmul(M,A); MS[i]=M; const k=Math.sqrt(Math.abs(M.a*M.d));
  const g=document.createElementNS(NS,'g'); g.setAttribute('data-layer',i); g.setAttribute('stroke-width',widthAt(v,k));
  if(i===sel&&!v.exporting){ const bb=tbox(M,bbOf(strokes(T))); const pad=4; const r=document.createElementNS(NS,'rect'); r.setAttribute('class','ui'); r.setAttribute('x',bb[0]-pad);r.setAttribute('y',bb[1]-pad);r.setAttribute('width',bb[2]-bb[0]+2*pad);r.setAttribute('height',bb[3]-bb[1]+2*pad); r.setAttribute('fill','#2a7fff');r.setAttribute('fill-opacity','0.06');r.setAttribute('stroke','#2a7fff');r.setAttribute('stroke-width',0.5);r.setAttribute('stroke-dasharray','2 1.2'); g.appendChild(r); }
  const skip=nested?new Set(strokes(slot.g)):new Set();
  const st=v.style, W=widthAt(v,k); if(st==='hair')g.setAttribute('stroke-width',Math.min(W,0.6)); g.setAttribute('stroke-linecap',st==='flat'?'butt':'round'); g.setAttribute('stroke-linejoin',st==='flat'?'miter':'round');
  strokes(T).forEach(s=>{ if(skip.has(s))return; const pts=s.map(q=>tp(M,q)); const p=document.createElementNS(NS,'path');
    if(st==='brush'){ p.setAttribute('d',outlineD(pts,(t,a)=>W*(0.55+0.75*Math.sin(Math.PI*Math.min(1,t*1.6))*(1-t*0.55)+0.15))); p.setAttribute('fill',v.ink); p.setAttribute('stroke','none'); }
    else if(st==='nib'){ p.setAttribute('d',outlineD(pts,(t,a)=>W*(0.25+1.1*Math.abs(Math.sin(a-0.15))))); p.setAttribute('fill',v.ink); p.setAttribute('stroke','none'); }
    else p.setAttribute('d','M'+pts.map(r=>r[0].toFixed(2)+','+r[1].toFixed(2)).join('L'));
    g.appendChild(p); });
  if(v.borders){ const even=(i%2===0); slots.forEach((s,q)=>{ const gg=s.g; if(!gg||!gg.bb)return; /* 流し込み先になれる葉だけ箱を描く（囲む側の部品は描かない） */
      const b0=gg.bb, b=tbox(M,b0), pad=2.5, on=(q===L.slot); const col=mix(v.ink,v.paper,on?0.5:0.65); const r=document.createElementNS(NS,'rect'); r.setAttribute('x',b[0]-pad);r.setAttribute('y',b[1]-pad);r.setAttribute('width',b[2]-b[0]+2*pad);r.setAttribute('height',b[3]-b[1]+2*pad); r.setAttribute('stroke',col); r.setAttribute('stroke-width',0.35); r.setAttribute('stroke-dasharray','1 1'); r.setAttribute('stroke-linecap','butt'); r.setAttribute('fill','none'); g.appendChild(r);
      const label='x:'+Math.round(b0[0])+' y:'+Math.round(b0[1])+' w:'+Math.round(b0[2]-b0[0])+' h:'+Math.round(b0[3]-b0[1]); // 座標はその層自身の 109×109 での値
      if(even) txt(g,b[0]-pad,b[1]-pad-0.8,label,2.8,col,'start'); else txt(g,b[2]+pad,b[3]+pad+2.8,label,2.8,col,'end'); }); }
  if(nested){ const last=!(layers[i+2]&&layers[i+2].ch&&next.slot!=null); let b=last?slot.g.bb.slice():balancedBox(L.ch,slot.g,next.ch,v.balance); // 最深層は Balance を効かせず、少し小さめに（奥ほど密に）
    if(last&&v.inner<1){ const cx=(b[0]+b[2])/2, cy=(b[1]+b[3])/2, hw=(b[2]-b[0])/2*v.inner, hh=(b[3]-b[1])/2*v.inner; b=[cx-hw,cy-hh,cx+hw,cy+hh]; }
    const ib=bbOf(strokes(tree(next.ch))); const sx=(b[2]-b[0])/Math.max(ib[2]-ib[0],1e-6), sy=(b[3]-b[1])/Math.max(ib[3]-ib[1],1e-6);
    const F={a:sx, d:sy, e:b[0]-ib[0]*sx, f:b[1]-ib[1]*sy}; next._F=F; // 次の字の墨の枠 → この層の流し込み枠
    const inner=drawLayer(i+1,v,tmul(M,F)); if(inner)g.appendChild(inner); }
  return g; }

// ---------- UI ----------
// キャンバス操作：クリックで層を選択、ドラッグで移動、ホイール／ピンチで拡大縮小（選択中の層だけ）。onChange() は層の一覧の再描画用
function attachPointer(svg,onChange){ let drag=null; const ptrs=new Map(); let pinch=null;
  const layerAt=e=>{ const t=e.target.closest&&e.target.closest('g[data-layer]'); return t?+t.dataset.layer:-1; };
  const ctmOf=i=>{ const g=svg.querySelector('g[data-layer="'+i+'"]'); const parent=g?g.parentNode:svg; return parent.getScreenCTM?parent.getScreenCTM():svg.getScreenCTM(); };
  svg.addEventListener('pointerdown',e=>{ ptrs.set(e.pointerId,{x:e.clientX,y:e.clientY}); svg.setPointerCapture(e.pointerId); e.preventDefault();
    if(ptrs.size===2){ const [a,b]=[...ptrs.values()]; pinch={d0:Math.hypot(a.x-b.x,a.y-b.y),s0:(layers[sel]&&layers[sel].adj||{s:1}).s}; drag=null; return; }
    const hit=layerAt(e); drag={hit,x:e.clientX,y:e.clientY,moved:false}; if(sel>=0&&layers[sel]){ const a=layers[sel].adj||(layers[sel].adj={dx:0,dy:0,s:1}); drag.m=svg.getScreenCTM(); drag.P=sel>0?MS[sel-1]:T_ID; drag.F=sel>0?(layers[sel]._F||T_ID):T_ID; drag.dx=a.dx; drag.dy=a.dy; } });
  svg.addEventListener('pointermove',e=>{ if(!ptrs.has(e.pointerId))return; ptrs.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(pinch&&ptrs.size===2&&sel>=0){ const [a,b]=[...ptrs.values()]; const d=Math.hypot(a.x-b.x,a.y-b.y); const L=layers[sel]; L.adj=L.adj||{dx:0,dy:0,s:1}; L.adj.s=Math.max(0.3,Math.min(3,pinch.s0*d/pinch.d0)); render(); return; }
    if(!drag)return; const dx=e.clientX-drag.x, dy=e.clientY-drag.y; if(!drag.moved&&Math.hypot(dx,dy)<4)return; drag.moved=true; if(sel<0||!drag.m)return; // ドラッグは「選択中の層」だけを動かす
    const L=layers[sel]; const a=L.adj; const inv=drag.m.inverse(); const p0=new DOMPoint(drag.x,drag.y).matrixTransform(inv), p1=new DOMPoint(e.clientX,e.clientY).matrixTransform(inv); // 根の座標系の移動量を、親の層の座標系に直す（親が決めた枠の変換 F を含む）
    const PF=drag.P; const F=drag.F||T_ID; a.dx=drag.dx+(p1.x-p0.x)/(PF.a*F.a); a.dy=drag.dy+(p1.y-p0.y)/(PF.d*F.d); render(); });
  const end=e=>{ ptrs.delete(e.pointerId); if(ptrs.size<2)pinch=null; if(!drag)return; if(!drag.moved){ sel=(drag.hit===sel)?-1:drag.hit; } // 動かさずに離したら選択の切り替え（同じ層をもう一度で解除）
    drag=null; onChange(); render(); }; svg.addEventListener('pointerup',end); svg.addEventListener('pointercancel',end);
  svg.addEventListener('wheel',e=>{ if(sel<0||!layers[sel])return; e.preventDefault(); const L=layers[sel]; L.adj=L.adj||{dx:0,dy:0,s:1}; L.adj.s=Math.max(0.3,Math.min(3,L.adj.s*Math.exp(-e.deltaY*0.0015))); onChange(); render(); },{passive:false});
  svg.style.touchAction='none'; }
