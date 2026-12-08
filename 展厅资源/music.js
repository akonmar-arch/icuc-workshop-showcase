'use strict';
(() => {
  const all=window.WORKSHOP_MUSIC, bank=window.WORKSHOP_WAVES, wave=window.MusicWave;
  const $=id=>document.getElementById(id), audio=$('audio'), deck=document.querySelector('.deck');
  const groupLinks=[...document.querySelectorAll('.categories a')], groups={instrumental:'风格化纯音乐',songs:'延伸 · 有词曲'};
  const timestr=t=>{const s=Math.floor(Math.max(0,t||0));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0');};
  const timeSpan=list=>{const s=Math.round(list.reduce((sum,t)=>sum+t.duration,0));return Math.floor(s/60)+' 分 '+(s%60)+' 秒';};
  const assetURL=path=>'./'+path.split('/').map(encodeURIComponent).join('/');
  let group='', tracks=[], index=0, selected=null, samples=null, preview=true, ticket=0, raf=0, lastFrame=-1;
  let lastDrawTime=-Infinity;
  let loading=false, wantPlay=false, pendingSeek=null, loadError=false;
  let request=null, blobURL='';
  const miniature=new ResizeObserver(entries=>{
    for(const {target} of entries){const t=all.find(t=>t.id===target.dataset.id);if(t)wave.envelope(target,t);}
  });
  const rows=$('track-list'), seek=$('seek');
  function create(tag,cls,text) {const x=document.createElement(tag);x.className=cls;if(text)x.textContent=text;return x;}
  function renderRows() {
    miniature.disconnect();rows.replaceChildren();
    tracks.forEach((t,i)=>{
      const li=document.createElement('li'),btn=create('button','track-row');btn.type='button';
      const mini=create('canvas','track-wave');mini.dataset.id=t.id;mini.setAttribute('aria-hidden','true');
      const meta=create('span','track-meta');meta.append(create('strong','',t.title),create('small','',t.author));
      const icon=create('i','row-play');icon.setAttribute('aria-hidden','true');
      btn.append(create('span','track-no',String(i+1).padStart(2,'0')),mini,meta,create('span','track-time',timestr(t.duration)),icon);
      btn.addEventListener('click',()=>i===index?toggle():select(i,true));
      li.append(btn);rows.append(li);miniature.observe(mini);
    });
  }
  function draw(force=false){
    if(!selected)return;
    const duration=Number.isFinite(audio.duration)&&audio.duration>0?audio.duration:selected.duration;
    const t=pendingSeek ?? (audio.currentTime||0),pos=Math.min(1,Math.max(0,t/duration));
    if(!force && Math.abs(t-lastDrawTime)<1/bank.fps)return;
    lastDrawTime=t;
    if(!seek.matches(':active'))seek.value=Math.min(t,duration);
    seek.setAttribute('aria-valuetext',timestr(t)+' / '+timestr(duration));
    $('elapsed').textContent=timestr(t);$('duration').textContent=timestr(duration);
    wave.envelope($('wave'),selected,pos);
    const frame=Math.min(Math.floor(samples.length/bank.points)-1,preview?selected.previewFrame:Math.floor(t*bank.fps));
    if(force||frame!==lastFrame){
      wave.scope($('scope'),samples,frame*bank.points,bank.points,selected.color);
      $('scope-status').textContent=(preview?'选段预览 ':'播放位置 ')+timestr(preview?frame/bank.fps:t);
      lastFrame=frame;
    }
  }
  function animate(){
    raf=0;if(audio.paused||audio.ended)return;
    draw();raf=requestAnimationFrame(animate);
  }
  function status(){
    if(!selected)return;
    const playing=!audio.paused&&!audio.ended&&!audio.error;
    deck.classList.toggle('is-playing',playing);
    $('play-state').textContent=loadError||audio.error?'无法播放':loading?'正在载入':playing?'正在播放':audio.ended?'播放完毕':preview?'待播放':'已暂停';
    $('toggle').setAttribute('aria-label',((loading&&wantPlay)||playing?'暂停':'播放')+' '+selected.title);
    Array.from(rows.children).forEach((li,i)=>{
      const btn=li.firstElementChild,active=i===index;
      btn.classList.toggle('selected',active);btn.classList.toggle('row-playing',active&&playing);
      btn.setAttribute('aria-pressed',String(active&&playing));
      btn.setAttribute('aria-label',(active&&playing?'暂停 ':'播放 ')+tracks[i].title+'，'+tracks[i].author);
    });
    cancelAnimationFrame(raf);raf=0;draw(true);
    if(playing) raf=requestAnimationFrame(animate);
  }
  function showError(message) {const e=$('audio-error');e.textContent=message;e.hidden=!message;}
  async function play(){
    const current=ticket;preview=false;showError('');
    try {await audio.play();}catch(e){
      if(current===ticket&&e.name!=='AbortError')showError('播放失败。请确认这首 MP3 仍在「AI音乐课程交付」的原目录中，再点播放重试。');
    }
  }
  function toggle(){
    if(loadError||audio.error){select(index,true);return;}
    if(loading){wantPlay=!wantPlay;status();return;}
    if(audio.paused||audio.ended){if(audio.ended)audio.currentTime=0;play();}else audio.pause();
  }
  async function select(i,autoplay){
    const current=++ticket;
    request?.abort();request=null;
    audio.pause();audio.removeAttribute('src');audio.load();
    if(blobURL){URL.revokeObjectURL(blobURL);blobURL='';}
    loading=true;loadError=false;wantPlay=autoplay;pendingSeek=null;
    index=i;selected=tracks[i];preview=true;lastFrame=-1;lastDrawTime=-Infinity;
    const raw=atob(bank.frames[selected.id]);samples=new Int8Array(raw.length);
    for(let n=0;n<raw.length;n++)samples[n]=raw.charCodeAt(n);
    deck.style.setProperty('--track-color',selected.color);
    $('track-title').textContent=selected.title;$('track-author').textContent=selected.author;
    $('show-lyrics').hidden=!selected.lyrics;showError('');
    seek.max=selected.duration;seek.value=0;status();
    let source=assetURL(selected.path);
    try {
      // A blob remains seekable on simple static servers without HTTP Range support.
      if(location.protocol==='http:'||location.protocol==='https:'){
        request=new AbortController();
        const response=await fetch(source,{signal:request.signal});
        if(!response.ok)throw Error(String(response.status));
        const clip=await response.blob();
        if(current!==ticket)return;
        blobURL=URL.createObjectURL(clip);source=blobURL;request=null;
      }
      audio.src=source;audio.load();loading=false;status();
      if(wantPlay)play();
    }catch(e){
      if(current!==ticket)return;
      loading=false;loadError=true;wantPlay=false;
      showError('无法载入这首作品。请核对「AI音乐课程交付」里的原文件，再点播放重试。');status();
    }
  }
  function openGroup(){
    const name=location.hash==='#songs'?'songs':'instrumental';if(name===group)return;
    group=name;tracks=all.filter(t=>t.group===group);
    groupLinks.forEach(a=>a.setAttribute('aria-current',String(a.dataset.group===group)));
    $('group-time').textContent=timeSpan(tracks);
    $('list-name').textContent='曲目';
    rows.setAttribute('aria-label',groups[group]+'的曲目');
    renderRows();select(0,false);
  }
  $('toggle').onclick=toggle;
  $('previous').onclick=()=>select((index+tracks.length-1)%tracks.length,loading?wantPlay:!audio.paused);
  $('next-track').onclick=()=>select((index+1)%tracks.length,loading?wantPlay:!audio.paused);
  audio.addEventListener('play',()=>{preview=false;status();});
  audio.addEventListener('pause',status);
  audio.addEventListener('loadedmetadata',()=>{
    if(Number.isFinite(audio.duration)&&audio.duration>0)seek.max=audio.duration;
    if(pendingSeek!==null){audio.currentTime=Math.min(pendingSeek,Number(seek.max));pendingSeek=null;}
    draw(true);
  });
  audio.addEventListener('timeupdate',()=>draw());
  audio.addEventListener('ended',()=>{if(index+1<tracks.length)select(index+1,true);else status();});
  audio.addEventListener('error',()=>{if(audio.error){showError('找不到音频或浏览器无法解码。请核对「AI音乐课程交付」里的原文件。');status();}});
  seek.addEventListener('input',()=>{
    const value=Number(seek.value);preview=false;
    if(loading||audio.readyState<1)pendingSeek=value;else audio.currentTime=value;
    draw(true);
  });
  function volumeUI(){
    const quiet=audio.muted||audio.volume===0;
    $('volume').value=audio.muted?0:audio.volume;$('mute').classList.toggle('muted',quiet);
    $('mute').setAttribute('aria-label',quiet?'取消静音':'静音');$('mute').title=quiet?'取消静音':'静音';
  }
  audio.volume=.8;
  $('volume').oninput=()=>{audio.muted=false;audio.volume=Number($('volume').value);volumeUI();};
  $('mute').onclick=()=>{if(audio.volume===0){audio.volume=.8;audio.muted=false;}else audio.muted=!audio.muted;volumeUI();};
  volumeUI();
  $('show-lyrics').onclick=()=>{if(!selected.lyrics)return;$('lyric-track').textContent=selected.title;$('lyrics-text').textContent=selected.lyrics;$('lyrics-dialog').showModal();};
  $('collection-stats').textContent=all.length+' 首作品　·　'+new Set(all.map(t=>t.author)).size+' 位创作者　·　'+timeSpan(all);
  groupLinks.forEach(a=>a.querySelector('span').textContent=all.filter(t=>t.group===a.dataset.group).length);
  new ResizeObserver(()=>draw(true)).observe($('scope'));
  window.addEventListener('hashchange',openGroup);openGroup();
})();
