/* 所有交互逻辑；内容数据来自 data.js（写死，无后端请求） */
(function(){
  'use strict';
  const D = window.SITE_DATA;
  const P = D.profile;
  const N = D.notes;
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

  // ===== 视图原地切换（淡入替换，不向下滚动） =====
  const views = ['home','notes','bookmarks','resume'];
  let currentView = 'home';
  function switchView(name, opts){
    if(!views.includes(name)) return;
    const change = currentView !== name;
    currentView = name;
    views.forEach(v => {
      const el = $('#view-' + v);
      if(el) el.classList.toggle('active', v === name);
    });
    document.querySelectorAll('[data-view]').forEach(el => {
      if(el.classList.contains('nav-links') || el.closest('.nav-links')){
        el.classList.toggle('active', el.dataset.view === name);
      }
    });
    document.querySelectorAll('.switch-btn').forEach(b =>
      b.classList.toggle('active', b.dataset.view === name));
    if(!opts || !opts.keepHash){
      try { history.replaceState(null,'','#' + name); } catch(e){}
    }
    // 只在用户已经滚到下面时瞬间回到顶部（不播放滚动动画），避免切换后停在半截
    if(change && scrollY > 0) window.scrollTo({top:0, left:0, behavior:'instant'});
    if(name === 'notes' && opts && opts.focusSearch){
      setTimeout(() => $('#noteSearch').focus(), 180);
    }
  }
  document.addEventListener('click', e => {
    const target = e.target.closest('[data-view]');
    if(!target) return;
    e.preventDefault();
    switchView(target.dataset.view, {keepHash: true});
  });

  // 代码行内注释高亮：把行首或空白后的 # ... 标绿
  function highlightCode(code){
    return code.split('\n').map(line => {
      if(/^\s*#/.test(line)) return `<span class="cm">${esc(line)}</span>`;
      const m = line.match(/^(.*?)(\s+#.*)$/);
      if(m) return `${esc(m[1])}<span class="cm">${esc(m[2])}</span>`;
      return esc(line);
    }).join('\n');
  }
  function inlineCode(text){
    return esc(text).replace(/`([^`]+)`/g, '<code>$1</code>');
  }

  // ===== 基础文案 =====
  $('#announceText').textContent = P.announcement;
  $('#brandName').textContent = P.brand;
  $('#brandSub').textContent = P.brandSub;
  $('#footerBrand').textContent = P.brand;
  $('#footerBrand2').textContent = P.brand;
  $('#heroEyebrow').textContent = P.hero.eyebrow;
  $('#heroTitle1').textContent = P.hero.title1;
  $('#heroTitle2').textContent = P.hero.title2;
  $('#heroSubtitle').textContent = P.hero.subtitle;
  $('#heroStats').innerHTML = P.hero.stats.map(s =>
    `<div class="hero-stat"><strong>${esc(s.num)}</strong><span>${esc(s.label)}</span></div>`).join('');
  $('#heroChips').innerHTML = P.chips.map(c => `<span class="chip">${esc(c)}</span>`).join('');
  const totalBlocks = N.sections.reduce((n, s) => n + s.blocks.length, 0);
  $('#notesBadge').textContent = `${totalBlocks} 组命令`;

  // ===== 笔记模块 =====
  const codeMap = {};
  N.sections.forEach(sec => sec.blocks.forEach(b => { codeMap[b.id] = b.code; }));
  const categories = [
    {id:'all', title:'全部'},
    ...N.sections.map(s => ({id:s.id, title:s.title})),
    {id:'troubleshoot', title:'排障速查'},
    {id:'tips', title:'速记口诀'}
  ];
  let activeCat = 'all';
  let keyword = '';

  function renderNotesNav(){
    let html = '<div class="side-title">按分类跳转</div>';
    html += `<a href="#notes" data-nav="all" class="${activeCat==='all'?'active':''}">全部笔记 <small>${totalBlocks}</small></a>`;
    N.sections.forEach(s => {
      html += `<a href="#sec-${s.id}" data-nav="${s.id}" class="${activeCat===s.id?'active':''}">${esc(s.title)} <small>${s.blocks.length}</small></a>`;
      s.blocks.forEach(b => {
        html += `<a class="sub" href="#blk-${b.id}">${esc(b.title)}</a>`;
      });
    });
    html += `<a href="#sec-troubleshoot" data-nav="troubleshoot" class="${activeCat==='troubleshoot'?'active':''}">排障速查 <small>${N.troubleshoot.length}</small></a>`;
    html += `<a href="#sec-tips" data-nav="tips" class="${activeCat==='tips'?'active':''}">速记口诀</a>`;
    $('#notesNav').innerHTML = html;
  }

  function renderPills(){
    $('#categoryPills').innerHTML = categories.map(c =>
      `<button type="button" class="pill ${activeCat===c.id?'active':''}" data-cat="${c.id}">${esc(c.title)}</button>`).join('');
  }

  function renderContent(){
    const kw = keyword.toLowerCase();
    const hit = t => !kw || String(t).toLowerCase().includes(kw);
    let html = '';
    let shown = 0;

    N.sections.forEach(sec => {
      if(activeCat !== 'all' && activeCat !== sec.id) return;
      const blocks = sec.blocks.filter(b => hit(b.title) || hit(b.code));
      if(!blocks.length) return;
      shown += blocks.length;
      html += `<div class="note-section" id="sec-${sec.id}">
        <h3>${esc(sec.title)} <span class="tag">${blocks.length} 组</span></h3>
        <p class="desc">${esc(sec.desc)}</p>`;
      blocks.forEach(b => {
        html += `<div class="code-card" id="blk-${b.id}" data-search="${esc(b.title + ' ' + b.code)}">
          <div class="card-head"><span class="card-title">${esc(b.title)}</span>
          <span class="card-right"><span class="lang">${esc(b.lang)}</span>
          <button class="copy" type="button" data-code="${b.id}">复制</button></span></div>
          <pre><code>${highlightCode(b.code)}</code></pre></div>`;
      });
      html += '</div>';
    });

    if(activeCat === 'all' || activeCat === 'troubleshoot'){
      const rows = N.troubleshoot.filter(r => hit(r.domain) || hit(r.symptom) || hit(r.check));
      if(rows.length){
        html += `<div class="note-section" id="sec-troubleshoot">
          <h3>排障速查 <span class="tag">${rows.length} 条</span></h3>
          <p class="desc">遇到问题时按表定位第一步该敲什么</p>
          <div class="table-card"><table><thead><tr>
            <th style="width:90px">领域</th><th style="width:190px">现象</th><th>优先检查</th>
          </tr></thead><tbody>`;
        rows.forEach(r => {
          html += `<tr><td>${esc(r.domain)}</td><td>${esc(r.symptom)}</td><td>${inlineCode(r.check)}</td></tr>`;
        });
        html += '</tbody></table></div></div>';
      }
    }

    if((activeCat === 'all' || activeCat === 'tips') && hit(N.tips)){
      html += `<div class="note-section" id="sec-tips">
        <h3>速记口诀</h3><div class="tips-card">${esc(N.tips)}</div></div>`;
    }

    $('#notesContent').innerHTML = html;
    $('#noteCount').textContent = kw ? `命中 ${shown} 组命令` : `共 ${totalBlocks} 组命令`;
    $('#notesEmpty').style.display = (kw && shown === 0 && !html) ? 'block' : 'none';
  }

  function setCat(cat){
    activeCat = cat;
    renderPills(); renderNotesNav(); renderContent();
  }
  $('#categoryPills').addEventListener('click', e => {
    const btn = e.target.closest('.pill'); if(!btn) return;
    setCat(btn.dataset.cat);
  });
  $('#notesNav').addEventListener('click', e => {
    const a = e.target.closest('a[data-nav]'); if(!a) return;
    setCat(a.dataset.nav);
  });
  $('#noteSearch').addEventListener('input', e => { keyword = e.target.value.trim(); renderContent(); });

  // 复制代码
  let toastTimer;
  function toast(msg){
    const el = $('#toast'); el.textContent = msg; el.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 1600);
  }
  async function copyText(text){
    try { await navigator.clipboard.writeText(text); }
    catch {
      const ta = document.createElement('textarea');
      ta.value = text; document.body.appendChild(ta); ta.select();
      document.execCommand('copy'); ta.remove();
    }
  }
  $('#notesContent').addEventListener('click', async e => {
    const btn = e.target.closest('.copy'); if(!btn) return;
    await copyText(codeMap[btn.dataset.code] || '');
    btn.textContent = '已复制'; toast('代码已复制到剪贴板');
    setTimeout(() => { btn.textContent = '复制'; }, 1400);
  });

  renderPills(); renderNotesNav(); renderContent();

  // ===== 书签模块（二维卡片墙，每个站点都是可点击按钮） =====
  const BM = window.BOOKMARK_DATA || {date:'', total:0, icons:[], groups:[]};
  const bmGroups = BM.groups || [];
  const bmIcons = BM.icons || [];
  const bmTotal = (typeof BM.total === 'number')
    ? BM.total : bmGroups.reduce((n,g) => n + g.items.length, 0);
  const bmBadge = $('#bmBadge');
  if(bmBadge) bmBadge.textContent = `${bmTotal} 个站点`;
  const bmFootnote = $('#bmFootnote');
  if(bmFootnote) bmFootnote.textContent =
    `书签数据来自 Chrome 导出文件 bookmarks_${BM.date || ''}.html · ${bmGroups.length} 个文件夹，图标已本地内嵌，点击卡片在新标签页打开`;

  let bmCat = 'all';
  let bmKw = '';
  const safeUrl = u => /^https?:\/\//i.test(u) ? u : '#';
  function domainOf(u){
    try { return new URL(u).hostname.replace(/^www\./, ''); }
    catch(e){ return ''; }
  }
  function iconHtml(idx, domain){
    const src = idx >= 0 ? bmIcons[idx] : '';
    if(src && /^data:image\/(png|jpeg|gif|webp);base64,/i.test(src)){
      return `<span class="bm-ico"><img src="${src}" alt="" loading="lazy"></span>`;
    }
    const hues = [221,199,262,173,24,340];
    let h = 0;
    for(let i = 0; i < domain.length; i++) h += domain.charCodeAt(i);
    const ch = (domain[0] || '?').toUpperCase();
    return `<span class="bm-ico" style="background:hsl(${hues[h % hues.length]} 70% 52%)">${esc(ch)}</span>`;
  }
  function bmDescendants(group){
    const prefix = group.path.join('\u0000') + '\u0000';
    return new Set([group.id, ...bmGroups
      .filter(g => g.path.join('\u0000').startsWith(prefix))
      .map(g => g.id)]);
  }
  function bmHit(g, item){
    if(!bmKw) return true;
    return (item.t + ' ' + item.u + ' ' + g.path.join(' ')).toLowerCase().includes(bmKw);
  }
  function renderBmNav(){
    let html = '<div class="side-title">按文件夹跳转</div>';
    html += `<a href="#" data-bm="all" class="${bmCat==='all'?'active':''}">全部书签 <small>${bmTotal}</small></a>`;
    bmGroups.forEach(g => {
      const indent = Math.min(g.path.length - 1, 3) * 10;
      html += `<a href="#" data-bm="${g.id}" class="${bmCat===g.id?'active':(g.path.length>1?'sub':'')}" style="padding-left:${10+indent}px">${esc(g.name)} <small>${g.items.length}</small></a>`;
    });
    $('#bmNav').innerHTML = html;
  }
  function renderBmPills(){
    $('#bmPills').innerHTML = [`<button type="button" class="pill ${bmCat==='all'?'active':''}" data-bm-id="all">全部 · ${bmGroups.length} 个文件夹</button>`]
      .concat(bmGroups.map(g =>
        `<button type="button" class="pill ${bmCat===g.id?'active':''}" data-bm-id="${g.id}">${esc(g.name)} <small>${g.items.length}</small></button>`))
      .join('');
  }
  function bmButton(g, item){
    const url = safeUrl(item.u);
    const domain = domainOf(item.u);
    return `<a class="bm-btn" href="${esc(url)}" target="_blank" rel="noopener noreferrer" title="${esc(item.t)}\n${esc(item.u)}">
      ${iconHtml(item.ic, domain)}
      <span class="bm-text"><b>${esc(item.t)}</b><small>${esc(domain)}</small></span>
      <span class="bm-arrow">↗</span></a>`;
  }
  function renderBmContent(){
    const allowed = bmCat === 'all' ? null : bmDescendants(bmGroups.find(g => g.id === bmCat) || {id:'', path:[]});
    let html = '', shown = 0;
    bmGroups.forEach(g => {
      if(allowed && !allowed.has(g.id)) return;
      const items = g.items.filter(it => bmHit(g, it));
      if(!items.length) return;
      shown += items.length;
      const crumb = g.path.length > 1 ? `<span class="bm-path">${esc(g.path.slice(0,-1).join(' / '))}</span>` : '';
      html += `<div class="bm-group">
        <div class="bm-group-head"><h3>${esc(g.name)} <span class="tag">${items.length}</span></h3>${crumb}</div>
        <div class="bm-grid">${items.map(it => bmButton(g, it)).join('')}</div>
      </div>`;
    });
    $('#bmContent').innerHTML = html;
    $('#bmCount').textContent = bmKw ? `命中 ${shown} 个站点` : `共 ${shown} 个站点 · ${bmGroups.length} 个文件夹`;
    $('#bmEmpty').style.display = (shown === 0) ? 'block' : 'none';
  }
  function setBmCat(id){ bmCat = id; renderBmNav(); renderBmPills(); renderBmContent(); }
  $('#bmPills').addEventListener('click', e => {
    const btn = e.target.closest('[data-bm-id]'); if(!btn) return;
    setBmCat(btn.dataset.bmId);
  });
  $('#bmNav').addEventListener('click', e => {
    const a = e.target.closest('[data-bm]'); if(!a) return;
    e.preventDefault(); setBmCat(a.dataset.bm);
  });
  $('#bmSearch').addEventListener('input', e => {
    bmKw = e.target.value.trim().toLowerCase(); renderBmContent();
  });
  renderBmNav(); renderBmPills(); renderBmContent();

  // ===== 简历模块 =====
  const R = P.resume;
  const iconSvg = {
    phone:'<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.4 2.1L8 9.8a16 16 0 0 0 6.2 6.2l1.2-1.4a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/></svg>',
    mail:'<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="m2 6 10 7 10-7"/></svg>',
    pin:'<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>',
    link:'<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2"><path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/></svg>'
  };
  $('#resumeSheet').innerHTML = `
    <div class="resume-top">
      <div class="avatar">${esc(R.name.slice(0,1).toUpperCase())}</div>
      <div class="resume-id">
        <h3>${esc(R.name)}</h3>
        <p class="resume-role">${esc(R.role)}</p>
        <p class="resume-tagline">${esc(R.tagline)}</p>
      </div>
      <div class="resume-intent">${esc(R.intent)}</div>
    </div>
    <div class="contact-strip">
      ${R.contact.map(c => `<span class="contact-item">${iconSvg[c.icon] || ''}<b>${esc(c.value)}</b>${c.note ? `<span class="mask-tag">${esc(c.note)}</span>` : ''}</span>`).join('')}
    </div>
    <div class="resume-highlights">
      ${R.highlights.map(h => `<div class="hl"><strong>${esc(h.num)}</strong><span>${esc(h.label)}</span></div>`).join('')}
    </div>
    <div class="resume-body">
      <div class="r-sec"><h4 class="r-title">个人简介 <small>PROFILE</small></h4><p class="r-summary">${esc(R.summary)}</p></div>
      <div class="r-sec"><h4 class="r-title">核心技能 <small>SKILLS</small></h4>
        <div class="skill-grid">${R.skills.map(s => `<div class="skill-item">
          <div class="skill-head">${esc(s.group)}<span>${s.level}%</span></div>
          <div class="bar"><i style="width:${s.level}%"></i></div>
          <div class="skill-tags">${s.items.map(i => `<span class="skill-tag">${esc(i)}</span>`).join('')}</div>
        </div>`).join('')}</div>
      </div>
      <div class="r-sec"><h4 class="r-title">工作经历 <small>EXPERIENCE</small></h4>
        <div class="timeline">${R.experience.map(e => `<div class="tl-item">
          <div class="tl-head"><strong>${esc(e.company)} · ${esc(e.role)}</strong><span>${esc(e.period)}</span></div>
          <ul class="tl-points">${e.points.map(p => `<li>${esc(p)}</li>`).join('')}</ul>
        </div>`).join('')}</div>
      </div>
      <div class="r-sec"><h4 class="r-title">项目实践 <small>PROJECTS</small></h4>
        <div class="proj-grid">${R.projects.map(p => `<div class="proj">
          <div class="proj-top"><strong>${esc(p.name)}</strong><span class="proj-tag">${esc(p.tag)}</span></div>
          <p>${esc(p.desc)}</p>
          <div class="skill-tags">${p.stack.map(s => `<span class="skill-tag">${esc(s)}</span>`).join('')}</div>
        </div>`).join('')}</div>
      </div>
      <div class="r-sec"><h4 class="r-title">教育与证书 <small>EDUCATION</small></h4>
        <div class="edu-row"><b>${esc(R.education.school)} · ${esc(R.education.degree)}</b>${R.education.period ? `<span>${esc(R.education.period)}</span>` : ''}</div>
        <div class="cert-list">${R.certs.map(c => `<span class="cert">${esc(c)}</span>`).join('')}</div>
      </div>
    </div>`;
  $('#privacyNote').textContent = R.privacyNote;
  $('#printResume').addEventListener('click', () => window.print());

  // ===== 主题 / 快捷键 / 页脚分类 =====
  function setTheme(t){
    document.documentElement.setAttribute('data-theme', t);
    $('#navTheme').textContent = t === 'dark' ? '☀' : '☾';
    try { localStorage.setItem('home-theme', t); } catch(e){}
    if(window.__redrawParticles) window.__redrawParticles();
  }
  setTheme((() => { try { return localStorage.getItem('home-theme') || 'light'; } catch(e){ return 'light'; } })());
  $('#navTheme').addEventListener('click', () =>
    setTheme(document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark'));

  document.addEventListener('keydown', e => {
    if((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k'){
      e.preventDefault();
      switchView('notes', {focusSearch: true});
    }
  });
  document.querySelectorAll('.footer a[data-cat]').forEach(a => {
    a.addEventListener('click', () => {
      switchView('notes', {keepHash: true});
      setCat(a.dataset.cat);
    });
  });

  const topBtn = $('#topBtn');
  addEventListener('scroll', () => { topBtn.style.display = scrollY > 500 ? 'block' : 'none'; });
  topBtn.addEventListener('click', () => scrollTo({top:0, behavior:'smooth'}));

  // 开机按 URL hash 恢复视图（不滚动）
  const initial = location.hash.replace('#','');
  switchView(views.includes(initial) ? initial : 'home', {keepHash: true});

  // ===== 首页动态粒子特效（Canvas，无外部依赖） =====
  (function particles(){
    const canvas = document.getElementById('particles');
    if(!canvas) return;
    const ctx = canvas.getContext('2d');
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let w = 0, h = 0, dpr = 1, dots = [], raf = 0, running = true;
    const mouse = {x:-9999, y:-9999, active:false};

    function palette(){
      const dark = document.documentElement.getAttribute('data-theme') === 'dark';
      return dark
        ? {dot:['#60a5fa','#38bdf8','#a78bfa'], line:'96,165,250', alpha:.7}
        : {dot:['#2563eb','#0ea5e9','#7c3aed'], line:'37,99,235', alpha:.42};
    }
    function resize(){
      dpr = Math.min(devicePixelRatio || 1, 2);
      w = innerWidth; h = innerHeight;
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.max(30, Math.min(95, Math.floor(w * h / 16000)));
      const pal = palette();
      dots = Array.from({length: count}, (_, i) => ({
        x: Math.random() * w, y: Math.random() * h,
        vx: (Math.random() - .5) * .36, vy: (Math.random() - .5) * .36,
        r: 1.2 + Math.random() * 1.9,
        color: pal.dot[i % pal.dot.length],
        phase: Math.random() * Math.PI * 2
      }));
      draw();
    }
    function draw(){
      const pal = palette();
      ctx.clearRect(0, 0, w, h);
      const dist = Math.min(150, Math.max(105, w / 10));
      for(let i = 0; i < dots.length; i++){
        const a = dots[i];
        for(let j = i + 1; j < dots.length; j++){
          const b = dots[j];
          const dx = a.x - b.x, dy = a.y - b.y;
          const d2 = dx * dx + dy * dy;
          if(d2 < dist * dist){
            const alpha = (1 - Math.sqrt(d2) / dist) * pal.alpha * .38;
            ctx.strokeStyle = `rgba(${pal.line},${alpha.toFixed(3)})`;
            ctx.lineWidth = .8;
            ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
          }
        }
        ctx.fillStyle = a.color;
        ctx.globalAlpha = pal.alpha * (.65 + .35 * Math.sin(a.phase));
        ctx.beginPath(); ctx.arc(a.x, a.y, a.r, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
      }
    }
    function tick(){
      if(!running) return;
      for(const d of dots){
        if(!reduce){
          d.x += d.vx; d.y += d.vy; d.phase += .02;
          if(mouse.active){
            const dx = d.x - mouse.x, dy = d.y - mouse.y;
            const d2 = dx * dx + dy * dy;
            if(d2 < 18000 && d2 > 1){
              const f = (1 - Math.sqrt(d2) / 135) * .28;
              d.x += (dx / Math.sqrt(d2)) * f;
              d.y += (dy / Math.sqrt(d2)) * f;
            }
          }
          if(d.x < -10) d.x = w + 10; else if(d.x > w + 10) d.x = -10;
          if(d.y < -10) d.y = h + 10; else if(d.y > h + 10) d.y = -10;
        }
      }
      draw();
      raf = requestAnimationFrame(tick);
    }
    addEventListener('resize', resize);
    addEventListener('mousemove', e => { mouse.x = e.clientX; mouse.y = e.clientY; mouse.active = true; }, {passive:true});
    addEventListener('mouseout', () => { mouse.active = false; });
    document.addEventListener('visibilitychange', () => {
      running = !document.hidden && !reduce;
      cancelAnimationFrame(raf);
      if(running) tick(); else draw();
    });
    window.__redrawParticles = () => { resize(); };
    resize();
    if(!reduce) tick();
  })();
})();
