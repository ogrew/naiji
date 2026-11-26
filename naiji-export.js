// naiji-export.js — 組み立てのアニメーションをプレビューし、1コマずつ描いて動画にする（実時間に頼らない）
const player=makePlayer(); let TL=null; let rendering=false;
function V(){ return {style:$('style').value,ink:$('ink').value,paper:$('paper').value,sw:+$('sw').value,taper:+$('taper').value,balance:+$('balance').value,inner:+$('inner').value,plist:false,plpos:'tl',plsize:2.4,plgap:1.5,borders:false,ruler:$('ruler').checked,caption:$('capt').checked,hud:$('hud').checked,lsize:4,exportCredits:true}; }
function cfg(){ return {beat:+$('beat').value,shuffle:+$('shuffle').value,lead:+$('leadin').value||0,tail:+$('leadout').value||0,seed:+$('seed').value||1,firstShuffle:$('first').checked}; }
function setStatus(s){ $('status').textContent=s; }
function refreshUI(){ $('beatv').textContent=(+$('beat').value).toFixed(2); $('shufflev').textContent=$('shuffle').value; $('swv').textContent=(+$('sw').value).toFixed(2); $('taperv').textContent=(+$('taper').value).toFixed(2); $('balancev').textContent=(+$('balance').value).toFixed(2); $('innerv').textContent=(+$('inner').value).toFixed(2); $('volv').textContent=(+$('vol').value).toFixed(2); $('soundopts').style.display=$('sound').checked?'':'none'; }
let AC=null; function snd(kind){ if(!$('sound').checked)return; try{ if(!AC)AC=new (window.AudioContext||window.webkitAudioContext)(); if(AC.state==='suspended')AC.resume(); scheduleSound(AC,AC.destination,kind,AC.currentTime,+$('vol').value);}catch(e){} }
let downloads=null; (async()=>{try{if(window.claude&&claude.use){downloads=await claude.use('downloads');}}catch(e){downloads=null;}})();

// ---- 画面側から渡された状態 ----
let ST=null;
function applyState(st){ ST=st; try{ const v=st.v||{}; ['style','ink','paper','sw','taper','balance','inner'].forEach(k=>{ if(v[k]!==undefined)$(k).value=v[k]; }); if(v.ruler!==undefined)$('ruler').checked=v.ruler; if(v.caption!==undefined)$('capt').checked=v.caption;
    const c=st.cfg||{}; if(c.tol!==undefined)CFG.tol=+c.tol; if(c.minsz!==undefined)CFG.minsz=+c.minsz; if(c.enclose!==undefined)CFG.enclose=!!c.enclose; if(c.scope)SCOPE=c.scope;
    const a=st.anim||{}; if(a.beat!==undefined)$('beat').value=a.beat; if(a.shuffle!==undefined)$('shuffle').value=a.shuffle; if(a.lead!==undefined)$('leadin').value=a.lead; if(a.tail!==undefined)$('leadout').value=a.tail; if(a.seed!==undefined)$('seed').value=a.seed; if(a.firstShuffle!==undefined)$('first').checked=a.firstShuffle; if(a.sound!==undefined)$('sound').checked=a.sound; if(a.vol!==undefined)$('vol').value=a.vol; if(a.hud!==undefined)$('hud').checked=a.hud; if(a.size)$('size').value=a.size;
    if(st.layers)layers=st.layers.map(l=>Object.assign({},l,{adj:l.adj?Object.assign({},l.adj):null})); }catch(e){} refreshUI(); }
function stateObj(){ const st=Object.assign({},ST||{}); st.layers=layers.map(l=>Object.assign({},l,{adj:l.adj?Object.assign({},l.adj):null})); st.v=Object.assign({},st.v||{},V()); st.anim=Object.assign({},cfg(),{sound:$('sound').checked,vol:+$('vol').value,hud:$('hud').checked,size:$('size').value}); return st; }
$('back').addEventListener('click',e=>{ e.preventDefault(); location.href='index.html#'+encodeURIComponent(JSON.stringify(stateObj())); });

