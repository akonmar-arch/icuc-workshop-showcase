'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const games = Array.from(window.WORKSHOP_GAMES || []);
  const pad = n => String(n).padStart(2, '0');
  const form = $('add-form');
  let current = 0;

  function parts(raw) {
    const path = String(raw || '').trim().replace(/\\/g, '/').replace(/^\.\//, '');
    const result = path.split('/');
    if (!path || /^[a-z]+:/i.test(path) || result.some(x => !x || x === '.' || x === '..' || /[\u0000-\u001f]/.test(x))) throw Error('请填写合集文件夹内的相对路径。');
    return result;
  }
  const localURL = value => './' + parts(value).map(encodeURIComponent).join('/');
  function imageURL(game) {
    if (!game.cover) return '';
    if (/^data:image\/(png|jpeg|webp);base64,[a-z\d+/=]+$/i.test(game.cover)) return game.cover;
    return localURL(game.cover);
  }
  function paint(node, game) {
    const url = imageURL(game);
    node.classList.toggle('fallback-art', !url);
    node.style.backgroundImage = url ? 'url(' + JSON.stringify(url) + ')' : '';
  }
  function node(tag, className, value) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (value) element.textContent = value;
    return element;
  }
  function updateCards() {
    const list = document.createDocumentFragment();
    games.forEach((game, i) => {
      const button = node('button', 'game-card');
      button.type = 'button';
      button.setAttribute('aria-label', '第 ' + (i + 1) + ' 页，' + game.title);
      const thumb = node('span', 'thumb' + (game.id === 'supply-sweep' ? ' supply' : ''));
      paint(thumb, game);
      const copy = node('span', 'card-copy');
      const meta = node('span', 'card-meta');
      meta.append(node('span','card-index',pad(i + 1)), node('span', '', '／'), node('span', '', game.category || '互动游戏'));
      copy.append(meta, node('strong', '', game.title), node('span', 'card-author', game.author || ''));
      const jump = node('span', 'card-jump');
      jump.setAttribute('aria-hidden','true'); jump.append(node('i','arrow'));
      button.append(thumb, copy, jump);
      button.addEventListener('click', () => go(i));
      list.append(button);
    });
    $('cards').replaceChildren(list);
    $('total').textContent = games.length + ' 款作品';
  }
  function render(index) {
    current = index;
    const g = games[index];
    if (!g) return;
    const num = pad(index + 1), all = pad(games.length);
    $('hero').classList.toggle('supply', g.id === 'supply-sweep');
    const art = $('hero-art'); paint(art, g);
    art.classList.remove('switch'); void art.offsetWidth; art.classList.add('switch');
    $('hero-title').textContent = g.title;
    $('english').textContent = g.subtitle || '';
    $('english').hidden = !g.subtitle;
    $('description').textContent = g.description || '';
    $('description').hidden = !g.description;
    const meta = [g.category, g.platform, g.author].filter(Boolean).map(x => node('span', '', x));
    $('byline').replaceChildren(...meta);
    $('play').href = localURL(g.entry);
    $('play').setAttribute('aria-label', '进入游戏：' + g.title);
    $('guide').hidden = !g.guide?.length;
    $('page-code').textContent = num + ' / ' + all;
    $('pager-current').textContent = num; $('pager-total').textContent = all;
    $('prev').disabled = $('next').disabled = games.length < 2;
    Array.from($('cards').children).forEach((button,i) => {
      button.classList.toggle('current', index === i);
      if (i === index) button.setAttribute('aria-current','page'); else button.removeAttribute('aria-current');
    });
    document.title = g.title + ' · Workshop 成果';
  }
  function topView() {
    window.scrollTo({top: 0, behavior: 'instant'});
  }
  function go(i) {
    const hash = '#page-' + (i + 1);
    if (location.hash === hash) { render(i); topView(); }
    else location.hash = hash;
  }
  function route() {
    const match = /^#page-(\d+)$/.exec(location.hash);
    const library = location.hash === '#library';
    if (match) {render(Math.min(games.length - 1,Math.max(0,Number(match[1])-1)));topView();}
    else if (!library) {render(0);topView();}
    else if (!$('play').hasAttribute('aria-label')) render(current);
    document.querySelectorAll('.navlink').forEach(a => a.classList.toggle('active', a.getAttribute('href') === (library ? '#library' : '#home')));
  }
  const turn = delta => go((current + games.length + delta) % games.length);
  $('prev').onclick = () => turn(-1); $('next').onclick = () => turn(1);
  window.addEventListener('hashchange', route);
  window.addEventListener('keydown', e => {
    if (document.querySelector('dialog[open]') || e.altKey || e.metaKey || e.ctrlKey || e.shiftKey) return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {e.preventDefault();turn(e.key === 'ArrowRight' ? 1 : -1);}
  });
  document.querySelectorAll('dialog').forEach(d => {
    d.querySelector('.close').onclick = () => d.close();
    d.addEventListener('click', e => {
      if (e.target !== d) return;
      const b=d.getBoundingClientRect();
      if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom) d.close();
    });
  });
  $('guide').onclick = () => {
    const g=games[current]; $('guide-name').textContent=g.title;
    $('guide-lines').replaceChildren(...g.guide.map(x => node('p','',x)));
    $('guide-dialog').showModal();
  };

  const feedback = s => { $('feedback').textContent = s; };
  function guessTitle(path) {
    const folder=path.split('/')[0];
    return folder.replace(/[_-]WebXR.*$/i,'').replace(/\.html?$/i,'');
  }
  function setEntry(value) {
    $('entry').value=value;
    if (!$('game-name').value.trim()) $('game-name').value=guessTitle(value);
  }
  $('pick').addEventListener('change', e => {
    const paths=Array.from(e.target.files, f=>f.webkitRelativePath).filter(p=>/\.html?$/i.test(p));
    if (!paths.length) { feedback('这个文件夹里没有找到 HTML 入口。');return; }
    const rank=p=>/离线版\.html?$/i.test(p)?0:/\/index\.html?$/i.test(p)?1:2;
    paths.sort((a,b)=>rank(a)-rank(b)||a.split('/').length-b.split('/').length||a.localeCompare(b,'zh'));
    $('entry-options').replaceChildren(...paths.map(p=>new Option(p,p)));
    $('entry-options-label').hidden=paths.length<2;
    setEntry(paths[0]); feedback('');
  });
  $('entry-options').onchange=()=>setEntry($('entry-options').value);
  $('add').onclick = () => {
    form.reset(); $('entry-options-label').hidden=true;feedback('');
    $('save').hidden=typeof window.showDirectoryPicker!=='function';
    $('add-dialog').showModal();
  };
  async function coverData() {
    const f=$('cover').files[0]; if(!f) return '';
    if(!['image/jpeg','image/png','image/webp'].includes(f.type))throw Error('请选择 JPG、PNG 或 WebP 图片。');
    const bitmap=await createImageBitmap(f);
    try {
      const scale=Math.min(1,1280/bitmap.width,900/bitmap.height),c=document.createElement('canvas');
      c.width=Math.max(1,Math.round(bitmap.width*scale));c.height=Math.max(1,Math.round(bitmap.height*scale));
      c.getContext('2d').drawImage(bitmap,0,0,c.width,c.height);return c.toDataURL('image/webp',.85);
    } finally {bitmap.close();}
  }
  async function newGame() {
    const entry=parts($('entry').value).join('/');
    if(!/\.html?$/i.test(entry)||entry==='index.html')throw Error('请选择新游戏的 HTML 文件，例如「游戏文件夹/index.html」。');
    const title=$('game-name').value.trim(); if(!title)throw Error('请填写游戏名称。');
    return {id:'game-'+Date.now().toString(36),title,entry,author:$('creator').value.trim(),description:$('summary').value.trim(),category:'互动游戏',cover:await coverData()};
  }
  function append(list,g) {
    if(list.some(item=>parts(item.entry).join('/').toLowerCase()===g.entry.toLowerCase()))throw Error('这个游戏入口已经在目录里了。');
    return [...list,g];
  }
  const manifest='作品目录.js',prefix='window.WORKSHOP_GAMES = ';
  const serialize=list=>prefix+JSON.stringify(list,null,2)+';\n';
  function parse(text) {
    const source=text.trim();
    if(!source.startsWith(prefix))throw Error('所选文件夹的游戏目录格式不正确。');
    const list=JSON.parse(source.slice(prefix.length).replace(/;$/,''));
    if(!Array.isArray(list)||!list.every(g=>g&&typeof g.title==='string'&&typeof g.entry==='string'))throw Error('无法识别这个目录，请选择当前合集文件夹。');
    return list;
  }
  async function checkEntry(dir,entry) {
    const items=parts(entry);const file=items.pop();
    try {
      for(const name of items) dir=await dir.getDirectoryHandle(name);
      await dir.getFileHandle(file);
    } catch {throw Error('在所选合集里找不到这个入口，请先把游戏文件夹复制进去。');}
  }
  function busy(value){$('save').disabled=value;$('download').disabled=value;}
  form.onsubmit = async e => {
    e.preventDefault();if(!form.reportValidity())return;
    busy(true);feedback('');
    try {
      const folder=await window.showDirectoryPicker({id:'workshop-arcade',mode:'readwrite'});
      let handle,html;
      try {
        handle=await folder.getFileHandle(manifest);
        html=await (await (await folder.getFileHandle('index.html')).getFile()).text();
      } catch {throw Error('请选择包含本合集首页和「作品目录.js」的文件夹。');}
      if(!html.includes('name="workshop-arcade"'))throw Error('请选择此作品合集所在的文件夹。');
      const game=await newGame();await checkEntry(folder,game.entry);
      const updated=append(parse(await (await handle.getFile()).text()),game);
      const stream=await handle.createWritable();
      try {await stream.write(serialize(updated));await stream.close();}catch(err){await stream.abort().catch(()=>{});throw err;}
      games.splice(0,games.length,...updated);updateCards();$('add-dialog').close();go(games.length-1);
    } catch(err) {feedback(err.name==='AbortError'?'已取消选择。':err.name==='NotAllowedError'?'浏览器未允许写入，可以下载更新后的目录。':err.message);}
    finally {busy(false);}
  };
  $('download').onclick=async()=>{
    if(!form.reportValidity())return;
    busy(true);feedback('');
    try {
      const updated=append(games,await newGame());
      const url=URL.createObjectURL(new Blob([serialize(updated)],{type:'text/javascript;charset=utf-8'}));
      const link=node('a');link.download=manifest;link.href=url;document.body.append(link);link.click();link.remove();
      setTimeout(()=>URL.revokeObjectURL(url),5000);
      feedback('已生成「作品目录.js」。替换合集内的同名文件后，刷新首页即可看到新游戏。');
    }catch(err){feedback(err.message);}finally{busy(false);}
  };
  updateCards();route();
})();
