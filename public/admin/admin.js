// Farmácia Economize — Painel de gestão
(() => {
  // ================= utilidades =================
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const brl = (c) => 'R$ ' + ((c || 0) / 100).toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const money = (c) => ((c || 0) / 100).toFixed(2).replace('.', ',');
  const num = (n) => Number(n || 0).toLocaleString('pt-BR');
  const dt = (t) => (t ? new Date(t).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—');
  const ymd = (d) => { const z = new Date(d.getTime() - d.getTimezoneOffset() * 60000); return z.toISOString().slice(0, 10); };
  const phoneLink = (p) => { const d = String(p || '').replace(/\D/g, ''); return d ? `https://wa.me/${d.length <= 11 ? '55' + d : d}` : ''; };
  const debounce = (fn, ms = 300) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
  const I = {
    home: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>',
    bag: '<rect x="4" y="7" width="16" height="14" rx="2"/><path d="M9 10V6a3 3 0 0 1 6 0v4"/>',
    box: '<path d="M3 7l9-4 9 4v10l-9 4-9-4z"/><path d="M3 7l9 4 9-4M12 11v10"/>',
    pin: '<path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6 6 0 0 1 3.5 6"/>',
    chat: '<path d="M4 20l1.5-4A8 8 0 1 1 9 19.3z"/>',
    store: '<path d="M4 10v10h16V10"/><path d="M3 10l2-6h14l2 6a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0z"/>',
    key: '<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M17 6l3 3"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-1.8-.3 1.6 1.6 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.6 1.6 0 0 0-1-1.5 1.6 1.6 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0 .3-1.8 1.6 1.6 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.6 1.6 0 0 0 1.5-1 1.6 1.6 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 1.8.3H9a1.6 1.6 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 1 1.5 1.6 1.6 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.8V9a1.6 1.6 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.6 1.6 0 0 0-1.5 1z"/>',
    plug: '<path d="M9 2v6M15 2v6M6 8h12v4a6 6 0 0 1-12 0zM12 18v4"/>',
    shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>', menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    plus: '<path d="M12 5v14M5 12h14"/>', down: '<path d="M12 4v12m-5-5 5 5 5-5M5 20h14"/>', up: '<path d="M12 20V8m-5 5 5-5 5 5M5 4h14"/>',
    print: '<path d="M6 9V3h12v6M6 18H4v-7h16v7h-2M6 14h12v7H6z"/>', send: '<path d="M21 3 10 14M21 3l-7 18-4-7-7-4z"/>',
    wa: '<path d="M4 20l1.3-3.9A8 8 0 1 1 8 19z"/><path d="M9 9.5c.5 2 2.5 4 4.5 4.5l1-1 2 1-.5 1.5c-3 .5-7.5-4-7-7L10.5 8l1 2z"/>',
    refresh: '<path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7"/>', img: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="m21 17-5-5-9 8"/>',
  };
  const ic = (n) => `<svg class="ic" viewBox="0 0 24 24">${I[n] || ''}</svg>`;

  async function api(url, body) {
    const r = await fetch('/api/admin' + url, body === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const data = await r.json().catch(() => ({}));
    if (r.status === 401 && !url.startsWith('/entrar') && !url.startsWith('/setup')) { S.user = null; render(); }
    if (!r.ok) throw Object.assign(new Error(data.error || 'Algo deu errado.'), { status: r.status });
    return data;
  }
  let toastT;
  function toast(msg, bad) { const t = $('#toast'); t.textContent = msg; t.className = 'toast on' + (bad ? ' bad' : ''); clearTimeout(toastT); toastT = setTimeout(() => (t.className = 'toast'), 2800); }
  const fail = (e) => toast(e.message, true);
  function loadScript(src) { return new Promise((ok, no) => { if ($(`script[src="${src}"]`)) return ok(); const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.appendChild(s); }); }
  function loadCss(href) { if (!$(`link[href="${href}"]`)) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = href; document.head.appendChild(l); } }
  const LEAFLET = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js';
  const LEAFLET_CSS = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css';
  const XLSX_JS = 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';
  const CITY_CENTER = [-13.0719, -55.9192];

  // ================= estado / navegação =================
  const S = { user: null, setup: false, setupKey: false, view: 'painel', counts: { pedidos_novos: 0, conversas: 0 }, timers: [] };
  const VIEWS = [
    ['painel', 'Painel', 'home', 'dashboard'], ['pedidos', 'Pedidos', 'bag', 'pedidos'], ['produtos', 'Produtos', 'box', 'produtos'],
    ['bairros', 'Bairros e entrega', 'pin', 'bairros'], ['clientes', 'Clientes', 'users', 'clientes'], ['atendimento', 'Atendimento', 'chat', 'atendimento'],
    ['lojas', 'Lojas', 'store', 'lojas'], ['usuarios', 'Usuários', 'shield', 'usuarios'], ['config', 'Configurações', 'gear', 'config'], ['integracao', 'Integração / Alpha7', 'plug', 'integracao'],
  ];
  const allowed = () => VIEWS.filter((v) => S.user && S.user.can.includes(v[3]));
  function clearTimers() { S.timers.forEach(clearInterval); S.timers = []; }
  function every(fn, ms) { S.timers.push(setInterval(fn, ms)); }
  window.addEventListener('hashchange', () => { const v = location.hash.replace('#/', ''); if (v && v !== S.view) { S.view = v; render(); } });

  // ================= início =================
  async function boot() {
    try {
      const st = await fetch('/api/admin/estado').then((r) => r.json());
      S.setup = st.setup_needed; S.setupKey = st.setup_key_configured; S.user = st.user;
    } catch { S.user = null; }
    const v = location.hash.replace('#/', '');
    if (v) S.view = v;
    render();
    setInterval(refreshCounts, 15000);
  }

  function render() {
    clearTimers();
    closeDrawer();
    const app = $('#app');
    if (!S.user) return S.setup ? renderSetup(app) : renderLogin(app);
    const views = allowed();
    if (!views.some((v) => v[0] === S.view)) S.view = views[0][0];
    if (location.hash !== '#/' + S.view) history.replaceState(null, '', '#/' + S.view);
    const title = views.find((v) => v[0] === S.view)[1];
    app.innerHTML = `<div class="shell">
      <aside class="side" id="side">
        <div class="side-logo"><img src="/img/marca/economize.png" alt="Farmácia Economize"></div>
        <nav>${views.map(([k, t, i]) => `<a class="nav-i ${k === S.view ? 'on' : ''}" href="#/${k}">${ic(i)}${t}${k === 'pedidos' ? '<span class="cnt" id="cnt-pedidos" hidden></span>' : ''}${k === 'atendimento' ? '<span class="cnt" id="cnt-chat" hidden></span>' : ''}</a>`).join('')}</nav>
        <div class="side-foot"><b>${esc(S.user.name)}</b>${esc(S.user.role_label)}
          <div class="row"><button id="my-pass">Minha senha</button><a href="/" target="_blank">Ver site</a><button id="logout">Sair</button></div></div>
      </aside>
      <main class="main"><div class="top"><button class="menu-btn" id="menu">${ic('menu')}</button><h1>${esc(title)}</h1><div id="top-actions" style="display:flex;gap:8px;flex-wrap:wrap"></div></div><div class="content" id="view"></div></main>
    </div>`;
    $('#logout').onclick = async () => { await api('/sair', {}).catch(() => {}); S.user = null; render(); };
    $('#my-pass').onclick = myPassword;
    $('#menu').onclick = () => $('#side').classList.toggle('open');
    $$('.nav-i').forEach((a) => a.addEventListener('click', () => $('#side').classList.remove('open')));
    updateCounts();
    const fn = { painel: viewPainel, pedidos: viewPedidos, produtos: viewProdutos, bairros: viewBairros, clientes: viewClientes, atendimento: viewAtendimento, lojas: viewLojas, usuarios: viewUsuarios, config: viewConfig, integracao: viewIntegracao }[S.view];
    fn($('#view'), $('#top-actions'));
  }

  function renderLogin(app) {
    app.innerHTML = `<div class="auth"><form class="auth-box" id="f">
      <img src="/img/marca/economize.png" alt=""><h1>Painel de gestão</h1><p>Entre com seu usuário da equipe.</p>
      <label class="field"><span>Usuário</span><input class="input" name="u" autocomplete="username" required autofocus></label>
      <label class="field"><span>Senha</span><input class="input" name="p" type="password" autocomplete="current-password" required></label>
      <p class="err" id="e"></p><button class="btn block">Entrar</button></form></div>`;
    $('#f').onsubmit = async (e) => {
      e.preventDefault();
      try { S.user = (await api('/entrar', { username: e.target.u.value, password: e.target.p.value })).user; render(); }
      catch (err) { $('#e').textContent = err.message; }
    };
  }
  function renderSetup(app) {
    app.innerHTML = `<div class="auth"><form class="auth-box" id="f">
      <img src="/img/marca/economize.png" alt=""><h1>Primeiro acesso</h1><p>Crie a conta do dono. Depois você cadastra os funcionários.</p>
      ${S.setupKey ? '' : '<div class="note warn">Defina a variável ADMIN_PASSWORD no Railway para liberar o primeiro acesso.</div>'}
      <label class="field"><span>Senha de configuração</span><input class="input" name="k" type="password" required><small>É o valor da variável ADMIN_PASSWORD que você criou no Railway.</small></label>
      <label class="field"><span>Seu nome</span><input class="input" name="n" required></label>
      <label class="field"><span>Usuário para entrar</span><input class="input" name="u" required placeholder="ex.: joatan" autocomplete="username"></label>
      <label class="field"><span>Nova senha (mín. 8 caracteres)</span><input class="input" name="p" type="password" minlength="8" required autocomplete="new-password"></label>
      <p class="err" id="e"></p><button class="btn block">Criar conta e entrar</button></form></div>`;
    $('#f').onsubmit = async (e) => {
      e.preventDefault(); const f = e.target;
      try { S.user = (await api('/setup', { key: f.k.value, name: f.n.value, username: f.u.value, password: f.p.value })).user; S.setup = false; render(); toast('Conta criada!'); }
      catch (err) { $('#e').textContent = err.message; }
    };
  }
  function myPassword() {
    drawer('Minha senha', `<form id="f"><label class="field"><span>Senha atual</span><input class="input" type="password" name="a" required></label>
      <label class="field"><span>Nova senha (mín. 8)</span><input class="input" type="password" name="n" minlength="8" required></label>
      <p class="err" id="e"></p><button class="btn">Trocar senha</button></form>`);
    $('#f').onsubmit = async (e) => { e.preventDefault(); try { await api('/eu/senha', { atual: e.target.a.value, nova: e.target.n.value }); toast('Senha alterada'); closeDrawer(); } catch (err) { $('#e').textContent = err.message; } };
  }

  // contadores (pedidos novos / conversas) + aviso sonoro
  let lastNovos = null;
  async function refreshCounts() {
    if (!S.user) return;
    try {
      S.counts = await api('/contadores');
      if (lastNovos !== null && S.counts.pedidos_novos > lastNovos) { beep(); toast('Novo pedido recebido!'); if (S.view === 'pedidos' && S.reloadPedidos) S.reloadPedidos(); }
      lastNovos = S.counts.pedidos_novos;
      updateCounts();
    } catch {}
  }
  function updateCounts() {
    const p = $('#cnt-pedidos'), c = $('#cnt-chat');
    if (p) { p.hidden = !S.counts.pedidos_novos; p.textContent = S.counts.pedidos_novos; }
    if (c) { c.hidden = !S.counts.conversas; c.textContent = S.counts.conversas; }
    const n = S.counts.pedidos_novos + S.counts.conversas;
    document.title = (n ? `(${n}) ` : '') + 'Gestão · Farmácia Economize';
  }
  function beep() {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      [0, 0.18].forEach((d) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = 880; o.connect(g); g.connect(ctx.destination); g.gain.setValueAtTime(0.15, ctx.currentTime + d); g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + d + 0.15); o.start(ctx.currentTime + d); o.stop(ctx.currentTime + d + 0.16); });
    } catch {}
  }

  // gaveta lateral
  function drawer(title, html, actions = '') {
    closeDrawer();
    const d = document.createElement('div');
    d.className = 'drawer-bg'; d.id = 'drawer';
    d.innerHTML = `<div class="drawer"><div class="drawer-head"><h2>${title}</h2>${actions}<button class="x" id="dx">${ic('x')}</button></div><div class="drawer-body" id="dbody">${html}</div></div>`;
    document.body.appendChild(d);
    $('#dx').onclick = closeDrawer;
    d.addEventListener('mousedown', (e) => { if (e.target === d) closeDrawer(); });
    return $('#dbody');
  }
  function closeDrawer() { const d = $('#drawer'); if (d) d.remove(); }
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeDrawer(); });

  // período
  const PERIODS = [['hoje', 'Hoje'], ['7', '7 dias'], ['30', '30 dias'], ['mes', 'Este mês'], ['mes_ant', 'Mês passado'], ['custom', 'Personalizado']];
  S.period = { key: '30', de: '', ate: '' };
  function periodRange(p) {
    const t = new Date(); t.setHours(0, 0, 0, 0);
    if (p.key === 'hoje') return [ymd(t), ymd(t)];
    if (p.key === '7' || p.key === '30') { const d = new Date(t); d.setDate(d.getDate() - (+p.key - 1)); return [ymd(d), ymd(t)]; }
    if (p.key === 'mes') return [ymd(new Date(t.getFullYear(), t.getMonth(), 1)), ymd(t)];
    if (p.key === 'mes_ant') return [ymd(new Date(t.getFullYear(), t.getMonth() - 1, 1)), ymd(new Date(t.getFullYear(), t.getMonth(), 0))];
    return [p.de || ymd(t), p.ate || ymd(t)];
  }
  function periodPicker(onChange) {
    const [de, ate] = periodRange(S.period);
    return { html: `<select class="select" id="per">${PERIODS.map(([k, t]) => `<option value="${k}" ${k === S.period.key ? 'selected' : ''}>${t}</option>`).join('')}</select>
      <span id="per-c" ${S.period.key === 'custom' ? '' : 'hidden'}><input type="date" class="input" id="per-de" value="${de}"> a <input type="date" class="input" id="per-ate" value="${ate}"></span>`,
      bind: () => {
        $('#per').onchange = (e) => { S.period.key = e.target.value; $('#per-c').hidden = S.period.key !== 'custom'; if (S.period.key === 'custom') { const [a, b] = periodRange({ key: '30' }); S.period.de = a; S.period.ate = b; $('#per-de').value = a; $('#per-ate').value = b; } onChange(); };
        $('#per-de').onchange = (e) => { S.period.de = e.target.value; onChange(); };
        $('#per-ate').onchange = (e) => { S.period.ate = e.target.value; onChange(); };
      } };
  }
  const qs = (o) => '?' + Object.entries(o).filter(([, v]) => v !== '' && v !== undefined && v !== null).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&');

  // ================= gráficos =================
  function barChart(points, { h = 220, money: isMoney = true } = {}) {
    if (!points.length) return '<div class="empty">Sem vendas no período.</div>';
    const W = 760, H = h, pad = { l: 56, r: 10, t: 12, b: 28 };
    const max = Math.max(...points.map((p) => p.v), 1);
    const nice = (() => { const e = Math.pow(10, Math.floor(Math.log10(max))); const m = max / e; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * e; })();
    const iw = W - pad.l - pad.r, ih = H - pad.t - pad.b, bw = iw / points.length;
    const fmt = (v) => (isMoney ? (v >= 100000 ? 'R$' + Math.round(v / 100000) + 'k' : 'R$' + Math.round(v / 100)) : num(v));
    let g = '';
    for (let i = 0; i <= 4; i++) { const y = pad.t + ih - (ih * i) / 4; g += `<line x1="${pad.l}" x2="${W - pad.r}" y1="${y}" y2="${y}" stroke="#edf0f4"/><text x="${pad.l - 6}" y="${y + 4}" text-anchor="end" font-size="11" fill="#8a93a3">${fmt((nice * i) / 4)}</text>`; }
    const step = Math.ceil(points.length / 12);
    points.forEach((p, i) => {
      const bh = (p.v / nice) * ih, x = pad.l + i * bw + bw * 0.15, y = pad.t + ih - bh;
      g += `<rect x="${x}" y="${y}" width="${Math.max(1, bw * 0.7)}" height="${Math.max(0, bh)}" rx="2" fill="#2a5bb0"><title>${esc(p.label)}: ${isMoney ? brl(p.v) : num(p.v)}${p.extra ? ' · ' + esc(p.extra) : ''}</title></rect>`;
      if (i % step === 0) g += `<text x="${pad.l + i * bw + bw / 2}" y="${H - 8}" text-anchor="middle" font-size="11" fill="#8a93a3">${esc(p.short || p.label)}</text>`;
    });
    return `<svg class="chart" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" style="height:${h}px">${g}</svg>`;
  }
  function hbars(rows, { value, label, sub }) {
    if (!rows.length) return '<div class="empty">Sem dados no período.</div>';
    const max = Math.max(...rows.map(value), 1);
    return `<div class="hbar">${rows.map((r) => `<div class="lbl"><span>${esc(label(r))}</span><span class="muted small">${sub ? esc(sub(r)) : ''}</span></div><b class="right">${brl(value(r))}</b><div class="track"><i style="width:${(value(r) / max) * 100}%"></i></div>`).join('')}</div>`;
  }
  function delta(cur, prev) {
    if (!prev) return cur ? '<span class="delta green">novo</span>' : '<span class="delta muted">—</span>';
    const d = ((cur - prev) / prev) * 100;
    return `<span class="delta ${d >= 0 ? 'green' : 'red'}">${d >= 0 ? '▲' : '▼'} ${Math.abs(d).toFixed(0)}% vs. período anterior</span>`;
  }

  // ================= PAINEL =================
  async function viewPainel(v, top) {
    const pp = periodPicker(load);
    top.innerHTML = pp.html; pp.bind();
    v.innerHTML = '<div class="empty">Carregando…</div>';
    async function load() {
      const [de, ate] = periodRange(S.period);
      let d;
      try { d = await api('/resumo' + qs({ de, ate })); } catch (e) { v.innerHTML = `<div class="empty">${esc(e.message)}</div>`; return; }
      const a = d.atual, b = d.anterior;
      // dias completos do período
      const map = Object.fromEntries(d.por_dia.map((x) => [x.dia, x]));
      const days = []; for (let t = new Date(de + 'T12:00:00'); ymd(t) <= ate; t.setDate(t.getDate() + 1)) days.push(ymd(t));
      const pts = days.map((k) => ({ label: k.split('-').reverse().join('/'), short: k.slice(8, 10) + '/' + k.slice(5, 7), v: map[k]?.faturamento || 0, extra: (map[k]?.pedidos || 0) + ' pedido(s)' }));
      const hours = Array.from({ length: 24 }, (_, h) => { const x = d.por_hora.find((y) => y.hora === h); return { label: h + 'h', short: h + 'h', v: x ? x.pedidos : 0 }; });
      const margem = d.margem ? Math.round((1 - d.margem.custo / d.margem.vendas_com_custo) * 100) : null;
      v.innerHTML = `
        <div class="grid g4" style="margin-bottom:14px">
          <div class="kpi"><small>Faturamento</small><b>${brl(a.faturamento)}</b>${delta(a.faturamento, b.faturamento)}</div>
          <div class="kpi"><small>Vendas</small><b>${num(a.pedidos)}</b>${delta(a.pedidos, b.pedidos)}</div>
          <div class="kpi"><small>Ticket médio</small><b>${brl(a.ticket)}</b>${delta(a.ticket, b.ticket)}</div>
          <div class="kpi"><small>Já recebido</small><b>${brl(a.recebido)}</b><span class="delta muted">${a.faturamento ? Math.round((a.recebido / a.faturamento) * 100) : 0}% do faturamento</span></div>
          <div class="kpi"><small>Taxas de entrega</small><b>${brl(a.entregas)}</b><span class="delta muted">produtos: ${brl(a.produtos)}</span></div>
          <div class="kpi"><small>Novos clientes</small><b>${num(d.novos_clientes)}</b><span class="delta muted">primeira compra no período</span></div>
          <div class="kpi"><small>Cancelados</small><b>${num(d.cancelados.n)}</b><span class="delta muted">${brl(d.cancelados.v)} perdidos</span></div>
          <div class="kpi"><small>Margem bruta</small><b>${margem === null ? '—' : margem + '%'}</b><span class="delta muted">${margem === null ? 'cadastre o custo dos produtos' : 'nos produtos com custo'}</span></div>
        </div>
        <div class="grid g-2-1" style="margin-bottom:14px">
          <div class="card"><h3>Faturamento por dia</h3>${barChart(pts)}</div>
          <div class="card"><h3>Pedidos em aberto <a href="#/pedidos" class="small">ver pedidos</a></h3>
            ${d.pendentes.length ? `<div class="hbar">${d.pendentes.map((p) => `<div class="lbl"><span><span class="pill ${p.status}">${esc(p.label)}</span></span></div><b class="right">${p.n}</b>`).join('')}</div>` : '<div class="empty">Nenhum pedido em aberto.</div>'}
            <h3 style="margin-top:18px">Estoque baixo <a href="#/produtos" class="small">produtos</a></h3>
            ${d.estoque_baixo.length ? `<div class="hbar">${d.estoque_baixo.map((p) => `<div class="lbl"><span>${esc(p.name)}</span></div><b class="right ${p.stock <= 0 ? 'red' : 'amber'}">${p.stock <= 0 ? 'esgotado' : p.stock + ' un.'}</b>`).join('')}</div>` : '<div class="empty">Tudo em ordem.</div>'}
          </div>
        </div>
        <div class="grid g2" style="margin-bottom:14px">
          <div class="card"><h3>Vendas por bairro <a href="#/bairros" class="small">ver no mapa</a></h3>${hbars(d.por_bairro, { value: (r) => r.faturamento, label: (r) => r.bairro, sub: (r) => r.pedidos + ' pedido(s)' })}</div>
          <div class="card"><h3>Mapa de vendas</h3><div class="map" id="dash-map"></div><p class="muted small" style="margin:8px 0 0">O tamanho do círculo mostra o faturamento de cada bairro. Posicione os bairros em <a href="#/bairros">Bairros e entrega</a>.</p></div>
        </div>
        <div class="grid g3" style="margin-bottom:14px">
          <div class="card"><h3>Produtos mais vendidos</h3>${d.top_produtos.length ? `<table><tbody>${d.top_produtos.map((p, i) => `<tr><td class="muted">${i + 1}</td><td>${esc(p.name)}</td><td class="num muted">${p.qtd} un.</td><td class="num"><b>${brl(p.faturamento)}</b></td></tr>`).join('')}</tbody></table>` : '<div class="empty">Sem vendas.</div>'}</div>
          <div class="card"><h3>Formas de pagamento</h3>${hbars(d.por_pagamento, { value: (r) => r.faturamento, label: (r) => r.label, sub: (r) => r.pedidos + ' pedido(s)' })}</div>
          <div class="card"><h3>Lojas e entregas</h3>${hbars(d.por_loja, { value: (r) => r.faturamento, label: (r) => (r.fulfillment === 'entrega' ? 'Entregas (sai de ' + r.loja.split(' · ')[0] + ')' : 'Retirada · ' + r.loja.split(' · ')[0]), sub: (r) => r.pedidos + ' pedido(s)' })}</div>
        </div>
        <div class="card"><h3>Pedidos por horário do dia</h3>${barChart(hours, { h: 160, money: false })}</div>`;
      salesMap('dash-map', d.por_bairro);
    }
    load();
  }

  async function salesMap(elId, porBairro) {
    try { loadCss(LEAFLET_CSS); await loadScript(LEAFLET); } catch { const el = $('#' + elId); if (el) el.innerHTML = '<div class="empty">Mapa indisponível.</div>'; return; }
    const el = $('#' + elId); if (!el) return;
    const hoods = await api('/bairros');
    const m = L.map(el, { scrollWheelZoom: false }).setView(CITY_CENTER, 13);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18, attribution: '© OpenStreetMap' }).addTo(m);
    const byId = Object.fromEntries((porBairro || []).filter((x) => x.neighborhood_id).map((x) => [x.neighborhood_id, x]));
    const max = Math.max(1, ...Object.values(byId).map((x) => x.faturamento));
    const pts = [];
    hoods.filter((h) => h.lat && h.lng).forEach((h) => {
      const s = byId[h.id];
      const r = s ? 8 + Math.sqrt(s.faturamento / max) * 32 : 5;
      L.circleMarker([h.lat, h.lng], { radius: r, color: s ? '#ce142a' : '#8a93a3', weight: 1.5, fillOpacity: s ? 0.35 : 0.15 })
        .bindTooltip(`<b>${esc(h.name)}</b><br>${s ? `${brl(s.faturamento)} · ${s.pedidos} pedido(s)` : 'sem vendas no período'}`).addTo(m);
      pts.push([h.lat, h.lng]);
    });
    if (pts.length > 1) m.fitBounds(pts, { padding: [20, 20], maxZoom: 14 });
    setTimeout(() => m.invalidateSize(), 200);
  }

  // ================= PEDIDOS =================
  const ST = { aguardando_pagamento: 'Aguardando pagamento', novo: 'Novo', confirmado: 'Confirmado', separando: 'Separando', pronto: 'Pronto para retirada', saiu_entrega: 'Saiu para entrega', concluido: 'Concluído', cancelado: 'Cancelado' };
  const PS = { pendente: 'Pendente', pago: 'Pago', recusado: 'Recusado', estornado: 'Estornado' };
  S.pf = { status: 'abertos', q: '', tipo: '', bairro: '', pagina: 1 };
  async function viewPedidos(v, top) {
    const pp = periodPicker(() => { S.pf.pagina = 1; load(); });
    top.innerHTML = pp.html + `<button class="btn light" id="csv">${ic('down')}Exportar</button>`;
    pp.bind();
    let hoods = [];
    try { hoods = await api('/bairros'); } catch {}
    v.innerHTML = `
      <div class="tabs" id="st-tabs">${[['abertos', 'Em aberto'], ['novo', 'Novos'], ['aguardando_pagamento', 'Aguardando pagamento'], ['concluido', 'Concluídos'], ['cancelado', 'Cancelados'], ['', 'Todos']].map(([k, t]) => `<button data-st="${k}" class="${S.pf.status === k ? 'on' : ''}">${t}${k === 'novo' ? '<span class="cnt" id="tab-novos" hidden></span>' : ''}</button>`).join('')}</div>
      <div class="bar">
        <input class="input grow" id="q" placeholder="Buscar por pedido, nome ou telefone" value="${esc(S.pf.q)}">
        <select class="select" id="tipo"><option value="">Retirada e entrega</option><option value="retirada" ${S.pf.tipo === 'retirada' ? 'selected' : ''}>Só retirada</option><option value="entrega" ${S.pf.tipo === 'entrega' ? 'selected' : ''}>Só entrega</option></select>
        <select class="select" id="bairro"><option value="">Todos os bairros</option>${hoods.map((h) => `<option value="${h.id}" ${String(S.pf.bairro) === String(h.id) ? 'selected' : ''}>${esc(h.name)}</option>`).join('')}</select>
      </div>
      <div id="list"><div class="empty">Carregando…</div></div>`;
    $$('#st-tabs button').forEach((b) => (b.onclick = () => { S.pf.status = b.dataset.st; S.pf.pagina = 1; $$('#st-tabs button').forEach((x) => x.classList.toggle('on', x === b)); load(); }));
    $('#q').oninput = debounce((e) => { S.pf.q = e.target.value; S.pf.pagina = 1; load(); });
    $('#tipo').onchange = (e) => { S.pf.tipo = e.target.value; load(); };
    $('#bairro').onchange = (e) => { S.pf.bairro = e.target.value; load(); };
    const params = () => { const [de, ate] = periodRange(S.period); return { de, ate, status: S.pf.status, q: S.pf.q, tipo: S.pf.tipo, bairro: S.pf.bairro, pagina: S.pf.pagina }; };
    $('#csv').onclick = () => { const p = params(); delete p.pagina; location.href = '/api/admin/pedidos.csv' + qs(p); };
    async function load() {
      let d;
      try { d = await api('/pedidos' + qs(params())); } catch (e) { $('#list').innerHTML = `<div class="empty">${esc(e.message)}</div>`; return; }
      const tn = $('#tab-novos'); if (tn) { tn.hidden = !d.novos; tn.textContent = d.novos; }
      $('#list').innerHTML = d.pedidos.length ? `
        <div class="table-wrap"><table><thead><tr><th>Pedido</th><th>Data</th><th>Cliente</th><th>Receber</th><th>Pagamento</th><th>Status</th><th class="num">Total</th></tr></thead>
        <tbody>${d.pedidos.map((o) => `<tr class="click" data-code="${esc(o.code)}">
          <td><b>${esc(o.code)}</b></td><td class="nowrap muted">${dt(o.created)}</td>
          <td>${esc(o.customer_name)}<div class="muted small">${esc(o.customer_phone)}</div></td>
          <td>${o.fulfillment === 'entrega' ? `Entrega<div class="muted small">${esc(o.neighborhood_name)}</div>` : `Retirada<div class="muted small">${esc((o.store_name || '').split(' · ')[0])}</div>`}</td>
          <td>${esc(o.payment_label)}<div><span class="pill ${o.payment_status}">${esc(o.payment_status_label)}</span></div></td>
          <td><span class="pill ${o.status}">${esc(o.status_label)}</span></td><td class="num"><b>${brl(o.total)}</b></td></tr>`).join('')}</tbody></table></div>
        <div class="pager"><span class="muted">${num(d.total)} pedido(s) · vendas ${brl(d.soma)}</span>
          <button class="btn light sm" id="pv" ${d.pagina <= 1 ? 'disabled' : ''}>Anterior</button><span>${d.pagina}/${d.paginas}</span><button class="btn light sm" id="pn" ${d.pagina >= d.paginas ? 'disabled' : ''}>Próxima</button></div>`
        : '<div class="table-wrap"><div class="empty">Nenhum pedido encontrado com esses filtros.</div></div>';
      $$('#list tr[data-code]').forEach((tr) => (tr.onclick = () => openOrder(tr.dataset.code, load)));
      const pv = $('#pv'), pn = $('#pn');
      if (pv) pv.onclick = () => { S.pf.pagina--; load(); };
      if (pn) pn.onclick = () => { S.pf.pagina++; load(); };
    }
    S.reloadPedidos = load;
    load();
    every(() => { if (!$('#drawer')) load(); }, 20000);
  }

  const NEXT = {
    retirada: { novo: 'confirmado', confirmado: 'separando', separando: 'pronto', pronto: 'concluido' },
    entrega: { novo: 'confirmado', confirmado: 'separando', separando: 'saiu_entrega', saiu_entrega: 'concluido' },
  };
  async function openOrder(code, after) {
    const body = drawer('Pedido ' + esc(code), '<div class="empty">Carregando…</div>', `<button class="btn light sm" onclick="window.print()">${ic('print')}Imprimir</button>`);
    let o;
    try { o = await api('/pedidos/' + encodeURIComponent(code)); } catch (e) { body.innerHTML = `<div class="empty">${esc(e.message)}</div>`; return; }
    const next = NEXT[o.fulfillment][o.status];
    const wa = phoneLink(o.customer_phone);
    const msg = encodeURIComponent(`Olá, ${o.customer_name.split(' ')[0]}! Aqui é da Farmácia Economize sobre o pedido ${o.code}: `);
    body.innerHTML = `
      <div class="actions">
        ${next ? `<button class="btn green" data-set="${next}">Marcar como: ${ST[next]}</button>` : ''}
        ${o.status === 'aguardando_pagamento' ? `<button class="btn light" id="verify">${ic('refresh')}Verificar pagamento</button>` : ''}
        ${o.payment_status !== 'pago' && o.status !== 'cancelado' ? `<button class="btn light" id="paid">Marcar como pago</button>` : ''}
        ${!['cancelado', 'concluido'].includes(o.status) ? `<button class="btn light red-t" id="cancel" style="color:var(--red)">Cancelar pedido</button>` : ''}
        ${wa ? `<a class="btn light" href="${wa}?text=${msg}" target="_blank" rel="noopener">${ic('wa')}WhatsApp</a>` : ''}
      </div>
      <dl class="kv">
        <dt>Status</dt><dd><span class="pill ${o.status}">${esc(o.status_label)}</span></dd>
        <dt>Feito em</dt><dd>${dt(o.created)}</dd>
        <dt>Cliente</dt><dd>${esc(o.customer_name)} <span class="muted">· ${o.customer_orders} compra(s)</span></dd>
        <dt>Telefone</dt><dd>${esc(o.customer_phone)}</dd>
        <dt>${o.fulfillment === 'entrega' ? 'Entrega' : 'Retirada'}</dt><dd>${o.fulfillment === 'entrega' ? `${esc(o.neighborhood_name)}<br><span style="font-weight:400">${esc(o.address)}</span>` : esc(o.store_name)}</dd>
        <dt>Pagamento</dt><dd>${esc(o.payment_label)} · <span class="pill ${o.payment_status}">${esc(o.payment_status_label)}</span>${o.change_for ? `<br><span style="font-weight:400">Troco para ${brl(o.change_for)} (devolver ${brl(o.change_for - o.total)})</span>` : ''}</dd>
        ${o.notes ? `<dt>Observação</dt><dd style="font-weight:400">${esc(o.notes)}</dd>` : ''}
        ${o.cancel_reason ? `<dt>Motivo</dt><dd class="red">${esc(o.cancel_reason)}</dd>` : ''}
      </dl>
      <div class="items">${o.items.map((i) => `<div><span>${i.qty}× ${esc(i.name)} <span class="muted">${esc(i.size || '')} · ${esc(i.sku)}</span></span><b>${brl(i.price * i.qty)}</b></div>`).join('')}
        <div><span>Produtos</span><span>${brl(o.subtotal)}</span></div>${o.delivery_fee ? `<div><span>Taxa de entrega</span><span>${brl(o.delivery_fee)}</span></div>` : ''}
        <div class="tot"><span>Total</span><span>${brl(o.total)}</span></div></div>
      <h3 style="font-size:14px;margin:0 0 6px">Histórico</h3>
      <div class="timeline" id="tl">${o.events.map((e) => `<div><b>${esc(e.text)}</b><div class="muted small">${dt(e.at)} · ${esc(e.user_name)}</div></div>`).join('')}</div>
      <form class="row no-print" id="note" style="align-items:center"><input class="input" name="t" placeholder="Adicionar observação interna"><button class="btn light" style="flex:none">Salvar</button></form>
      ${!['cancelado', 'concluido'].includes(o.status) ? `<div class="no-print" style="margin-top:14px"><span class="muted small">Mudar status manualmente:</span>
        <select class="select" id="st-manual" style="margin-left:6px">${Object.entries(ST).filter(([k]) => k !== 'cancelado').map(([k, t]) => `<option value="${k}" ${k === o.status ? 'selected' : ''}>${t}</option>`).join('')}</select></div>` : ''}`;
    const refresh = () => { openOrder(code, after); after && after(); refreshCounts(); };
    const set = async (status, motivo) => { try { await api(`/pedidos/${encodeURIComponent(code)}/status`, { status, motivo }); toast('Pedido atualizado'); refresh(); } catch (e) { fail(e); } };
    $$('[data-set]', body).forEach((b) => (b.onclick = () => set(b.dataset.set)));
    const sm = $('#st-manual'); if (sm) sm.onchange = () => set(sm.value);
    const c = $('#cancel'); if (c) c.onclick = () => { const m = prompt('Motivo do cancelamento (o estoque volta automaticamente):'); if (m !== null) set('cancelado', m); };
    const p = $('#paid'); if (p) p.onclick = async () => { try { await api(`/pedidos/${encodeURIComponent(code)}/pagamento`, { payment_status: 'pago' }); toast('Pagamento registrado'); refresh(); } catch (e) { fail(e); } };
    const vf = $('#verify'); if (vf) vf.onclick = async () => { try { await api(`/pedidos/${encodeURIComponent(code)}/verificar-pagamento`, {}); refresh(); } catch (e) { fail(e); } };
    $('#note').onsubmit = async (e) => { e.preventDefault(); const t = e.target.t.value.trim(); if (!t) return; try { await api(`/pedidos/${encodeURIComponent(code)}/nota`, { text: t }); refresh(); } catch (err) { fail(err); } };
  }

  // ================= PRODUTOS =================
  S.prf = { q: '', categoria: '', filtro: '', ordem: 'nome', pagina: 1 };
  let selected = new Set();
  async function viewProdutos(v, top) {
    top.innerHTML = `<button class="btn light" id="imp">${ic('up')}Importar planilha</button><a class="btn light" href="/api/admin/produtos.csv">${ic('down')}Exportar</a><button class="btn" id="new">${ic('plus')}Novo produto</button>`;
    $('#imp').onclick = () => importDrawer(load);
    $('#new').onclick = () => productDrawer(null, load);
    v.innerHTML = `<div class="bar">
        <input class="input grow" id="q" placeholder="Buscar por nome, código ou EAN" value="${esc(S.prf.q)}">
        <select class="select" id="cat"><option value="">Todas as categorias</option></select>
        <select class="select" id="fil">${[['', 'Todos'], ['ativos', 'Ativos no site'], ['inativos', 'Inativos'], ['sem_estoque', 'Sem estoque'], ['estoque_baixo', 'Estoque baixo'], ['sem_foto', 'Sem foto'], ['destaque', 'Em destaque']].map(([k, t]) => `<option value="${k}" ${S.prf.filtro === k ? 'selected' : ''}>${t}</option>`).join('')}</select>
        <select class="select" id="ord">${[['nome', 'Ordem: nome'], ['preco', 'Maior preço'], ['estoque', 'Menor estoque'], ['atualizado', 'Atualizados']].map(([k, t]) => `<option value="${k}" ${S.prf.ordem === k ? 'selected' : ''}>${t}</option>`).join('')}</select>
      </div><div id="selbar"></div><div id="list"><div class="empty">Carregando…</div></div>`;
    $('#q').oninput = debounce((e) => { S.prf.q = e.target.value; S.prf.pagina = 1; load(); });
    $('#cat').onchange = (e) => { S.prf.categoria = e.target.value; S.prf.pagina = 1; load(); };
    $('#fil').onchange = (e) => { S.prf.filtro = e.target.value; S.prf.pagina = 1; load(); };
    $('#ord').onchange = (e) => { S.prf.ordem = e.target.value; load(); };
    let last = null;
    function selBar() {
      const n = selected.size;
      $('#selbar').innerHTML = n ? `<div class="selbar"><b>${n} selecionado(s)</b>
        <button class="btn light sm" data-b="percentual">Reajustar preço %</button><button class="btn light sm" data-b="promocao">Colocar em promoção</button>
        <button class="btn light sm" data-b="tirar_promocao">Tirar promoção</button><button class="btn light sm" data-b="ativar1">Ativar</button>
        <button class="btn light sm" data-b="ativar0">Desativar</button><button class="btn light sm" data-b="destaque1">Destacar</button><button class="btn light sm" data-b="destaque0">Tirar destaque</button>
        <button class="btn light sm" data-b="limpar">Limpar seleção</button></div>` : '';
      $$('[data-b]').forEach((b) => (b.onclick = async () => {
        const k = b.dataset.b;
        if (k === 'limpar') { selected.clear(); selBar(); render2(); return; }
        let modo = k, valor = 1;
        if (k === 'percentual') { const x = prompt('Reajuste em % (use negativo para baixar, ex.: 10 ou -5):'); if (x === null) return; valor = x; }
        else if (k === 'promocao') { const x = prompt('Desconto da promoção em % (o preço atual vira o "de"):', '15'); if (x === null) return; valor = x; }
        else if (k.startsWith('ativar')) { modo = 'ativar'; valor = +k.slice(-1); }
        else if (k.startsWith('destaque')) { modo = 'destaque'; valor = +k.slice(-1); }
        try { await api('/produtos/precos', { ids: [...selected], modo, valor }); toast('Produtos atualizados'); load(); } catch (e) { fail(e); }
      }));
    }
    function render2() { $$('#list input[data-sel]').forEach((c) => { c.checked = selected.has(+c.dataset.sel); c.closest('tr').classList.toggle('sel', c.checked); }); }
    async function load() {
      let d;
      try { d = await api('/produtos' + qs(S.prf)); } catch (e) { $('#list').innerHTML = `<div class="empty">${esc(e.message)}</div>`; return; }
      last = d;
      $('#cat').innerHTML = `<option value="">Todas as categorias</option>` + d.categorias.map((c) => `<option value="${esc(c.category)}" ${c.category === S.prf.categoria ? 'selected' : ''}>${esc(c.category)} (${c.n})</option>`).join('');
      $('#list').innerHTML = d.produtos.length ? `<div class="table-wrap"><table><thead><tr><th><input type="checkbox" id="all"></th><th></th><th>Produto</th><th>Categoria</th><th class="num">Preço de</th><th class="num">Preço</th><th class="num">Estoque</th><th>No site</th></tr></thead><tbody>
        ${d.produtos.map((p) => `<tr data-id="${p.id}">
          <td><input type="checkbox" data-sel="${p.id}"></td>
          <td><img class="thumb" src="${esc(p.image || '/img/favicon.png')}" alt="" loading="lazy" style="background:${esc(p.tint)}"></td>
          <td><a href="#" data-edit="${p.id}"><b>${esc(p.name)}</b></a>${p.featured ? ' <span class="pill">destaque</span>' : ''}<div class="muted small">${esc(p.sku)}${p.ean ? ' · EAN ' + esc(p.ean) : ''}${p.size ? ' · ' + esc(p.size) : ''}</div></td>
          <td class="muted">${esc(p.category)}</td>
          <td class="num"><input class="input sm inline-money" data-f="previous" value="${p.previous ? money(p.previous) : ''}" placeholder="—"></td>
          <td class="num"><input class="input sm inline-money" data-f="price" value="${money(p.price)}"></td>
          <td class="num">${p.track_stock ? `<input class="input sm inline-int ${p.stock <= 0 ? 'red' : p.stock <= 5 ? 'amber' : ''}" data-f="stock" value="${p.stock}">` : '<span class="muted">livre</span>'}</td>
          <td><label class="switch"><input type="checkbox" data-f="active" ${p.active ? 'checked' : ''}><span></span></label></td></tr>`).join('')}</tbody></table></div>
        <div class="pager"><span class="muted">${num(d.total)} produto(s) · ${num(d.contagem.ativos || 0)} ativos · ${num(d.contagem.sem_estoque || 0)} esgotados no site</span>
        <button class="btn light sm" id="pv" ${d.pagina <= 1 ? 'disabled' : ''}>Anterior</button><span>${d.pagina}/${d.paginas}</span><button class="btn light sm" id="pn" ${d.pagina >= d.paginas ? 'disabled' : ''}>Próxima</button></div>`
        : `<div class="table-wrap"><div class="empty">Nenhum produto encontrado. <a href="#" id="imp2">Importe a planilha do Alpha7</a> ou crie um produto.</div></div>`;
      const imp2 = $('#imp2'); if (imp2) imp2.onclick = (e) => { e.preventDefault(); importDrawer(load); };
      $$('[data-edit]').forEach((a) => (a.onclick = (e) => { e.preventDefault(); productDrawer(+a.dataset.edit, load); }));
      $$('#list tr[data-id] [data-f]').forEach((inp) => {
        const save = async () => {
          const pid = inp.closest('tr').dataset.id, f = inp.dataset.f;
          const val = f === 'active' ? inp.checked : inp.value;
          try { await api('/produtos/' + pid, { [f]: f === 'previous' && !val ? 0 : val }); toast('Salvo'); inp.classList.remove('red', 'amber'); }
          catch (e) { fail(e); load(); }
        };
        if (inp.type === 'checkbox') inp.onchange = save;
        else { inp.onchange = save; inp.onkeydown = (e) => { if (e.key === 'Enter') inp.blur(); }; }
      });
      $$('#list input[data-sel]').forEach((c) => (c.onchange = () => { c.checked ? selected.add(+c.dataset.sel) : selected.delete(+c.dataset.sel); render2(); selBar(); }));
      const all = $('#all'); if (all) all.onchange = () => { d.produtos.forEach((p) => (all.checked ? selected.add(p.id) : selected.delete(p.id))); render2(); selBar(); };
      render2(); selBar();
      const pv = $('#pv'), pn = $('#pn');
      if (pv) pv.onclick = () => { S.prf.pagina--; load(); };
      if (pn) pn.onclick = () => { S.prf.pagina++; load(); };
    }
    load();
  }

  async function productDrawer(pid, after) {
    let p = { name: '', sku: '', ean: '', category: '', size: '', description: '', price: 0, previous: 0, cost: 0, stock: 0, track_stock: 1, active: 1, featured: 0, image: '', tint: '#f4f6f9' };
    if (pid) { try { p = await api('/produtos/' + pid); } catch (e) { return fail(e); } }
    let cats = [];
    try { cats = (await api('/produtos?pagina=1')).categorias.map((c) => c.category); } catch {}
    const body = drawer(pid ? 'Editar produto' : 'Novo produto', `
      ${pid ? `<div class="img-edit"><img id="pimg" src="${esc(p.image || '/img/favicon.png')}" style="background:${esc(p.tint)}" alt="">
        <div><label class="btn light">${ic('img')}Trocar foto<input type="file" accept="image/*" id="pfile" hidden></label><p class="muted small">JPG, PNG ou WEBP. A foto é ajustada automaticamente.</p>
        ${p.vendas ? `<p class="small"><b>${num(p.vendas.qtd)}</b> vendidos · <b>${brl(p.vendas.total)}</b> no total</p>` : ''}</div></div>` : '<div class="note">Depois de salvar você poderá adicionar a foto.</div>'}
      <form id="pf">
        <label class="field"><span>Nome do produto</span><input class="input" name="name" required value="${esc(p.name)}"></label>
        <div class="row"><label class="field"><span>Código (Alpha7)</span><input class="input" name="sku" value="${esc(p.sku)}" placeholder="automático"></label>
        <label class="field"><span>EAN / código de barras</span><input class="input" name="ean" value="${esc(p.ean || '')}"></label></div>
        <div class="row"><label class="field"><span>Categoria</span><input class="input" name="category" list="cats" value="${esc(p.category)}" required><datalist id="cats">${cats.map((c) => `<option value="${esc(c)}">`).join('')}</datalist></label>
        <label class="field"><span>Apresentação</span><input class="input" name="size" value="${esc(p.size)}" placeholder="ex.: 120 g, 30 comprimidos"></label></div>
        <label class="field"><span>Descrição</span><textarea class="input" name="description" rows="3">${esc(p.description)}</textarea></label>
        <div class="row"><label class="field"><span>Preço de venda (R$)</span><input class="input" name="price" required inputmode="decimal" value="${p.price ? money(p.price) : ''}"></label>
        <label class="field"><span>Preço "de" (riscado)</span><input class="input" name="previous" inputmode="decimal" value="${p.previous ? money(p.previous) : ''}" placeholder="sem promoção"></label>
        <label class="field"><span>Custo (R$)</span><input class="input" name="cost" inputmode="decimal" value="${p.cost ? money(p.cost) : ''}"><small>Só aparece aqui; serve para a margem.</small></label></div>
        <div class="row"><label class="field"><span>Estoque</span><input class="input" name="stock" type="number" min="0" value="${p.stock}"></label>
        <label class="field"><span>Cor de fundo da foto</span><input class="input" name="tint" type="color" value="${esc(p.tint || '#f4f6f9')}" style="padding:2px;width:70px"></label></div>
        <label class="check"><input type="checkbox" name="track_stock" ${p.track_stock ? 'checked' : ''}>Controlar estoque (some do site quando zerar)</label>
        <label class="check"><input type="checkbox" name="active" ${p.active ? 'checked' : ''}>Mostrar no site</label>
        <label class="check"><input type="checkbox" name="featured" ${p.featured ? 'checked' : ''}>Destaque (aparece primeiro)</label>
        <p class="err" id="pe"></p>
        <div class="actions"><button class="btn">Salvar</button>${pid ? '<button type="button" class="btn light" id="pdel" style="color:var(--red)">Excluir</button>' : ''}</div>
      </form>`);
    const f = $('#pf', body);
    f.onsubmit = async (e) => {
      e.preventDefault();
      const data = { name: f.name.value, sku: f.sku.value || undefined, ean: f.ean.value, category: f.category.value, size: f.size.value, description: f.description.value,
        price: f.price.value, previous: f.previous.value || 0, cost: f.cost.value || 0, stock: f.stock.value, tint: f.tint.value,
        track_stock: f.track_stock.checked, active: f.active.checked, featured: f.featured.checked };
      try {
        const saved = await api(pid ? '/produtos/' + pid : '/produtos', data);
        toast('Produto salvo'); after && after();
        if (!pid) productDrawer(saved.id, after); else closeDrawer();
      } catch (err) { $('#pe').textContent = err.message; }
    };
    const del = $('#pdel');
    if (del) del.onclick = async () => {
      if (!confirm(`Excluir "${p.name}"? Se ele já foi vendido, será apenas desativado.`)) return;
      try { const r = await api(`/produtos/${pid}/excluir`, {}); toast(r.desativado ? 'Produto desativado (tem vendas)' : 'Produto excluído'); closeDrawer(); after && after(); } catch (e) { fail(e); }
    };
    const file = $('#pfile');
    if (file) file.onchange = async () => {
      const fl = file.files[0]; if (!fl) return;
      try {
        const data = await resizeImage(fl, 800);
        const r = await api('/produtos/imagem', { id: pid, data });
        $('#pimg').src = r.image; toast('Foto atualizada'); after && after();
      } catch (e) { fail(e); }
    };
  }
  function resizeImage(file, max) {
    return new Promise((ok, no) => {
      const img = new Image();
      img.onload = () => {
        const s = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement('canvas'); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
        const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
        let d = c.toDataURL('image/webp', 0.86);
        if (!d.startsWith('data:image/webp')) d = c.toDataURL('image/jpeg', 0.86);
        URL.revokeObjectURL(img.src); ok(d);
      };
      img.onerror = () => no(new Error('Não foi possível ler a imagem.'));
      img.src = URL.createObjectURL(file);
    });
  }

  // importação de planilha (Alpha7 ou qualquer Excel/CSV)
  const IMPORT_FIELDS = [
    ['codigo', 'Código do produto', /^(c[oó]d(igo)?|cod\.?|c[oó]digo interno|id|sku|refer[eê]ncia)$/i],
    ['ean', 'EAN / código de barras', /(ean|barras|gtin)/i],
    ['nome', 'Nome / descrição', /^(nome|descri[cç][aã]o|produto|descri[cç][aã]o do produto)$/i],
    ['categoria', 'Categoria / grupo', /(categoria|grupo|se[cç][aã]o|departamento|classe)/i],
    ['apresentacao', 'Apresentação', /(apresenta|embalagem|unidade|tamanho)/i],
    ['preco', 'Preço de venda', /(pre[cç]o.*venda|^pre[cç]o$|^venda$|valor venda|pre[cç]o final|pre[cç]o atual)/i],
    ['preco_de', 'Preço "de" (riscado)', /(pre[cç]o.*(de|tabela|antigo|m[aá]ximo)|pmc)/i],
    ['custo', 'Custo', /(custo)/i],
    ['estoque', 'Estoque', /(estoque|saldo|qtd|quantidade)/i],
  ];
  async function importDrawer(after) {
    const body = drawer('Importar planilha de produtos', `
      <div class="note">Exporte do <b>Alpha7</b> o relatório de produtos/estoque em <b>Excel ou CSV</b> e envie aqui. O painel atualiza preço e estoque dos produtos que já existem (pelo código ou EAN) e pode criar os novos.</div>
      <label class="btn">${ic('up')}Escolher arquivo<input type="file" id="xf" accept=".xlsx,.xls,.csv,.txt" hidden></label>
      <div id="imp-step"></div>`);
    $('#xf').onchange = async (e) => {
      const file = e.target.files[0]; if (!file) return;
      $('#imp-step').innerHTML = '<div class="empty">Lendo planilha…</div>';
      try {
        await loadScript(XLSX_JS);
        const buf = await file.arrayBuffer();
        const wb = XLSX.read(buf, { type: 'array', codepage: 65001 });
        const ws = wb.Sheets[wb.SheetNames[0]];
        const grid = XLSX.utils.sheet_to_json(ws, { header: 1, raw: false, defval: '' }).filter((r) => r.some((c) => String(c).trim()));
        // acha a linha de cabeçalho (a primeira com 3+ colunas de texto)
        let hi = grid.findIndex((r) => r.filter((c) => String(c).trim() && isNaN(String(c).replace(',', '.'))).length >= 3);
        if (hi < 0) hi = 0;
        const headers = grid[hi].map((h, i) => String(h).trim() || `Coluna ${i + 1}`);
        const rows = grid.slice(hi + 1);
        mapping(headers, rows, file.name);
      } catch (err) { $('#imp-step').innerHTML = `<p class="err">Não foi possível ler o arquivo: ${esc(err.message)}</p>`; }
    };
    function mapping(headers, rows, fname) {
      const guess = {};
      IMPORT_FIELDS.forEach(([k, , re]) => { const i = headers.findIndex((h, idx) => re.test(h.trim()) && !Object.values(guess).includes(idx)); if (i >= 0) guess[k] = i; });
      $('#imp-step').innerHTML = `<h3 style="font-size:14px;margin:16px 0 4px">${esc(fname)} · ${num(rows.length)} linha(s)</h3>
        <p class="muted small" style="margin:0 0 10px">Confira qual coluna da planilha corresponde a cada informação:</p>
        ${IMPORT_FIELDS.map(([k, t]) => `<label class="field"><span>${t}</span><select class="select" data-map="${k}"><option value="">— não importar —</option>${headers.map((h, i) => `<option value="${i}" ${guess[k] === i ? 'selected' : ''}>${esc(h)} ${rows[0] && rows[0][i] ? '(ex.: ' + esc(String(rows[0][i]).slice(0, 30)) + ')' : ''}</option>`).join('')}</select></label>`).join('')}
        <label class="check"><input type="checkbox" id="mk-new" checked>Criar produtos que ainda não existem no site</label>
        <p class="muted small">Produtos novos entram com a foto em branco — adicione as fotos depois em Produtos › Sem foto.</p>
        <p class="err" id="ie"></p><button class="btn" id="go">Importar ${num(rows.length)} linha(s)</button><div id="ires"></div>`;
      $('#go').onclick = async () => {
        const map = {}; $$('[data-map]').forEach((s) => { if (s.value !== '') map[s.dataset.map] = +s.value; });
        if (map.codigo === undefined && map.ean === undefined) return ($('#ie').textContent = 'Escolha a coluna do código ou do EAN.');
        const data = rows.map((r) => Object.fromEntries(Object.entries(map).map(([k, i]) => [k, r[i]])));
        $('#go').disabled = true; $('#go').textContent = 'Importando…';
        try {
          const res = await api('/produtos/importar', { rows: data, criar: $('#mk-new').checked, origem: 'planilha' });
          $('#ires').innerHTML = `<div class="note ok" style="margin-top:12px"><b>Importação concluída.</b><br>${res.criados} produto(s) novo(s), ${res.atualizados} atualizado(s), ${res.ignorados} ignorado(s).</div>${res.erros.length ? `<div class="note warn">${res.erros.map(esc).join('<br>')}</div>` : ''}`;
          $('#go').textContent = 'Importado'; after && after();
        } catch (err) { $('#ie').textContent = err.message; $('#go').disabled = false; $('#go').textContent = 'Tentar novamente'; }
      };
    }
  }

  // ================= BAIRROS =================
  async function viewBairros(v, top) {
    const pp = periodPicker(load);
    top.innerHTML = pp.html + `<button class="btn" id="new">${ic('plus')}Novo bairro</button>`;
    pp.bind();
    $('#new').onclick = () => hoodDrawer(null, load);
    v.innerHTML = `<div class="tabs" id="bt"><button class="on" data-t="lista">Taxas e entrega</button><button data-t="mapa">Mapa</button></div><div id="bv"></div>`;
    let tab = 'lista', hoods = [], sel = new Set(), placing = null, map = null, markers = {};
    $$('#bt button').forEach((b) => (b.onclick = () => { tab = b.dataset.t; $$('#bt button').forEach((x) => x.classList.toggle('on', x === b)); draw(); }));
    async function load() {
      const [de, ate] = periodRange(S.period);
      try { hoods = await api('/bairros' + qs({ de, ate })); } catch (e) { return fail(e); }
      draw();
    }
    function draw() { map = null; tab === 'lista' ? drawList() : drawMap(); }
    function drawList() {
      const tot = hoods.reduce((s, h) => s + h.faturamento, 0);
      $('#bv').innerHTML = `
        <div class="note">A taxa e o pedido mínimo aparecem para o cliente quando ele escolhe o bairro na entrega. Bairros desligados não aparecem na lista do site.</div>
        <div id="hsel"></div>
        <div class="table-wrap"><table><thead><tr><th><input type="checkbox" id="all"></th><th>Bairro</th><th class="num">Taxa (R$)</th><th class="num">Pedido mínimo</th><th>Prazo</th><th>Atende</th><th class="num">Clientes</th><th class="num">Pedidos</th><th class="num">Faturamento</th><th></th></tr></thead><tbody>
        ${hoods.map((h) => `<tr data-id="${h.id}"><td><input type="checkbox" data-sel="${h.id}" ${sel.has(h.id) ? 'checked' : ''}></td>
          <td><b>${esc(h.name)}</b>${h.lat ? '' : ' <span class="muted small" title="Sem posição no mapa">· sem mapa</span>'}</td>
          <td class="num"><input class="input sm inline-money" data-f="fee" value="${money(h.fee)}"></td>
          <td class="num"><input class="input sm inline-money" data-f="min_order" value="${h.min_order ? money(h.min_order) : ''}" placeholder="—"></td>
          <td><input class="input sm" data-f="eta" value="${esc(h.eta || '')}" style="width:120px"></td>
          <td><label class="switch"><input type="checkbox" data-f="active" ${h.active ? 'checked' : ''}><span></span></label></td>
          <td class="num">${h.clientes}</td><td class="num">${h.pedidos}</td><td class="num"><b>${brl(h.faturamento)}</b>${tot ? `<div class="muted small">${Math.round((h.faturamento / tot) * 100)}%</div>` : ''}</td>
          <td><button class="btn light sm" data-edit="${h.id}">Editar</button></td></tr>`).join('')}</tbody></table></div>`;
      $$('#bv [data-f]').forEach((inp) => {
        const save = async () => { const id = inp.closest('tr').dataset.id; try { await api('/bairros/' + id, { [inp.dataset.f]: inp.type === 'checkbox' ? inp.checked : inp.value }); toast('Salvo'); const h = hoods.find((x) => x.id == id); Object.assign(h, { [inp.dataset.f]: inp.type === 'checkbox' ? (inp.checked ? 1 : 0) : inp.value }); } catch (e) { fail(e); load(); } };
        inp.onchange = save; inp.onkeydown = (e) => { if (e.key === 'Enter') inp.blur(); };
      });
      $$('#bv [data-edit]').forEach((b) => (b.onclick = () => hoodDrawer(hoods.find((h) => h.id == b.dataset.edit), load)));
      const selBar = () => {
        $('#hsel').innerHTML = sel.size ? `<div class="selbar"><b>${sel.size} bairro(s)</b><button class="btn light sm" data-h="fee">Definir taxa</button><button class="btn light sm" data-h="min">Definir pedido mínimo</button><button class="btn light sm" data-h="eta">Definir prazo</button><button class="btn light sm" data-h="on">Atender</button><button class="btn light sm" data-h="off">Não atender</button></div>` : '';
        $$('[data-h]').forEach((b) => (b.onclick = async () => {
          const k = b.dataset.h; let campos = {};
          if (k === 'fee') { const x = prompt('Taxa de entrega (R$):', '5,00'); if (x === null) return; campos.fee = x; }
          if (k === 'min') { const x = prompt('Pedido mínimo (R$, 0 para nenhum):', '0'); if (x === null) return; campos.min_order = x; }
          if (k === 'eta') { const x = prompt('Prazo de entrega:', '30 a 60 min'); if (x === null) return; campos.eta = x; }
          if (k === 'on' || k === 'off') campos.active = k === 'on';
          try { await api('/bairros/lote', { ids: [...sel], campos }); toast('Bairros atualizados'); sel.clear(); load(); } catch (e) { fail(e); }
        }));
      };
      $$('#bv [data-sel]').forEach((c) => (c.onchange = () => { c.checked ? sel.add(+c.dataset.sel) : sel.delete(+c.dataset.sel); selBar(); }));
      $('#all').onchange = (e) => { hoods.forEach((h) => (e.target.checked ? sel.add(h.id) : sel.delete(h.id))); drawList(); };
      selBar();
    }
    async function drawMap() {
      $('#bv').innerHTML = `<div class="grid g-2-1"><div class="card"><div class="map" id="hmap" style="height:520px"></div></div>
        <div class="card"><h3>Posição dos bairros</h3><p class="muted small" style="margin-top:-6px">Clique em <b>Posicionar</b> e depois no mapa, ou use <b>Localizar todos</b> para buscar automaticamente.</p>
        <button class="btn light sm" id="auto">${ic('pin')}Localizar todos automaticamente</button><p class="small muted" id="auto-st"></p>
        <div style="max-height:400px;overflow-y:auto">${hoods.map((h) => `<div style="display:flex;justify-content:space-between;align-items:center;padding:6px 0;border-bottom:1px solid var(--line)"><span>${esc(h.name)} ${h.lat ? '<span class="green small">●</span>' : '<span class="muted small">sem posição</span>'}<div class="muted small">${h.pedidos} pedido(s) · ${brl(h.faturamento)}</div></span><button class="btn light sm" data-place="${h.id}">Posicionar</button></div>`).join('')}</div></div></div>`;
      try { loadCss(LEAFLET_CSS); await loadScript(LEAFLET); } catch { $('#hmap').innerHTML = '<div class="empty">Mapa indisponível.</div>'; return; }
      map = L.map('hmap').setView(CITY_CENTER, 13);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(map);
      const max = Math.max(1, ...hoods.map((h) => h.faturamento));
      markers = {};
      const pts = [];
      hoods.filter((h) => h.lat && h.lng).forEach((h) => {
        const r = h.faturamento ? 8 + Math.sqrt(h.faturamento / max) * 30 : 6;
        markers[h.id] = L.circleMarker([h.lat, h.lng], { radius: r, color: h.active ? '#ce142a' : '#8a93a3', weight: 1.5, fillOpacity: h.faturamento ? 0.35 : 0.15 })
          .bindTooltip(`<b>${esc(h.name)}</b><br>Taxa ${brl(h.fee)} · ${h.pedidos} pedido(s) · ${brl(h.faturamento)}`).addTo(map);
        pts.push([h.lat, h.lng]);
      });
      if (pts.length > 1) map.fitBounds(pts, { padding: [30, 30], maxZoom: 14 });
      map.on('click', async (e) => {
        if (!placing) return;
        const h = hoods.find((x) => x.id === placing);
        try { await api('/bairros/' + h.id, { lat: +e.latlng.lat.toFixed(6), lng: +e.latlng.lng.toFixed(6) }); h.lat = e.latlng.lat; h.lng = e.latlng.lng; toast(h.name + ' posicionado'); placing = null; $('#hmap').style.cursor = ''; drawMap(); } catch (err) { fail(err); }
      });
      $$('[data-place]').forEach((b) => (b.onclick = () => { placing = +b.dataset.place; $('#hmap').style.cursor = 'crosshair'; toast('Agora clique no mapa onde fica ' + hoods.find((h) => h.id === placing).name); }));
      $('#auto').onclick = async () => {
        const todo = hoods.filter((h) => !h.lat);
        if (!todo.length) return toast('Todos os bairros já têm posição');
        $('#auto').disabled = true;
        let ok = 0;
        for (const [i, h] of todo.entries()) {
          $('#auto-st').textContent = `Buscando ${i + 1}/${todo.length}: ${h.name}…`;
          try {
            const r = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(h.name + ', Lucas do Rio Verde, Mato Grosso, Brasil')}`).then((x) => x.json());
            if (r[0]) { await api('/bairros/' + h.id, { lat: +(+r[0].lat).toFixed(6), lng: +(+r[0].lon).toFixed(6) }); h.lat = +r[0].lat; h.lng = +r[0].lon; ok++; }
          } catch {}
          await new Promise((res) => setTimeout(res, 1100)); // regra de uso do serviço de mapas: 1 busca por segundo
        }
        $('#auto-st').textContent = `${ok} de ${todo.length} encontrados. Confira no mapa e ajuste os que ficaram fora do lugar.`;
        drawMap();
      };
      setTimeout(() => map && map.invalidateSize(), 200);
    }
    load();
  }
  function hoodDrawer(h, after) {
    h = h || { name: '', fee: 500, min_order: 0, eta: '30 a 60 min', active: 1 };
    const body = drawer(h.id ? 'Editar bairro' : 'Novo bairro', `<form id="hf">
      <label class="field"><span>Nome do bairro</span><input class="input" name="name" required value="${esc(h.name)}"></label>
      <div class="row"><label class="field"><span>Taxa de entrega (R$)</span><input class="input" name="fee" value="${money(h.fee)}"></label>
      <label class="field"><span>Pedido mínimo (R$)</span><input class="input" name="min_order" value="${h.min_order ? money(h.min_order) : ''}" placeholder="sem mínimo"></label></div>
      <label class="field"><span>Prazo de entrega</span><input class="input" name="eta" value="${esc(h.eta || '')}"></label>
      <label class="check"><input type="checkbox" name="active" ${h.active ? 'checked' : ''}>Atendemos este bairro</label>
      <p class="err" id="he"></p><div class="actions"><button class="btn">Salvar</button>${h.id ? '<button type="button" class="btn light" id="hdel" style="color:var(--red)">Excluir</button>' : ''}</div></form>`);
    const f = $('#hf', body);
    f.onsubmit = async (e) => { e.preventDefault(); try { await api(h.id ? '/bairros/' + h.id : '/bairros', { name: f.name.value, fee: f.fee.value, min_order: f.min_order.value || 0, eta: f.eta.value, active: f.active.checked }); toast('Bairro salvo'); closeDrawer(); after(); } catch (err) { $('#he').textContent = err.message; } };
    const d = $('#hdel'); if (d) d.onclick = async () => { if (!confirm('Excluir o bairro ' + h.name + '?')) return; try { const r = await api(`/bairros/${h.id}/excluir`, {}); toast(r.desativado ? 'Bairro desligado (tem pedidos)' : 'Bairro excluído'); closeDrawer(); after(); } catch (e) { fail(e); } };
  }

  // ================= CLIENTES =================
  S.cf = { q: '', ordem: 'recente', bairro: '', pagina: 1 };
  async function viewClientes(v, top) {
    let hoods = []; try { hoods = await api('/bairros').catch(() => []); } catch {}
    v.innerHTML = `<div class="bar"><input class="input grow" id="q" placeholder="Buscar por nome ou telefone" value="${esc(S.cf.q)}">
      <select class="select" id="bairro"><option value="">Todos os bairros</option>${hoods.map((h) => `<option value="${h.id}">${esc(h.name)}</option>`).join('')}</select>
      <select class="select" id="ord"><option value="recente">Compra mais recente</option><option value="gasto">Quem mais gastou</option><option value="pedidos">Mais pedidos</option></select></div><div id="list"></div>`;
    $('#q').oninput = debounce((e) => { S.cf.q = e.target.value; S.cf.pagina = 1; load(); });
    $('#bairro').onchange = (e) => { S.cf.bairro = e.target.value; load(); };
    $('#ord').onchange = (e) => { S.cf.ordem = e.target.value; load(); };
    $('#ord').value = S.cf.ordem;
    async function load() {
      let d; try { d = await api('/clientes' + qs(S.cf)); } catch (e) { $('#list').innerHTML = `<div class="empty">${esc(e.message)}</div>`; return; }
      $('#list').innerHTML = d.clientes.length ? `<div class="table-wrap"><table><thead><tr><th>Cliente</th><th>Telefone</th><th>Bairro</th><th class="num">Pedidos</th><th class="num">Total gasto</th><th>Última compra</th></tr></thead><tbody>
        ${d.clientes.map((c) => `<tr class="click" data-id="${esc(c.id)}"><td><b>${esc(c.name)}</b></td><td>${esc(c.phone)} ${c.phone ? `<a href="${phoneLink(c.phone)}" target="_blank" rel="noopener" onclick="event.stopPropagation()" title="WhatsApp">${ic('wa')}</a>` : ''}</td>
          <td class="muted">${esc(c.bairro || '—')}</td><td class="num">${c.pedidos}</td><td class="num"><b>${brl(c.total)}</b></td><td class="muted">${dt(c.ultimo)}</td></tr>`).join('')}</tbody></table></div>
        <div class="pager"><span class="muted">${num(d.total)} cliente(s) cadastrado(s)</span></div>` : '<div class="table-wrap"><div class="empty">Nenhum cliente encontrado.</div></div>';
      $$('#list tr[data-id]').forEach((tr) => (tr.onclick = () => clientDrawer(tr.dataset.id)));
    }
    load();
  }
  async function clientDrawer(cid) {
    const body = drawer('Cliente', '<div class="empty">Carregando…</div>');
    let c; try { c = await api('/clientes/' + encodeURIComponent(cid)); } catch (e) { body.innerHTML = esc(e.message); return; }
    const sales = c.pedidos.filter((o) => !['cancelado', 'aguardando_pagamento'].includes(o.status));
    body.innerHTML = `<dl class="kv"><dt>Nome</dt><dd>${esc(c.name)}</dd><dt>Telefone</dt><dd>${esc(c.phone)} ${c.phone ? `<a href="${phoneLink(c.phone)}" target="_blank" rel="noopener">WhatsApp</a>` : ''}</dd>
      <dt>Bairro</dt><dd>${esc(c.bairro || '—')}</dd><dt>Endereço</dt><dd style="font-weight:400">${esc(c.address || '—')}</dd><dt>Cliente desde</dt><dd>${dt(c.created)}</dd>
      <dt>Compras</dt><dd>${sales.length} · ${brl(sales.reduce((s, o) => s + o.total, 0))}</dd></dl>
      <h3 style="font-size:14px">Pedidos</h3>${c.pedidos.length ? `<div class="items">${c.pedidos.map((o) => `<div><span><a href="#" data-code="${esc(o.code)}">${esc(o.code)}</a> <span class="muted">${dt(o.created)}</span> <span class="pill ${o.status}">${esc(o.status_label)}</span></span><b>${brl(o.total)}</b></div>`).join('')}</div>` : '<p class="muted">Nenhum pedido.</p>'}`;
    $$('[data-code]', body).forEach((a) => (a.onclick = (e) => { e.preventDefault(); openOrder(a.dataset.code); }));
  }

  // ================= ATENDIMENTO =================
  async function viewAtendimento(v) {
    v.innerHTML = `<div class="chat"><div class="convs" id="convs"><div class="empty">Carregando…</div></div>
      <div class="thread"><div class="thread-head"><div><b id="tn">Selecione uma conversa</b><div class="muted small" id="tp"></div></div><span id="tl"></span></div>
      <div class="msgs" id="msgs"><div class="empty">As mensagens dos clientes aparecem aqui.</div></div>
      <form class="composer" id="cf"><input class="input" name="t" placeholder="Escreva a resposta..." autocomplete="off" maxlength="1000" disabled><button class="btn" disabled>${ic('send')}Enviar</button></form></div></div>`;
    let sel = null, list = [];
    const msgsEl = $('#msgs');
    const fill = (ms) => {
      const html = ms.map((m) => `<div class="msg ${m.from === 'equipe' ? 'me' : 'them'}">${esc(m.text)}<small>${m.from === 'equipe' ? esc(m.user_name || 'Equipe') : 'Cliente'} · ${dt(m.at)}</small></div>`).join('') || '<div class="empty">Sem mensagens.</div>';
      if (msgsEl.dataset.h === html) return;
      const atBottom = msgsEl.scrollHeight - msgsEl.scrollTop - msgsEl.clientHeight < 60;
      msgsEl.dataset.h = html; msgsEl.innerHTML = html;
      if (atBottom || msgsEl.dataset.fresh) { msgsEl.scrollTop = msgsEl.scrollHeight; msgsEl.dataset.fresh = ''; }
    };
    async function loadConv() { if (!sel) return; try { fill((await api('/conversas/' + encodeURIComponent(sel))).messages); } catch {} }
    async function loadList() {
      try { list = await api('/conversas'); } catch { return; }
      $('#convs').innerHTML = list.length ? list.map((c) => `<button class="conv ${c.id === sel ? 'on' : ''}" data-c="${esc(c.id)}"><b>${esc(c.name || 'Visitante')}${c.unread && c.id !== sel ? `<span class="cnt">${c.unread}</span>` : `<span class="muted small" style="font-weight:400">${dt(c.updated).slice(0, 8)}</span>`}</b><span>${c.lastFrom === 'equipe' ? 'Você: ' : ''}${esc(c.last || '')}</span></button>`).join('') : '<div class="empty">Nenhuma conversa ainda.</div>';
      $$('#convs [data-c]').forEach((b) => (b.onclick = () => {
        sel = b.dataset.c; const c = list.find((x) => x.id === sel);
        $('#tn').textContent = c.name || 'Visitante'; $('#tp').textContent = c.phone || 'sem cadastro';
        $('#tl').innerHTML = c.phone ? `<a class="btn light sm" href="${phoneLink(c.phone)}" target="_blank" rel="noopener">${ic('wa')}WhatsApp</a>` : '';
        $('#cf').t.disabled = false; $('#cf button').disabled = false; msgsEl.dataset.fresh = 1; msgsEl.dataset.h = '';
        loadConv().then(() => { loadList(); refreshCounts(); }); $('#cf').t.focus();
      }));
    }
    $('#cf').onsubmit = async (e) => {
      e.preventDefault(); const t = e.target.t.value.trim(); if (!t || !sel) return;
      try { const r = await api('/conversas/' + encodeURIComponent(sel), { text: t }); e.target.t.value = ''; msgsEl.dataset.fresh = 1; fill(r.messages); loadList(); } catch (err) { fail(err); }
    };
    loadList();
    every(() => { loadList(); loadConv(); }, 4000);
  }

  // ================= LOJAS =================
  async function viewLojas(v, top) {
    top.innerHTML = `<button class="btn" id="new">${ic('plus')}Nova loja</button>`;
    $('#new').onclick = () => storeDrawer(null, load);
    async function load() {
      let list; try { list = await api('/lojas'); } catch (e) { return fail(e); }
      v.innerHTML = `<div class="table-wrap"><table><thead><tr><th>Loja</th><th>Endereço</th><th>WhatsApp</th><th>Horário</th><th>No site</th><th></th></tr></thead><tbody>
        ${list.map((s) => `<tr><td><b>${esc(s.name)}</b></td><td>${esc(s.address)}</td><td>${esc(s.whatsapp)}</td><td class="muted">${esc(s.hours)}</td><td>${s.active ? '<span class="pill concluido">Ativa</span>' : '<span class="pill cancelado">Oculta</span>'}</td><td><button class="btn light sm" data-e="${esc(s.id)}">Editar</button></td></tr>`).join('')}</tbody></table></div>
        <p class="muted small">A primeira loja ativa da lista é a que despacha as entregas.</p>`;
      $$('[data-e]').forEach((b) => (b.onclick = () => storeDrawer(list.find((s) => s.id === b.dataset.e), load)));
    }
    load();
  }
  function storeDrawer(s, after) {
    s = s || { name: '', address: '', whatsapp: '', hours: '', active: 1, sort: 9 };
    const body = drawer(s.id ? 'Editar loja' : 'Nova loja', `<form id="sf">
      <label class="field"><span>Nome</span><input class="input" name="name" required value="${esc(s.name)}"></label>
      <label class="field"><span>Endereço</span><input class="input" name="address" value="${esc(s.address)}"></label>
      <div class="row"><label class="field"><span>WhatsApp (com DDD)</span><input class="input" name="whatsapp" value="${esc(s.whatsapp)}" placeholder="5565999999999"></label>
      <label class="field"><span>Ordem</span><input class="input" name="sort" type="number" value="${s.sort || 0}"></label></div>
      <label class="field"><span>Horário de funcionamento</span><input class="input" name="hours" value="${esc(s.hours)}"></label>
      <label class="check"><input type="checkbox" name="active" ${s.active ? 'checked' : ''}>Mostrar no site</label>
      <p class="err" id="se"></p><button class="btn">Salvar</button></form>`);
    const f = $('#sf', body);
    f.onsubmit = async (e) => { e.preventDefault(); try { await api(s.id ? '/lojas/' + s.id : '/lojas', { name: f.name.value, address: f.address.value, whatsapp: f.whatsapp.value, hours: f.hours.value, sort: f.sort.value, active: f.active.checked }); toast('Loja salva'); closeDrawer(); after(); } catch (err) { $('#se').textContent = err.message; } };
  }

  // ================= USUÁRIOS =================
  const ROLE = { dono: 'Dono', gerente: 'Gerente', atendente: 'Atendente' };
  const ROLE_DESC = { dono: 'Acesso total, inclusive usuários, configurações e integração.', gerente: 'Faturamento, pedidos, produtos e preços, bairros, lojas, clientes e atendimento.', atendente: 'Pedidos, atendimento pelo chat e consulta de clientes.' };
  async function viewUsuarios(v, top) {
    top.innerHTML = `<button class="btn" id="new">${ic('plus')}Novo usuário</button>`;
    $('#new').onclick = () => userDrawer(null, load);
    async function load() {
      let list, log; try { [list, log] = await Promise.all([api('/usuarios'), api('/auditoria')]); } catch (e) { return fail(e); }
      v.innerHTML = `<div class="table-wrap" style="margin-bottom:18px"><table><thead><tr><th>Nome</th><th>Usuário</th><th>Nível</th><th>Situação</th><th>Último acesso</th><th></th></tr></thead><tbody>
        ${list.map((u) => `<tr><td><b>${esc(u.name)}</b></td><td>${esc(u.username)}</td><td>${ROLE[u.role]}</td><td>${u.active ? '<span class="pill concluido">Ativo</span>' : '<span class="pill cancelado">Bloqueado</span>'}</td><td class="muted">${dt(u.last_login)}</td><td><button class="btn light sm" data-e="${u.id}">Editar</button></td></tr>`).join('')}</tbody></table></div>
        <div class="card"><h3>Histórico de alterações</h3><div style="max-height:420px;overflow-y:auto"><table><tbody>${log.map((a) => `<tr><td class="muted nowrap small">${dt(a.at)}</td><td class="nowrap"><b>${esc(a.user_name)}</b></td><td class="muted small">${esc(a.action)}</td><td class="small">${esc(a.detail)}</td></tr>`).join('') || '<tr><td class="empty">Nada ainda.</td></tr>'}</tbody></table></div></div>`;
      $$('[data-e]').forEach((b) => (b.onclick = () => userDrawer(list.find((u) => u.id == b.dataset.e), load)));
    }
    load();
  }
  function userDrawer(u, after) {
    const isNew = !u; u = u || { name: '', username: '', role: 'atendente', active: 1 };
    const body = drawer(isNew ? 'Novo usuário' : 'Editar usuário', `<form id="uf">
      <label class="field"><span>Nome</span><input class="input" name="name" required value="${esc(u.name)}"></label>
      <label class="field"><span>Usuário para entrar</span><input class="input" name="username" required value="${esc(u.username)}" ${isNew ? '' : 'disabled'} placeholder="ex.: maria"></label>
      <label class="field"><span>Nível de acesso</span><select class="select" name="role">${Object.entries(ROLE).map(([k, t]) => `<option value="${k}" ${u.role === k ? 'selected' : ''}>${t}</option>`).join('')}</select><small id="rd">${ROLE_DESC[u.role]}</small></label>
      <label class="field"><span>${isNew ? 'Senha (mín. 8)' : 'Nova senha (deixe em branco para manter)'}</span><input class="input" name="password" type="password" ${isNew ? 'required minlength="8"' : ''} autocomplete="new-password"></label>
      ${isNew ? '' : `<label class="check"><input type="checkbox" name="active" ${u.active ? 'checked' : ''}>Usuário ativo (desmarque para bloquear o acesso)</label>`}
      <p class="err" id="ue"></p><button class="btn">Salvar</button></form>`);
    const f = $('#uf', body);
    f.role.onchange = () => ($('#rd').textContent = ROLE_DESC[f.role.value]);
    f.onsubmit = async (e) => {
      e.preventDefault();
      const data = { name: f.name.value, role: f.role.value };
      if (f.password.value) data.password = f.password.value;
      if (isNew) data.username = f.username.value; else data.active = f.active.checked;
      try { await api(isNew ? '/usuarios' : '/usuarios/' + u.id, data); toast('Usuário salvo'); closeDrawer(); after(); } catch (err) { $('#ue').textContent = err.message; }
    };
  }

  // ================= CONFIGURAÇÕES =================
  async function viewConfig(v) {
    let c; try { c = await api('/config'); } catch (e) { return fail(e); }
    const sw = (k, t, d) => `<label class="check" style="justify-content:space-between;font-weight:400"><span><b>${t}</b><div class="muted small">${d}</div></span><span class="switch"><input type="checkbox" name="${k}" ${c[k] === '1' ? 'checked' : ''}><span></span></span></label>`;
    v.innerHTML = `<form id="cf"><div class="grid g2">
      <div class="card"><h3>Como vender</h3>
        ${sw('pickup_enabled', 'Retirada na loja', 'Cliente compra no site e busca na unidade.')}
        ${sw('delivery_enabled', 'Entrega em casa', 'Usa os bairros e taxas cadastrados.')}
        ${sw('pay_on_delivery', 'Pagar na entrega/retirada', 'Dinheiro, cartão na maquininha ou Pix na hora.')}
        ${sw('pay_online', 'Pagar pelo site (Mercado Pago)', 'Pix, cartão e boleto, com confirmação automática.')}
        ${c.mp_configured ? '<div class="note ok">Mercado Pago conectado.</div>' : `<div class="note warn"><b>Mercado Pago ainda não conectado.</b> Para ativar o pagamento online: no Mercado Pago, vá em <i>Seu negócio › Configurações › Credenciais</i> (ou mercadopago.com.br/developers › Suas integrações), copie o <b>Access Token de produção</b> e crie no Railway a variável <code>MP_ACCESS_TOKEN</code> com esse valor. Enquanto isso, o site oferece só o pagamento na hora.</div>`}
        <label class="field"><span>Pedido mínimo geral (R$)</span><input class="input" name="min_order" value="${+c.min_order ? money(+c.min_order) : ''}" placeholder="sem mínimo"></label>
      </div>
      <div class="card"><h3>Informações do site</h3>
        <label class="field"><span>Cidade (barra do topo)</span><input class="input" name="city" value="${esc(c.city)}"></label>
        <label class="field"><span>Horário (barra do topo)</span><input class="input" name="hours" value="${esc(c.hours)}"></label>
        <label class="field"><span>Texto do rodapé</span><input class="input" name="footer_note" value="${esc(c.footer_note)}"></label>
      </div></div>
      <div class="card" style="margin-top:14px"><h3>Banners da página inicial <button type="button" class="btn light sm" id="add-sl">${ic('plus')}Adicionar</button></h3>
        <p class="muted small" style="margin-top:-6px">Ação do botão: <code>ofertas</code>, <code>lojas</code>, <code>chat</code>, <code>cat:Nome da categoria</code> ou <code>busca:palavra</code>.</p><div id="slides"></div></div>
      <p class="err" id="ce"></p><button class="btn" style="margin-top:14px">Salvar configurações</button></form>`;
    let slides = c.slides || [];
    const drawSlides = () => {
      $('#slides').innerHTML = slides.map((s, i) => `<div class="row" style="align-items:flex-end;border-bottom:1px solid var(--line);padding:8px 0;flex-wrap:wrap">
        <label class="field"><span>Etiqueta</span><input class="input" data-s="${i}" data-k="tag" value="${esc(s.tag)}"></label>
        <label class="field"><span>Título (branco)</span><input class="input" data-s="${i}" data-k="a" value="${esc(s.a)}"></label>
        <label class="field"><span>Título (amarelo)</span><input class="input" data-s="${i}" data-k="b" value="${esc(s.b)}"></label>
        <label class="field" style="flex:2"><span>Texto</span><input class="input" data-s="${i}" data-k="p" value="${esc(s.p)}"></label>
        <label class="field"><span>Botão</span><input class="input" data-s="${i}" data-k="btn" value="${esc(s.btn)}"></label>
        <label class="field"><span>Ação</span><input class="input" data-s="${i}" data-k="action" value="${esc(s.action)}"></label>
        <button type="button" class="btn light sm" data-rm="${i}" style="flex:none;margin-bottom:12px">${ic('x')}</button></div>`).join('') || '<p class="muted">Nenhum banner.</p>';
      $$('[data-s]').forEach((inp) => (inp.oninput = () => (slides[+inp.dataset.s][inp.dataset.k] = inp.value)));
      $$('[data-rm]').forEach((b) => (b.onclick = () => { slides.splice(+b.dataset.rm, 1); drawSlides(); }));
    };
    drawSlides();
    $('#add-sl').onclick = () => { slides.push({ tag: '', a: '', b: '', p: '', btn: 'Ver ofertas', action: 'ofertas' }); drawSlides(); };
    $('#cf').onsubmit = async (e) => {
      e.preventDefault(); const f = e.target;
      try {
        await api('/config', { pickup_enabled: f.pickup_enabled.checked, delivery_enabled: f.delivery_enabled.checked, pay_on_delivery: f.pay_on_delivery.checked, pay_online: f.pay_online.checked,
          min_order: f.min_order.value || 0, city: f.city.value, hours: f.hours.value, footer_note: f.footer_note.value, slides });
        toast('Configurações salvas');
      } catch (err) { $('#ce').textContent = err.message; }
    };
  }

  // ================= INTEGRAÇÃO =================
  async function viewIntegracao(v) {
    let keys; try { keys = await api('/chaves'); } catch (e) { return fail(e); }
    const host = location.origin;
    v.innerHTML = `<div class="grid g2">
      <div class="card"><h3>Alpha7 — como ligar</h3>
        <p><b>Opção 1 · Planilha (funciona hoje):</b> no Alpha7, exporte o relatório de produtos com código, EAN, descrição, preço e estoque em Excel ou CSV. Em <a href="#/produtos">Produtos › Importar planilha</a>, envie o arquivo. Os preços e estoques são atualizados pelo código ou EAN.</p>
        <p><b>Opção 2 · Automático:</b> peça ao suporte do Alpha7 uma <b>integração com e-commerce</b> (envio de produtos/estoque e recebimento de pedidos). Passe para eles a chave abaixo e o endereço da API. Se o Alpha7 tiver uma API própria, me mande a documentação que eu ligo do nosso lado.</p>
        <p><b>Pedidos do site no Alpha7:</b> exporte em <a href="#/pedidos">Pedidos › Exportar</a> (planilha) ou o sistema pode buscar pela API.</p>
      </div>
      <div class="card"><h3>Chaves de integração <button class="btn sm" id="nk">${ic('plus')}Gerar chave</button></h3>
        <div id="newkey"></div>
        ${keys.length ? `<table><tbody>${keys.map((k) => `<tr><td><b>${esc(k.name)}</b><div class="muted small">${esc(k.prefix)}… · criada ${dt(k.created)}</div></td><td class="muted small">${k.last_used ? 'usada ' + dt(k.last_used) : 'nunca usada'}</td><td><button class="btn light sm" data-rk="${k.id}" style="color:var(--red)">Remover</button></td></tr>`).join('')}</tbody></table>` : '<p class="muted">Nenhuma chave criada.</p>'}
      </div></div>
      <div class="card" style="margin-top:14px"><h3>Documentação da API (para o técnico do Alpha7)</h3>
<div class="code">Autenticação: cabeçalho  Authorization: Bearer SUA_CHAVE

Atualizar produtos/estoque (cria os que não existem; ?criar=0 só atualiza):
POST ${host}/api/integracao/produtos
[
  { "codigo": "7891", "ean": "7891234567890", "nome": "Dipirona 500mg 10 comp",
    "categoria": "Medicamentos", "apresentacao": "10 comprimidos",
    "preco": 8.90, "preco_de": 12.90, "custo": 4.10, "estoque": 35, "ativo": true }
]

Listar produtos do site:
GET  ${host}/api/integracao/produtos

Buscar pedidos novos/alterados desde um momento (milissegundos):
GET  ${host}/api/integracao/pedidos?desde=1733270400000</div>
      </div>`;
    $('#nk').onclick = async () => {
      const name = prompt('Nome da chave (ex.: Alpha7):', 'Alpha7'); if (name === null) return;
      try { const r = await api('/chaves', { name }); $('#newkey').innerHTML = `<div class="note warn"><b>Copie agora — ela não será mostrada de novo:</b><div class="keybox">${esc(r.key)}</div></div>`; } catch (e) { fail(e); }
    };
    $$('[data-rk]').forEach((b) => (b.onclick = async () => { if (!confirm('Remover esta chave? O sistema que usa ela vai parar de funcionar.')) return; try { await api(`/chaves/${b.dataset.rk}/excluir`, {}); viewIntegracao(v); } catch (e) { fail(e); } }));
  }

  boot();
})();