// ---- 静止表示（位置の微調整ができる） ----
function showStatic(){ render(); const tl=compileAnim(V(),cfg()); TL=tl; if(tl)setStatus('ready  '+tl.dur.toFixed(2)+'s  ('+Math.ceil(tl.dur*30)+' frames @30fps)'); render(); }
attachPointer($('stage'),()=>{});
window.afterRender=()=>{};

// ---- Preview（実時間） ----
$('preview').onclick=async()=>{ if(rendering)return; sel=-1; const tl=compileAnim(V(),cfg()); if(!tl)return; TL=tl; const v=V(); setStatus('preview  '+tl.dur.toFixed(2)+'s'); $('preview').disabled=true;
  await player.play(tl,{onFrame:t=>drawAnim($('stage'),v,tl,t),onSound:snd}); $('preview').disabled=false; setStatus('preview done'); render(); };
$('stopbtn').onclick=()=>{ player.stop(); $('preview').disabled=false; setStatus('stopped'); render(); };
$('reseed').onclick=()=>{ $('seed').value=1+Math.floor(Math.random()*99999); if(!player.playing&&!rendering)showStatic(); };

// ---- Render（仮想時計で1コマずつ） ----
let fontCss=null;
async function loadFontCss(){ if(fontCss!==null)return fontCss; const b64=async u=>{const r=await fetch(u); const buf=await r.arrayBuffer(); let s=''; const a=new Uint8Array(buf); for(let i=0;i<a.length;i+=0x8000)s+=String.fromCharCode.apply(null,a.subarray(i,i+0x8000)); return btoa(s);};
  try{ const [r,b]=await Promise.all([b64('mono.woff2'),b64('mono-bold.woff2')]); fontCss="@font-face{font-family:'Mono';font-weight:400;src:url(data:font/woff2;base64,"+r+") format('woff2')}@font-face{font-family:'Mono';font-weight:700;src:url(data:font/woff2;base64,"+b+") format('woff2')}"; }catch(e){ fontCss=''; } return fontCss; }
function svgToImage(svg,W,H,css){ const c=svg.cloneNode(true); c.setAttribute('xmlns',NS); c.setAttribute('width',W); c.setAttribute('height',H); if(css){ const st=document.createElementNS(NS,'style'); st.textContent=css; c.insertBefore(st,c.firstChild); }
  const xml=new XMLSerializer().serializeToString(c); const url=URL.createObjectURL(new Blob([xml],{type:'image/svg+xml;charset=utf-8'})); const img=new Image();
  return new Promise((ok,ng)=>{ img.onload=()=>{URL.revokeObjectURL(url);ok(img);}; img.onerror=e=>{URL.revokeObjectURL(url);ng(e);}; img.src=url; }); }
async function pickCodecs(W,H,fps,withAudio){ if(!('VideoEncoder' in window))return null;
  const tryV=async c=>{ try{ const r=await VideoEncoder.isConfigSupported({codec:c,width:W,height:H,framerate:fps,bitrate:12_000_000}); return r.supported; }catch(e){ return false; } };
  const tryA=async c=>{ try{ const r=await AudioEncoder.isConfigSupported({codec:c,sampleRate:48000,numberOfChannels:1,bitrate:128000}); return r.supported; }catch(e){ return false; } };
  if(await tryV('avc1.640028')&&(!withAudio||await tryA('mp4a.40.2'))) return {container:'mp4',v:'avc1.640028',a:'mp4a.40.2'};
  if(await tryV('avc1.4d0028')&&(!withAudio||await tryA('mp4a.40.2'))) return {container:'mp4',v:'avc1.4d0028',a:'mp4a.40.2'};
  if(await tryV('vp09.00.40.08')&&(!withAudio||await tryA('opus'))) return {container:'webm',v:'vp09.00.40.08',a:'opus'};
  if(await tryV('vp8')&&(!withAudio||await tryA('opus'))) return {container:'webm',v:'vp8',a:'opus'};
  return null; }
