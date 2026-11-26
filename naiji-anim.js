// naiji-anim.js — 無い字が組み立てられていく様子（構造のシャッフル → 部品のシャッフル → 決定 → 次の層）。
// タイムラインは compile 時に乱数ごと確定するので、プレビューと書き出しは同じ絵になる。

// ---------- 乱数（Seed 固定） ----------
function rng(seed){ let a=(seed>>>0)||1; return ()=>{ a+=0x6D2B79F5; let t=a; t=Math.imul(t^(t>>>15),t|1); t^=t+Math.imul(t^(t>>>7),t|61); return ((t^(t>>>14))>>>0)/4294967296; }; }
const pickN=(arr,n,r)=>{ const a=arr.slice(); for(let i=a.length-1;i>0;i--){ const j=Math.floor(r()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; } return a.slice(0,n); };

// ---------- 葉 → KanjiVG の部品（squareOK を通さない生の割り当て） ----------
function leafGroups(ch,t){ const L=leaves(t); const used=new Set(); return L.map(l=>{ const name=typeof l==='string'?l:(l.ch||charOfIDS(toStr(l.sub))); const g=name?findGroup(ch,name,used):null; if(g)used.add(g); return g; }); }

// ---------- IDC の汎用レイアウト：骨格文字列と枠から、葉ごとの枠（葉の順） ----------
function genericBoxes(sk,B){ const t=parse(sk); const out=[]; const G=1.5; // 隙間
  const sub=(b,x0,y0,x1,y1)=>{ const w=b[2]-b[0],h=b[3]-b[1]; return [b[0]+w*x0,b[1]+h*y0,b[0]+w*x1,b[1]+h*y1]; };
  (function rec(n,b){ if(typeof n==='string'){ out.push(b); return; } const k=n.kids; const w=b[2]-b[0],h=b[3]-b[1];
    switch(n.op){
      case '⿰': rec(k[0],[b[0],b[1],b[0]+w/2-G/2,b[3]]); rec(k[1],[b[0]+w/2+G/2,b[1],b[2],b[3]]); break;
      case '⿱': rec(k[0],[b[0],b[1],b[2],b[1]+h/2-G/2]); rec(k[1],[b[0],b[1]+h/2+G/2,b[2],b[3]]); break;
      case '⿲': for(let i=0;i<3;i++)rec(k[i],[b[0]+w*i/3+(i?G/2:0),b[1],b[0]+w*(i+1)/3-(i<2?G/2:0),b[3]]); break;
      case '⿳': for(let i=0;i<3;i++)rec(k[i],[b[0],b[1]+h*i/3+(i?G/2:0),b[2],b[1]+h*(i+1)/3-(i<2?G/2:0)]); break;
      case '⿴': rec(k[0],b); rec(k[1],sub(b,0.28,0.28,0.72,0.72)); break;
      case '⿵': rec(k[0],b); rec(k[1],sub(b,0.27,0.42,0.73,1)); break;
      case '⿶': rec(k[0],b); rec(k[1],sub(b,0.27,0,0.73,0.58)); break;
      case '⿷': rec(k[0],b); rec(k[1],sub(b,0.42,0.27,1,0.73)); break;
      case '⿸': rec(k[0],b); rec(k[1],sub(b,0.36,0.36,1,1)); break;
      case '⿹': rec(k[0],b); rec(k[1],sub(b,0,0.36,0.64,1)); break;
      case '⿺': rec(k[0],b); rec(k[1],sub(b,0.36,0,1,0.64)); break;
      case '⿻': rec(k[0],sub(b,0,0,0.7,0.7)); rec(k[1],sub(b,0.3,0.3,1,1)); break;
      default: k.forEach(x=>rec(x,b)); } })(t,B); return out; }

// ---------- タイムライン ----------
// cfg: {beat, shuffle, lead, tail, seed, firstShuffle}
// 返り値 tl: {dur, steps:[...], segs:[{t0,dur,kind,step,j|hold}], snd:[{t,kind}], lay:[per layer geometry]}
function compileAnim(v,cfg){
  const r=rng(cfg.seed||1); const n=layers.filter(l=>l.ch).length; if(!n)return null;
  // 1) 最終形の幾何（MS と枠）を静的描画から取る
  const keepSel=sel; sel=-1; const svg=$('stage'); render(); sel=keepSel; // MS が埋まる
  const lay=[]; for(let i=0;i<n;i++){ const L=layers[i]; const t=layerTree(L); const T=tree(L.ch); const gs=leafGroups(L.ch,t); const sk=L.skel||skel(t); const M=MS[i]; const ib=bbOf(strokes(T)); const B=tbox(M,ib);
    const leafNames=leaves(t).map(leafName); const isLast=(i===n-1)||L.slot==null; const slotK=isLast?-1:L.slot;
    const used=new Set(); gs.forEach(g=>{ if(g)strokes(g).forEach(s=>used.add(s)); }); const rest=strokes(T).filter(s=>!used.has(s));
    const gen=genericBoxes(sk,B); const real=gs.map((g,k)=>g&&g.bb?tbox(M,g.bb):gen[k]);
    lay.push({i,L,t,T,gs,sk,M,ib,B,leafNames,slotK,rest,gen,real,order:leaves(t).map((_,k)=>k).filter(k=>k!==slotK)}); }
  // 2) 手順
  const steps=[]; const N=Math.max(1,cfg.shuffle|0);
  lay.forEach(ly=>{ const depth=ly.L.depth; const m=SK[depth]||buildSkeletons(depth);
    // 構造のシャッフル：同じ深さの別の骨格
    if(ly.i>0||cfg.firstShuffle){ const pool=Object.keys(m).filter(k=>k!==ly.sk); let cands=pickN(pool,N-1,r); while(cands.length<N-1&&pool.length)cands.push(pool[Math.floor(r()*pool.length)]); steps.push({kind:'struct',i:ly.i,cands,final:ly.sk}); }
    else steps.push({kind:'struct',i:ly.i,cands:[],final:ly.sk});
    // 部品のシャッフル：同じ骨格の別の字の、同じ位置の部品
    ly.order.forEach(k=>{ const chars=(m[ly.sk]||[]).filter(c=>c!==ly.L.ch); const pool=[]; pickN(chars,Math.min(chars.length,N*6),r).forEach(c=>{ const g=leafGroups(c,truncate(expand(c,6),depth))[k]; if(g&&g.bb&&pool.length<N-1)pool.push({ch:c,g}); });
      steps.push({kind:'part',i:ly.i,k,cands:pool,final:{ch:ly.L.ch,g:ly.gs[k]}}); }); });
  // 3) 時間割
  const beat=cfg.beat, fl=beat*0.25, hold=beat; const segs=[]; const snd=[]; let t=cfg.lead||0;
  if(t>0)segs.push({t0:0,dur:t,kind:'lead',si:-1});
  steps.forEach((st,si)=>{ st.cands.forEach((c,j)=>{ segs.push({t0:t,dur:fl,kind:'flick',si,j}); snd.push({t,kind:st.kind==='struct'?'low':'tick'}); t+=fl; });
    segs.push({t0:t,dur:hold,kind:'hold',si}); snd.push({t,kind:'relay'}); t+=hold; });
  const tail=cfg.tail||0; segs.push({t0:t,dur:Math.max(0.01,tail),kind:'end',si:steps.length}); snd.push({t,kind:'end'}); t+=tail;
  return {dur:t,steps,segs,snd,lay,beat}; }

// 時刻 t の状態：{si, j|null, te, kind}
function animAt(tl,t){ const segs=tl.segs; let s=segs[segs.length-1]; for(let i=0;i<segs.length;i++){ if(t<segs[i].t0+segs[i].dur){ s=segs[i]; break; } } const te=s.dur>0?Math.max(0,Math.min(1,(t-s.t0)/s.dur)):1; return {seg:s,te}; }

// ---------- 描画 ----------
const lerpBox=(a,b,u)=>a.map((x,i)=>x+(b[i]-x)*u);
function dashRect(parent,b,col,w,pad){ pad=pad||0; const r=document.createElementNS(NS,'rect'); r.setAttribute('x',b[0]-pad);r.setAttribute('y',b[1]-pad);r.setAttribute('width',Math.max(0,b[2]-b[0]+2*pad));r.setAttribute('height',Math.max(0,b[3]-b[1]+2*pad)); r.setAttribute('stroke',col); r.setAttribute('stroke-width',w); r.setAttribute('stroke-dasharray','1.2 1'); r.setAttribute('stroke-linecap','butt'); r.setAttribute('fill','none'); parent.appendChild(r); return r; }
function strokeEl(g,pts,v,W,st){ const p=document.createElementNS(NS,'path');
  if(st==='brush'){ p.setAttribute('d',outlineD(pts,(t,a)=>W*(0.55+0.75*Math.sin(Math.PI*Math.min(1,t*1.6))*(1-t*0.55)+0.15))); p.setAttribute('fill',v.ink); p.setAttribute('stroke','none'); }
  else if(st==='nib'){ p.setAttribute('d',outlineD(pts,(t,a)=>W*(0.25+1.1*Math.abs(Math.sin(a-0.15))))); p.setAttribute('fill',v.ink); p.setAttribute('stroke','none'); }
  else p.setAttribute('d','M'+pts.map(q=>q[0].toFixed(2)+','+q[1].toFixed(2)).join('L'));
  g.appendChild(p); }
// 部品 g を枠 target（層の座標）に流し込む変換
function fitTo(g,target){ const ib=g.bb; const sx=(target[2]-target[0])/Math.max(ib[2]-ib[0],1e-6), sy=(target[3]-target[1])/Math.max(ib[3]-ib[1],1e-6); return {a:sx,d:sy,e:target[0]-ib[0]*sx,f:target[1]-ib[1]*sy}; }

function drawAnim(svg,v,tl,t){ const {seg,te}=animAt(tl,t); const X0=-18,Y0=-18,X1=127,Y1=127; svg.innerHTML=''; svg.setAttribute('viewBox',X0+' '+Y0+' '+(X1-X0)+' '+(Y1-Y0));
  const bg=document.createElementNS(NS,'rect'); bg.setAttribute('x',X0);bg.setAttribute('y',Y0);bg.setAttribute('width',X1-X0);bg.setAttribute('height',Y1-Y0);bg.setAttribute('fill',v.paper);bg.setAttribute('stroke','none'); svg.appendChild(bg);
  svg.setAttribute('stroke',v.ink); svg.setAttribute('stroke-width',v.sw); svg.setAttribute('fill','none'); svg.setAttribute('stroke-linecap','round'); svg.setAttribute('stroke-linejoin','round');
  drawRuler(svg,v,X0,Y0,X1,Y1);
  const steps=tl.steps, lay=tl.lay; const si=seg.si; const boxCol=mix(v.ink,v.paper,0.45);
  // 各層の状態を組み立てる
  const st=lay.map(ly=>({struct:'none',cand:null,snap:1,leaf:ly.gs.map(()=>'none'),leafCand:ly.gs.map(()=>null)}));
  const done=(k)=>k<si; let phase='';
  steps.forEach((sp,k)=>{ const S=st[sp.i]; if(k<si){ if(sp.kind==='struct'){S.struct='done';} else {S.leaf[sp.k]='done';} return; } if(k>si)return;
    // 現在の手順
    if(sp.kind==='struct'){ if(seg.kind==='flick'){ S.struct='cand'; S.cand=sp.cands[seg.j]; phase=String(sp.i+1).padStart(2,'0')+' STRUCT'; } else { S.struct='done'; S.snap=Math.min(1,te/0.45); phase=String(sp.i+1).padStart(2,'0')+' STRUCT '+sp.final.replace(/·/g,''); } }
    else { if(seg.kind==='flick'){ S.leaf[sp.k]='cand'; S.leafCand[sp.k]=sp.cands[seg.j]; phase=String(sp.i+1).padStart(2,'0')+' PART '+(sp.cands[seg.j]?sp.cands[seg.j].ch:''); } else { S.leaf[sp.k]='done'; phase=String(sp.i+1).padStart(2,'0')+' PART '+lay[sp.i].leafNames[sp.k]; } } });
  if(seg.kind==='end'){ phase='DONE'; } if(seg.kind==='lead')phase='';
  // 描画（層ごと）
  lay.forEach((ly,i)=>{ const S=st[i]; if(S.struct==='none')return; const k=Math.sqrt(Math.abs(ly.M.a*ly.M.d)); const W=widthAt(v,k); const g=document.createElementNS(NS,'g'); g.setAttribute('stroke-width',v.style==='hair'?Math.min(W,0.6):W); g.setAttribute('stroke-linecap',v.style==='flat'?'butt':'round'); g.setAttribute('stroke-linejoin',v.style==='flat'?'miter':'round'); svg.appendChild(g);
    const ease=u=>1-Math.pow(1-u,3);
    if(S.struct==='cand'){ genericBoxes(S.cand,ly.B).forEach(b=>dashRect(g,b,boxCol,0.4)); return; }
    // 決定済み：葉の枠（汎用 → 実測へスナップ）。葉が埋まったら枠は消す。スロットの葉は子の構造が決まるまで残す
    const u=ease(S.snap); ly.gs.forEach((gg,q)=>{ const b=lerpBox(ly.gen[q],ly.real[q],u); const isSlot=(q===ly.slotK); const childStarted=isSlot&&st[i+1]&&st[i+1].struct!=='none'; if(isSlot){ if(!childStarted)dashRect(g,b,boxCol,0.4,1.5); return; }
      const ls=S.leaf[q]; if(ls==='none'){ dashRect(g,b,boxCol,0.4,1.5); return; }
      if(ls==='cand'){ const c=S.leafCand[q]; if(c&&c.g){ const target=gg&&gg.bb?gg.bb:tbox({a:1/ly.M.a,d:1/ly.M.d,e:-ly.M.e/ly.M.a,f:-ly.M.f/ly.M.d},ly.gen[q]); const F=fitTo(c.g,target); const MM=tmul(ly.M,F); strokes(c.g).forEach(s=>strokeEl(g,s.map(p=>tp(MM,p)),v,W,v.style)); } dashRect(g,b,boxCol,0.4,1.5); return; }
      if(ls==='done'&&gg){ strokes(gg).forEach(s=>strokeEl(g,s.map(p=>tp(ly.M,p)),v,W,v.style)); } });
    // 葉に属さない画は、この層の最後の部品が決まった時に出す
    const allDone=ly.order.every(q=>S.leaf[q]==='done'); if(allDone&&ly.rest.length){ ly.rest.forEach(s=>strokeEl(g,s.map(p=>tp(ly.M,p)),v,W,v.style)); } });
  // キャプション（設計図）：決まったところから埋まる
  if(v.caption)drawAnimCaption(svg,v,tl,st,X0,X1,Y1,seg.kind==='end');
  if(v.hud&&phase){ const hc=mix(v.ink,v.paper,0.45); const tx=txt(svg,X1-7,Y0+15.5,phase,2.6,hc,'end'); tx.setAttribute('font-weight','700'); }
  if(v.exportCredits)ExportCredits.decorate(svg,{project:'naiji',paper:v.paper});
  return seg; }

// 設計図：層 i のトークン列（候補中は候補の骨格・候補の字、未決定の葉は空の枠）
function animTokens(tl,st,i){ const ly=tl.lay[i]; const S=st[i]; if(!ly||S.struct==='none')return []; const out=[];
  if(S.struct==='cand'){ [...S.cand].forEach(c=>out.push({c:OPS[c]?c:'·',layer:i})); return out; }
  let leafNo=0; (function rec(n){ if(isLeaf(n)){ const q=leafNo++; if(q===ly.slotK){ const sub=animTokens(tl,st,i+1); if(sub.length)sub.forEach(x=>out.push(x)); else out.push({c:'·',layer:i}); return; }
      const ls=S.leaf[q]; if(ls==='done'){ [...toStr(n)].forEach(c=>out.push({c,layer:i})); } else if(ls==='cand'&&S.leafCand[q]){ out.push({c:S.leafCand[q].ch?leafName(leaves(truncate(expand(S.leafCand[q].ch,6),ly.L.depth))[q]):'·',layer:i,cand:true}); } else out.push({c:'·',layer:i}); return; }
    out.push({c:n.op,layer:i}); n.kids.forEach(rec); })(ly.t); return out; }
function drawAnimCaption(svg,v,tl,st,X0,X1,Y1,end){ const toks=animTokens(tl,st,0); if(!toks.length)return; const u=6, gap=1.4; let w=0; toks.forEach(tk=>{w+=(IDC[tk.c]||tk.c==='·'?u:u*1.05)+gap;}); w-=gap; let x=(X0+X1)/2-w/2; const y=Y1-11.5; const col=mix(v.ink,v.paper,0.4);
  const g=document.createElementNS(NS,'g'); g.setAttribute('fill','none'); g.setAttribute('stroke-width',0.45); g.setAttribute('stroke-linecap','butt'); g.setAttribute('stroke-linejoin','miter'); svg.appendChild(g);
  toks.forEach(tk=>{ const c=tk.c; const tw=(IDC[c]||c==='·')?u:u*1.05;
    if(IDC[c]){ const p=document.createElementNS(NS,'path'); p.setAttribute('d',IDC[c].d); p.setAttribute('transform','translate('+x+','+(y-u)+') scale('+(u/10)+')'); p.setAttribute('stroke-dasharray','1.4 0.9'); p.setAttribute('stroke',col); g.appendChild(p); }
    else if(c==='·'){ const p=document.createElementNS(NS,'path'); p.setAttribute('d','M0,0h10v10h-10z'); p.setAttribute('transform','translate('+x+','+(y-u)+') scale('+(u/10)+')'); p.setAttribute('stroke-dasharray','1.4 0.9'); p.setAttribute('stroke',mix(v.ink,v.paper,0.7)); g.appendChild(p); }
    else { const tx=document.createElementNS(NS,'text'); tx.setAttribute('x',x); tx.setAttribute('y',y-0.3); tx.setAttribute('font-size',u*1.05); tx.setAttribute('font-family','"Hiragino Mincho ProN","Yu Mincho","Noto Serif JP",serif'); tx.setAttribute('fill',tk.cand?mix(v.ink,v.paper,0.6):col); tx.setAttribute('stroke','none'); tx.textContent=c; g.appendChild(tx); }
    x+=tw+gap; });
  if(end){ const ct=compositeIDS(0); const str=ct?toStr(ct):''; const ex=str?charOfIDS(str):null; const cp=c=>'U+'+c.codePointAt(0).toString(16).toUpperCase().padStart(4,'0'); const tx=txt(svg,(X0+X1)/2,Y1-7.2,ex?('in Unicode  '+ex+'  '+cp(ex)):'not in Unicode',2.6,col,'middle'); tx.setAttribute('font-weight','700'); tx.setAttribute('stroke',v.paper); tx.setAttribute('stroke-width',0.7); tx.setAttribute('paint-order','stroke fill'); } }

// ---------- 音（rigo と同じ矩形波） ----------
const SND={tick:[1800,'square',0.012,0.08], low:[700,'square',0.02,0.1], relay:[320,'square',0.03,0.18], end:[520,'square',0.06,0.15]};
function scheduleSound(ac,dest,kind,t0,vol){ const P=SND[kind]||[800,'square',0.02,0.1]; const o=ac.createOscillator(), g=ac.createGain(); o.connect(g); g.connect(dest);
  o.type=P[1]; o.frequency.setValueAtTime(P[0],t0); o.frequency.exponentialRampToValueAtTime(Math.max(40,P[0]*0.5),t0+P[2]);
  g.gain.setValueAtTime(P[3]*(vol||1),t0); g.gain.exponentialRampToValueAtTime(0.0001,t0+P[2]); o.start(t0); o.stop(t0+P[2]+0.01); }

// ---------- 再生（実時間） ----------
function makePlayer(){ const P={playing:false,_raf:0,_tok:0};
  P.play=function(tl,o){ P.stop(); const tok=++P._tok; P.playing=true; let ei=0; let t=0, last=performance.now();
    return new Promise(res=>{ (function f(now){ if(tok!==P._tok)return; t+=(now-last)/1000; last=now; while(ei<tl.snd.length&&tl.snd[ei].t<=t){ if(o.onSound)o.onSound(tl.snd[ei].kind); ei++; }
      const tt=Math.min(t,tl.dur); if(o.onFrame)o.onFrame(tt); if(t>=tl.dur){ P.playing=false; res(true); return; } P._raf=requestAnimationFrame(f); })(performance.now()); }); };
  P.stop=function(){ P._tok++; cancelAnimationFrame(P._raf); P.playing=false; };
  return P; }
