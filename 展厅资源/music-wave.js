'use strict';
(() => {
  function surface(canvas) {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.round(w*dpr), height = Math.round(h*dpr);
    if (canvas.width !== width || canvas.height !== height) { canvas.width=width; canvas.height=height; }
    const ctx=canvas.getContext('2d');
    ctx.setTransform(width/w,0,0,height/h,0,0);ctx.clearRect(0,0,w,h);
    return {ctx,w,h};
  }

  function envelope(canvas, track, progress=null) {
    const s=surface(canvas); if (!s) return;
    const {ctx,w,h}=s, mid=h/2, n=Math.min(track.wave.length, Math.max(10,Math.floor(w/3.4)));
    const dx=w/n, bar=Math.min(2.5,dx*.70);
    for(let i=0;i<n;i++) {
      const from=Math.floor(i*track.wave.length/n),to=Math.max(from+1,Math.floor((i+1)*track.wave.length/n));
      let peak=0, energy=0;
      for(let k=from;k<to;k++){peak=Math.max(peak,track.wave[k]);energy+=track.body[k];}
      const x=(i+.5)*dx;
      ctx.fillStyle=progress===null || x<=progress*w ? track.color : '#afa3b5';
      for(const [amplitude,opacity] of [[peak,.44],[energy/(to-from),1]]) {
        const extent=Math.max(.75,amplitude/100*(mid-2));
        ctx.globalAlpha=opacity;ctx.fillRect(x-bar/2,mid-extent,bar,extent*2);
      }
    }
    ctx.globalAlpha=1;
    if(progress!==null) {ctx.fillStyle='#fff4e6';ctx.fillRect(Math.min(w-2,Math.max(0,progress*w)),1,2,h-2);}
  }

  function scope(canvas, samples, offset, count, color) {
    const s=surface(canvas);if(!s)return;
    const {ctx,w,h}=s;
    ctx.strokeStyle='#ffffff15';ctx.lineWidth=.8;ctx.beginPath();
    for(let i=0;i<=8;i++){const x=i*w/8;ctx.moveTo(x,0);ctx.lineTo(x,h);}
    for(let i=0;i<=4;i++){const y=i*h/4;ctx.moveTo(0,y);ctx.lineTo(w,y);}
    ctx.stroke();ctx.strokeStyle='#ffffff30';ctx.beginPath();ctx.moveTo(0,h/2);ctx.lineTo(w,h/2);ctx.stroke();
    ctx.beginPath();
    for(let i=0;i<count;i++){
      const x=w*i/(count-1), y=h/2-samples[offset+i]/127*h*.45;
      if(i===0) ctx.moveTo(x,y);else ctx.lineTo(x,y);
    }
    ctx.lineJoin='round';ctx.strokeStyle=color;ctx.shadowColor=color;ctx.shadowBlur=6;ctx.lineWidth=1.8;ctx.stroke();ctx.shadowBlur=0;
  }
  window.MusicWave={envelope,scope};
  for(const canvas of document.querySelectorAll('.home-wave')){
    const track=window.WORKSHOP_MUSIC.find(t=>t.id===canvas.dataset.track);
    if(track){const resize=new ResizeObserver(()=>envelope(canvas,track));resize.observe(canvas);}
  }
})();