async function renderAudio(tl,vol){ const sr=48000, n=Math.ceil(tl.dur*sr)+sr/10; const ac=new OfflineAudioContext(1,n,sr); tl.snd.forEach(e=>scheduleSound(ac,ac.destination,e.kind,e.t,vol)); return await ac.startRendering(); }
$('render').onclick=async()=>{ if(rendering)return; player.stop(); sel=-1; const tl=compileAnim(V(),cfg()); if(!tl)return; TL=tl; const v=V();
  const W=+$('size').value, H=W, fps=30, withAudio=$('sound').checked; const total=Math.ceil(tl.dur*fps);
  const codecs=await pickCodecs(W,H,fps,withAudio); if(!codecs){ setStatus('このブラウザでは動画を書き出せません（WebCodecs 非対応）。Chrome / Edge をお使いください'); return; }
  rendering=true; $('render').disabled=true; $('preview').disabled=true; $('prog').style.display=''; $('result').innerHTML='';
  const css=await loadFontCss(); const svg=$('stage'); const cv=$('cv'); cv.width=W; cv.height=H; const g2=cv.getContext('2d');
  let muxer, target; const isMp4=codecs.container==='mp4';
  if(isMp4){ target=new Mp4Muxer.ArrayBufferTarget(); muxer=new Mp4Muxer.Muxer({target,video:{codec:'avc',width:W,height:H},audio:withAudio?{codec:'aac',sampleRate:48000,numberOfChannels:1}:undefined,fastStart:'in-memory'}); }
  else { target=new WebMMuxer.ArrayBufferTarget(); muxer=new WebMMuxer.Muxer({target,video:{codec:codecs.v.startsWith('vp8')?'V_VP8':'V_VP9',width:W,height:H,frameRate:fps},audio:withAudio?{codec:'A_OPUS',sampleRate:48000,numberOfChannels:1}:undefined}); }
  let failed=null;
  const venc=new VideoEncoder({output:(chunk,meta)=>muxer.addVideoChunk(chunk,meta),error:e=>{failed=e;}});
  venc.configure({codec:codecs.v,width:W,height:H,framerate:fps,bitrate:12_000_000,...(isMp4?{avc:{format:'avc'}}:{})});
  try{
    if(withAudio){ const buf=await renderAudio(tl,+$('vol').value); const aenc=new AudioEncoder({output:(chunk,meta)=>muxer.addAudioChunk(chunk,meta),error:e=>{failed=e;}});
      aenc.configure({codec:codecs.a,sampleRate:48000,numberOfChannels:1,bitrate:128000}); const data=buf.getChannelData(0); const CH=4800;
      for(let i=0;i<data.length;i+=CH){ const n=Math.min(CH,data.length-i); const ad=new AudioData({format:'f32-planar',sampleRate:48000,numberOfFrames:n,numberOfChannels:1,timestamp:Math.round(i/48000*1e6),data:data.subarray(i,i+n)}); aenc.encode(ad); ad.close(); }
      await aenc.flush(); aenc.close(); }
    const t0=performance.now();
    for(let f=0;f<total;f++){ if(failed)throw failed; const t=f/fps; drawAnim(svg,v,tl,t);
      const img=await svgToImage(svg,W,H,css); g2.fillStyle=v.paper; g2.fillRect(0,0,W,H); g2.drawImage(img,0,0,W,H);
      const vf=new VideoFrame(cv,{timestamp:Math.round(f*1e6/fps),duration:Math.round(1e6/fps)}); venc.encode(vf,{keyFrame:f%(fps*2)===0}); vf.close();
      while(venc.encodeQueueSize>6) await new Promise(r=>setTimeout(r,5));
      if(f%5===0){ const pc=Math.round((f+1)/total*100); $('bar').style.width=pc+'%'; const el=(performance.now()-t0)/1000, eta=el/(f+1)*(total-f-1); setStatus('rendering '+(f+1)+'/'+total+'  '+pc+'%  残り約 '+Math.ceil(eta)+'s'); } }
    await venc.flush(); venc.close(); muxer.finalize();
    const blob=new Blob([target.buffer],{type:isMp4?'video/mp4':'video/webm'}); const name='naiji_'+layers.filter(l=>l.ch).map(l=>l.ch).join('')+'_s'+$('seed').value+(isMp4?'.mp4':'.webm');
    const url=URL.createObjectURL(blob); $('result').innerHTML=''; const vid=document.createElement('video'); vid.controls=true; vid.src=url; vid.style.width='min(60vw,420px)'; $('result').appendChild(vid);
    const info=document.createElement('div'); info.className='hint'; info.textContent=name+'  ('+(blob.size/1048576).toFixed(1)+' MB, '+codecs.container.toUpperCase()+' '+codecs.v+(withAudio?' + '+codecs.a:'')+')'; $('result').appendChild(info);
    let saved=false; if(downloads){ try{ await downloads.save({filename:name,data:blob}); saved=true; }catch(e){} }
    if(!saved){ const a=document.createElement('a'); a.href=url; a.download=name; a.textContent='⤓ Download '+name; a.className='dl'; $('result').appendChild(a); try{a.click();}catch(e){} }
    setStatus('done  '+total+' frames  '+tl.dur.toFixed(2)+'s'); $('bar').style.width='100%';
  }catch(e){ console.error(e); setStatus('render failed: '+(e&&e.message||e)); }
  rendering=false; $('render').disabled=false; $('preview').disabled=false; render(); };

// ---- UI ----
['style','sw','taper','balance','inner','ink','paper','ruler','capt','hud','beat','shuffle','first','seed','leadin','leadout'].forEach(k=>{ $(k).oninput=()=>{ refreshUI(); if(!player.playing&&!rendering)showStatic(); }; $(k).onchange=$(k).oninput; });
$('vol').oninput=refreshUI; $('sound').onchange=()=>{ refreshUI(); if($('sound').checked){ try{ if(!AC)AC=new (window.AudioContext||window.webkitAudioContext)(); AC.resume(); snd('tick'); }catch(e){} } };
let settingsOpen=true; $('settoggle').onclick=()=>{ settingsOpen=!settingsOpen; $('settings').style.display=settingsOpen?'':'none'; $('settoggle').classList.toggle('on',!settingsOpen); };
document.addEventListener('mousedown',e=>{ if(e.target.closest&&e.target.closest('button'))e.preventDefault(); },true);
async function loadData(onProgress){ const r=await fetch('kvg_all.json'); const total=+r.headers.get('content-length')||0; if(!r.body||!total){ return await r.json(); }
  const reader=r.body.getReader(); const chunks=[]; let got=0; while(true){ const {done,value}=await reader.read(); if(done)break; chunks.push(value); got+=value.length; if(onProgress)onProgress(got/total); }
  const buf=new Uint8Array(got); let o=0; chunks.forEach(c=>{buf.set(c,o);o+=c.length;}); return JSON.parse(new TextDecoder().decode(buf)); }
Promise.all([loadData(p=>setStatus('loading '+Math.round(p*100)+'%')),fetch('ids.json').then(r=>r.json())]).then(([d,ids])=>{ D=d; IDS=ids;
  let st=null; try{ if(location.hash.length>1)st=JSON.parse(decodeURIComponent(location.hash.slice(1))); }catch(e){}
  if(st)applyState(st); if(!layers.length){ setStatus('作品がありません。naiji で作ってから Export を押してください'); return; } if(innerWidth<=820)$('settoggle').click(); showStatic(); });
