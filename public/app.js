// Farmácia Economize — front-end
(() => {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const brl = (c) => 'R$ ' + (c / 100).toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const icon = (n, cls = '') => `<svg class="ic ${cls}"><use href="#i-${n}"/></svg>`;
  const img = (sku) => `/img/produtos/${sku}.webp`;
  const hhmm = (t) => new Date(t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  const CATS = ['Dermocosméticos', 'Higiene e beleza', 'Mamãe e bebê', 'Saúde bucal'];

  const state = {
    products: [], stores: [], account: { signed: false, profile: null, favorites: [] },
    bag: load('eco_bag', []), store: load('eco_store', 'loja1'),
    cat: 'Todas', query: '', chatSeen: load('eco_chat_seen', 0),
  };
  function load(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } }
  function keep(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }

  async function api(url, body) {
    const r = await fetch(url, body === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(data.error || 'Algo deu errado. Tente novamente.'), { status: r.status });
    return data;
  }

  let toastT;
  function toast(msg) {
    const t = $('#toast');
    t.innerHTML = icon('check', 'sm') + esc(msg);
    t.classList.add('on');
    clearTimeout(toastT);
    toastT = setTimeout(() => t.classList.remove('on'), 2400);
  }

  // ---------- destaques ----------
  const SLIDES = [
    { tag: 'Ofertas da semana', a: 'Mais cuidado,', b: 'menos gasto.', p: 'Os essenciais do seu dia a dia com preços que cabem no bolso.', btn: 'Explorar ofertas', act: () => pickCat('Ofertas') },
    { tag: 'Dermocosméticos', a: 'Sua pele,', b: 'seu cuidado.', p: 'Encontre protetor solar e sérum facial na nossa seleção.', btn: 'Ver dermocosméticos', act: () => pickCat('Dermocosméticos') },
    { tag: 'Pertinho de você', a: 'Sua farmácia,', b: 'aqui em Lucas.', p: 'Encontre a unidade Economize mais próxima de você.', btn: 'Conhecer as lojas', act: () => open('lojas') },
  ];
  let slide = 0, slideT;
  function renderSlides() {
    $('#slides').innerHTML = SLIDES.map((s, i) => `
      <div class="slide" aria-hidden="true">
        <span class="pill">${icon('tag')}${esc(s.tag)}</span>
        <h1>${esc(s.a)}<em>${esc(s.b)}</em></h1>
        <p>${esc(s.p)}</p>
        <button class="btn-white" data-slide="${i}">${esc(s.btn)}</button>
      </div>`).join('');
    $('#hero-dots').innerHTML = SLIDES.map((_, i) => `<button aria-label="Destaque ${i + 1}" data-dot="${i}"></button>`).join('');
    $$('[data-slide]').forEach((b) => (b.onclick = () => SLIDES[+b.dataset.slide].act()));
    $$('[data-dot]').forEach((b) => (b.onclick = () => go(+b.dataset.dot)));
    $('#prev').onclick = () => go(slide - 1);
    $('#next').onclick = () => go(slide + 1);
    go(0);
  }
  function go(i) {
    slide = (i + SLIDES.length) % SLIDES.length;
    $$('.slide').forEach((el, k) => { el.classList.toggle('on', k === slide); el.setAttribute('aria-hidden', k !== slide); });
    $$('[data-dot]').forEach((el, k) => el.classList.toggle('on', k === slide));
    clearInterval(slideT);
    slideT = setInterval(() => go(slide + 1), 6500);
  }
  function shine() {
    const m = $('#mascot');
    m.classList.remove('glow'); void m.offsetWidth; m.classList.add('glow');
  }

  // ---------- catálogo ----------
  function pickCat(cat) {
    state.cat = cat;
    $('#cat-select').value = cat === 'Ofertas' ? 'Todas' : cat;
    renderGrid();
    $('#catalogo').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function renderCats() {
    $('#cat-select').innerHTML = ['Todas', ...CATS].map((c) => `<option value="${esc(c)}">${c === 'Todas' ? 'Todas as categorias' : esc(c)}</option>`).join('');
    $('#cat-select').onchange = (e) => { state.cat = e.target.value; renderGrid(); };
    $('#cat-drop').innerHTML = ['Ofertas', ...CATS].map((c) => `<button data-cat="${esc(c)}">${esc(c)}</button>`).join('');
    $('#cat-toggle').onclick = (e) => {
      e.stopPropagation();
      const d = $('#cat-drop'); d.hidden = !d.hidden; e.currentTarget.setAttribute('aria-expanded', !d.hidden);
    };
    document.addEventListener('click', () => { $('#cat-drop').hidden = true; });
  }
  function renderGrid() {
    const q = state.query.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
    const list = state.products.filter((p) => {
      if (state.cat !== 'Todas' && state.cat !== 'Ofertas' && p.category !== state.cat) return false;
      if (state.cat === 'Ofertas' && !(p.previous > p.price)) return false;
      if (q) return (p.name + ' ' + p.category + ' ' + p.description).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().includes(q);
      return true;
    });
    $('#catalog-title').textContent = state.query ? `Resultados para “${state.query}”` : (state.cat === 'Todas' || state.cat === 'Ofertas' ? 'Ofertas em destaque' : state.cat);
    $$('.navlink[data-cat]').forEach((b) => b.classList.toggle('active', b.dataset.cat === state.cat && state.cat !== 'Ofertas'));
    $('#empty').hidden = list.length > 0;
    const favs = state.account.favorites || [];
    $('#grid').innerHTML = list.map((p) => {
      const off = p.previous > p.price ? Math.round((1 - p.price / p.previous) * 100) : 0;
      return `<article class="card">
        <div class="thumb" style="background:${esc(p.tint)}">
          ${off ? `<span class="off">−${off}%</span>` : ''}
          <button class="fav ${favs.includes(p.sku) ? 'on' : ''}" data-fav="${esc(p.sku)}" aria-label="Favoritar ${esc(p.name)}">${icon('heart')}</button>
          <button data-detail="${esc(p.sku)}" aria-label="Detalhes de ${esc(p.name)}" style="width:100%;height:100%"><img src="${img(p.sku)}" alt="${esc(p.name)}" loading="lazy" width="512" height="512"></button>
        </div>
        <div class="card-body">
          <span class="card-cat">${esc(p.category)}</span>
          <button class="card-name" data-detail="${esc(p.sku)}">${esc(p.name)}</button>
          <span class="card-size">${esc(p.size)}</span>
          <div class="card-foot">
            <div>${p.previous > p.price ? `<div class="was">${brl(p.previous)}</div>` : ''}<div class="price">${brl(p.price)}</div></div>
            <button class="add" data-add="${esc(p.sku)}" aria-label="Adicionar ${esc(p.name)} à sacola">${icon('plus')}</button>
          </div>
        </div>
      </article>`;
    }).join('');
  }

  // ---------- sacola ----------
  function bagCount() { return state.bag.reduce((s, i) => s + i.qty, 0); }
  function saveBag() { keep('eco_bag', state.bag); $('#bag-count').textContent = bagCount(); }
  function addToBag(sku) {
    const it = state.bag.find((i) => i.sku === sku);
    if (it) it.qty = Math.min(20, it.qty + 1); else state.bag.push({ sku, qty: 1 });
    saveBag();
    toast('Produto adicionado à sacola');
  }
  async function toggleFav(sku) {
    try {
      const r = await api('/api/loja/favoritos', { sku });
      state.account.favorites = r.favorites;
      renderGrid();
      toast(r.favorites.includes(sku) ? 'Adicionado aos favoritos' : 'Removido dos favoritos');
    } catch (e) { toast(e.message); }
  }

  // ---------- janelas ----------
  const modal = $('#modal'), box = $('#modal-box');
  let current = null, poll = null;
  function head(title) { return `<div class="m-head"><h3>${esc(title)}</h3><button class="x" data-close aria-label="Fechar">${icon('x')}</button></div>`; }
  function show(html, wide) {
    box.innerHTML = html;
    modal.classList.toggle('wide', !!wide);
    if (!modal.open) modal.showModal();
    $$('[data-close]', box).forEach((b) => (b.onclick = closeModal));
  }
  function closeModal() { modal.close(); }
  modal.addEventListener('close', () => { current = null; clearInterval(poll); poll = null; });
  modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });

  function open(name, arg) {
    clearInterval(poll); poll = null;
    current = name;
    ({ lojas, detalhe, sacola, conta, favoritos, pedidos, chat, painel }[name] || (() => {}))(arg);
  }

  function lojas() {
    show(head('Nossas lojas') + `<p class="m-sub">Farmácia Economize em Lucas do Rio Verde, MT.</p>` +
      state.stores.map((s) => `<div class="store">${icon('store')}<div>
        <h4>${esc(s.name)}</h4><p>${icon('pin')}${esc(s.address)}</p>
        <a class="link" href="https://wa.me/${esc(s.whatsapp)}" target="_blank" rel="noopener">Conversar pelo WhatsApp</a></div></div>`).join(''));
  }

  function detalhe(sku) {
    const p = state.products.find((x) => x.sku === sku);
    if (!p) return;
    show(head('Detalhes do produto') + `
      <div class="pd-img" style="background:${esc(p.tint)}"><img src="${img(p.sku)}" alt="${esc(p.name)}"></div>
      <div class="pd-meta">${esc(p.category)} · ${esc(p.size)}</div>
      <div class="pd-name">${esc(p.name)}</div>
      <p class="pd-desc">${esc(p.description)}</p>
      <div class="pd-price"><b>${brl(p.price)}</b>${p.previous > p.price ? `<span class="was">${brl(p.previous)}</span>` : ''}</div>
      <button class="btn" id="pd-add">Adicionar à sacola</button>`);
    $('#pd-add').onclick = () => { addToBag(p.sku); open('sacola'); };
  }

  function sacola() {
    const items = state.bag.map((i) => ({ ...i, p: state.products.find((x) => x.sku === i.sku) })).filter((i) => i.p);
    if (!items.length) {
      show(head('Minha sacola') + `<p class="m-sub">Sua sacola está vazia.</p><button class="btn" data-close>Ver ofertas</button>`);
      return;
    }
    const total = items.reduce((s, i) => s + i.p.price * i.qty, 0);
    const signed = state.account.signed;
    show(head('Minha sacola') + items.map((i) => `
      <div class="bag-item"><img src="${img(i.sku)}" alt="">
        <div><b>${esc(i.p.name)}</b><small>${esc(i.p.size)} · ${brl(i.p.price)}</small>
          <span class="qty"><button data-q="-1" data-s="${esc(i.sku)}" aria-label="Diminuir">${icon('minus')}</button>${i.qty}<button data-q="1" data-s="${esc(i.sku)}" aria-label="Aumentar">${icon('plus')}</button></span></div>
        <b>${brl(i.p.price * i.qty)}</b></div>`).join('') + `
      <label class="field"><span style="font-weight:400">Unidade de retirada</span>
        <select id="bag-store">${state.stores.map((s) => `<option value="${esc(s.id)}" ${s.id === state.store ? 'selected' : ''}>${esc(s.name)} · ${esc(s.address)}</option>`).join('')}</select></label>
      <div class="total"><span>Total</span><b>${brl(total)}</b></div>
      <div class="note">Compra demonstrativa com retirada na unidade escolhida. Nenhuma cobrança será realizada.</div>
      <p class="err" id="bag-err"></p>
      <button class="btn" id="bag-go">${signed ? 'Fazer pedido para retirada' : 'Continuar para o cadastro'}</button>`);
    $$('[data-q]', box).forEach((b) => (b.onclick = () => {
      const it = state.bag.find((x) => x.sku === b.dataset.s);
      it.qty += +b.dataset.q;
      if (it.qty <= 0) state.bag = state.bag.filter((x) => x !== it);
      if (it.qty > 20) it.qty = 20;
      saveBag(); sacola();
    }));
    $('#bag-store').onchange = (e) => { state.store = e.target.value; keep('eco_store', state.store); };
    $('#bag-go').onclick = async (e) => {
      if (!state.account.signed) return open('conta', 'sacola');
      e.target.disabled = true;
      try {
        const o = await api('/api/loja/pedidos', { items: state.bag, store: state.store });
        state.bag = []; saveBag();
        show(head('Pedido recebido!') + `<p class="m-sub">Pedido <b>${esc(o.id)}</b> no valor de <b>${brl(o.total)}</b>.</p>
          <div class="note">Retirada em ${esc(o.storeName)}. Nossa equipe vai separar seus produtos.</div>
          <button class="btn" id="see-orders">Ver meus pedidos</button>`);
        $('#see-orders').onclick = () => open('pedidos');
      } catch (err) { $('#bag-err').textContent = err.message; e.target.disabled = false; }
    };
  }

  function conta(next) {
    const p = state.account.profile;
    show(head('Minha conta') + `
      <p class="m-sub">${p ? 'Seus dados para retirada dos pedidos.' : 'Informe seu nome e telefone para fazer seu primeiro pedido.'}</p>
      <form id="acc-form">
        <label class="field"><span>Nome completo</span><input name="name" autocomplete="name" required value="${esc(p?.name || '')}"></label>
        <label class="field"><span>Telefone com DDD</span><input name="phone" type="tel" autocomplete="tel" required placeholder="(65) 99999-9999" value="${esc(p?.phone || '')}"></label>
        <p class="err" id="acc-err"></p>
        <button class="btn" type="submit">Salvar cadastro</button>
      </form>
      <div class="links2"><button class="link" id="go-orders">Meus pedidos</button><button class="link" id="go-favs">Favoritos</button></div>`);
    const f = $('#acc-form');
    f.phone.oninput = () => {
      const d = f.phone.value.replace(/\D/g, '').slice(0, 11);
      f.phone.value = d.length > 6 ? `(${d.slice(0, 2)}) ${d.slice(2, d.length - 4)}-${d.slice(-4)}` : d.length > 2 ? `(${d.slice(0, 2)}) ${d.slice(2)}` : d;
    };
    f.onsubmit = async (e) => {
      e.preventDefault();
      try {
        const r = await api('/api/loja/conta', { name: f.name.value, phone: f.phone.value });
        Object.assign(state.account, r);
        updateAccountLabel();
        toast('Cadastro salvo');
        if (next === 'sacola') open('sacola'); else closeModal();
      } catch (err) { $('#acc-err').textContent = err.message; }
    };
    $('#go-orders').onclick = () => open('pedidos');
    $('#go-favs').onclick = () => open('favoritos');
  }
  function updateAccountLabel() {
    const n = state.account.profile?.name;
    $('#conta-label').textContent = n ? 'Olá, ' + n.split(' ')[0] : 'Meu cadastro';
  }

  async function pedidos() {
    show(head('Meus pedidos') + `<p class="m-sub">Carregando…</p>`);
    try {
      const list = await api('/api/loja/pedidos');
      if (current !== 'pedidos') return;
      show(head('Meus pedidos') + (list.length ? list.map((o) => `
        <div class="order"><div class="order-top"><span>${esc(o.id)}</span><span class="status">${esc(o.status)}</span></div>
          <div class="muted">${new Date(o.created).toLocaleString('pt-BR')} · ${esc(o.storeName)}</div>
          <div>${o.items.map((i) => `${i.qty}× ${esc(i.name)}`).join(', ')}</div>
          <b>${brl(o.total)}</b></div>`).join('') : `<p class="m-sub">Você ainda não fez pedidos.</p>`));
    } catch (e) { show(head('Meus pedidos') + `<p class="err">${esc(e.message)}</p>`); }
  }

  function favoritos() {
    const favs = state.products.filter((p) => (state.account.favorites || []).includes(p.sku));
    show(head('Meus favoritos') + (favs.length ? favs.map((p) => `
      <div class="bag-item"><img src="${img(p.sku)}" alt=""><div><b>${esc(p.name)}</b><small>${esc(p.size)} · ${brl(p.price)}</small></div>
        <button class="add" data-fadd="${esc(p.sku)}" aria-label="Adicionar à sacola">${icon('plus')}</button></div>`).join('')
      : `<p class="m-sub">Toque no coração dos produtos para guardá-los aqui.</p>`));
    $$('[data-fadd]', box).forEach((b) => (b.onclick = () => addToBag(b.dataset.fadd)));
  }

  // chat do cliente
  function msgsHtml(list, mine, empty) {
    if (!list.length) return `<p class="hint">${esc(empty)}</p>`;
    return list.map((m) => `<div class="msg ${m.from === mine ? 'me' : 'them'}">${esc(m.text)}<small>${m.from === 'equipe' ? 'Equipe Economize' : 'Cliente'} · ${hhmm(m.at)}</small></div>`).join('');
  }
  function fillMsgs(el, html) {
    const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 40;
    if (el.dataset.h === html) return;
    el.dataset.h = html; el.innerHTML = html;
    if (atBottom || !el.dataset.scrolled) { el.scrollTop = el.scrollHeight; el.dataset.scrolled = 1; }
  }
  function composer(id) {
    return `<form class="composer" id="${id}"><input name="t" placeholder="Escreva sua mensagem..." autocomplete="off" maxlength="1000"><button type="submit" aria-label="Enviar" disabled>${icon('send')}</button></form>`;
  }
  function wireComposer(form, send) {
    const btn = form.querySelector('button');
    form.t.oninput = () => (btn.disabled = !form.t.value.trim());
    form.onsubmit = async (e) => {
      e.preventDefault();
      const t = form.t.value.trim(); if (!t) return;
      btn.disabled = true;
      try { await send(t); form.t.value = ''; } catch (err) { toast(err.message); btn.disabled = false; }
      form.t.focus();
    };
  }
  function chat() {
    show(head('Atendimento Economize') + `
      <div class="chat-head">${icon('headset')}<div><b>Equipe Economize</b><small>Mensagens sobre produtos, retirada e pedidos.</small></div></div>
      <div class="msgs" id="c-msgs"><p class="hint">Como podemos ajudar? Escreva sua primeira mensagem.</p></div>` + composer('c-form'));
    const el = $('#c-msgs');
    const refresh = async () => {
      try {
        const r = await api('/api/loja/chat');
        if (current !== 'chat') return;
        fillMsgs(el, msgsHtml(r.messages, 'cliente', 'Como podemos ajudar? Escreva sua primeira mensagem.'));
        markSeen(r.messages);
      } catch {}
    };
    wireComposer($('#c-form'), async (t) => {
      const r = await api('/api/loja/chat', { text: t });
      fillMsgs(el, msgsHtml(r.messages, 'cliente', ''));
      markSeen(r.messages);
    });
    refresh();
    poll = setInterval(refresh, 4000);
    $('#c-form').t.focus();
  }
  function markSeen(msgs) {
    const last = msgs.filter((m) => m.from === 'equipe').pop();
    if (last) { state.chatSeen = last.at; keep('eco_chat_seen', last.at); }
    $('#chat-dot').hidden = true;
  }
  async function checkReplies() {
    if (current === 'chat') return;
    try {
      const r = await api('/api/loja/chat');
      const last = r.messages.filter((m) => m.from === 'equipe').pop();
      $('#chat-dot').hidden = !(last && last.at > state.chatSeen);
    } catch {}
  }

  // painel de atendimento
  async function painel(tab = 'conversas') {
    if (!state.account.staff) {
      show(head('Painel de atendimento') + `
        <p class="m-sub">Área da equipe Economize. Entre com a senha do painel.</p>
        <form id="adm-form"><label class="field"><span>Senha</span><input name="senha" type="password" autocomplete="current-password" required></label>
        <p class="err" id="adm-err"></p><button class="btn">Entrar</button></form>`);
      $('#adm-form').onsubmit = async (e) => {
        e.preventDefault();
        try {
          await api('/api/painel/entrar', { senha: e.target.senha.value });
          state.account.staff = true; painel();
        } catch (err) { $('#adm-err').textContent = err.message; }
      };
      return;
    }
    const tabs = `<div class="tabs"><button data-tab="conversas" class="${tab === 'conversas' ? 'on' : ''}">Conversas</button><button data-tab="pedidos" class="${tab === 'pedidos' ? 'on' : ''}">Pedidos</button><button data-tab="sair" style="margin-left:auto">Sair</button></div>`;
    const bindTabs = () => $$('[data-tab]', box).forEach((b) => (b.onclick = async () => {
      if (b.dataset.tab === 'sair') { await api('/api/painel/sair', {}).catch(() => {}); state.account.staff = false; closeModal(); toast('Você saiu do painel'); return; }
      painel(b.dataset.tab);
    }));
    if (tab === 'pedidos') {
      show(head('Painel de atendimento') + tabs + `<div class="orders-list" id="adm-orders"><p class="m-sub">Carregando…</p></div>`, true);
      bindTabs();
      const statuses = ['Recebido', 'Separando', 'Pronto para retirada', 'Retirado', 'Cancelado'];
      const load = async () => {
        try {
          const list = await api('/api/painel/pedidos');
          if (current !== 'painel' || !$('#adm-orders')) return;
          if (document.activeElement && document.activeElement.tagName === 'SELECT') return;
          $('#adm-orders').innerHTML = list.length ? list.map((o) => `
            <div class="order"><div class="order-top"><span>${esc(o.id)} · ${esc(o.customer.name)} · ${esc(o.customer.phone)}</span>
              <select data-o="${esc(o.id)}">${statuses.map((s) => `<option ${s === o.status ? 'selected' : ''}>${s}</option>`).join('')}</select></div>
              <div class="muted">${new Date(o.created).toLocaleString('pt-BR')} · ${esc(o.storeName)}</div>
              <div>${o.items.map((i) => `${i.qty}× ${esc(i.name)}`).join(', ')} — <b>${brl(o.total)}</b></div></div>`).join('') : `<p class="m-sub">Nenhum pedido ainda.</p>`;
          $$('[data-o]', box).forEach((s) => (s.onchange = async () => {
            try { await api('/api/painel/pedidos/' + s.dataset.o, { status: s.value }); toast('Status atualizado'); s.blur(); } catch (e) { toast(e.message); }
          }));
        } catch (e) { if (e.status === 401) { state.account.staff = false; painel(); } }
      };
      load(); poll = setInterval(load, 8000);
      return;
    }
    show(head('Painel de atendimento') + tabs + `
      <div class="panel"><div class="convs" id="adm-convs"><p class="hint" style="padding:10px">Carregando…</p></div>
        <div><div class="chat-head">${icon('headset')}<div><b id="adm-name">Selecione uma conversa</b><small id="adm-phone">As mensagens dos clientes aparecem aqui.</small></div></div>
          <div class="msgs" id="adm-msgs"><p class="hint">As mensagens da conversa aparecerão aqui.</p></div>${composer('adm-form')}</div></div>`, true);
    bindTabs();
    let sel = null, convs = [];
    const el = $('#adm-msgs');
    const loadConv = async () => {
      if (!sel) return;
      try { const r = await api('/api/painel/conversas/' + sel); fillMsgs(el, msgsHtml(r.messages, 'equipe', 'Sem mensagens.')); } catch {}
    };
    const loadList = async () => {
      try {
        convs = await api('/api/painel/conversas');
        if (current !== 'painel' || !$('#adm-convs')) return;
        $('#adm-convs').innerHTML = convs.length ? convs.map((c) => `
          <button class="conv ${c.id === sel ? 'on' : ''}" data-c="${esc(c.id)}"><b>${esc(c.name)}${c.unread && c.id !== sel ? `<span class="unread">${c.unread}</span>` : ''}</b>
          <span>${c.lastFrom === 'equipe' ? 'Você: ' : ''}${esc(c.last)}</span></button>`).join('') : `<p class="hint" style="padding:10px">Nenhuma conversa ainda.</p>`;
        $$('[data-c]', box).forEach((b) => (b.onclick = () => {
          sel = b.dataset.c; el.dataset.scrolled = ''; el.dataset.h = '';
          const c = convs.find((x) => x.id === sel);
          $('#adm-name').textContent = c.name; $('#adm-phone').textContent = c.phone || 'Sem cadastro';
          loadConv(); loadList();
        }));
        loadConv();
      } catch (e) { if (e.status === 401) { state.account.staff = false; painel(); } }
    };
    wireComposer($('#adm-form'), async (t) => {
      if (!sel) throw new Error('Selecione uma conversa primeiro.');
      const r = await api('/api/painel/conversas/' + sel, { text: t });
      fillMsgs(el, msgsHtml(r.messages, 'equipe', ''));
      loadList();
    });
    loadList(); poll = setInterval(loadList, 4000);
  }

  // ---------- eventos gerais ----------
  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-open],[data-cat],[data-detail],[data-add],[data-fav]');
    if (!t || box.contains(t) && !t.matches('[data-open]')) return;
    if (t.dataset.open) open(t.dataset.open);
    else if (t.dataset.cat) pickCat(t.dataset.cat);
    else if (t.dataset.detail) open('detalhe', t.dataset.detail);
    else if (t.dataset.add) addToBag(t.dataset.add);
    else if (t.dataset.fav) toggleFav(t.dataset.fav);
  });
  let searchT;
  $('#search').addEventListener('input', (e) => {
    clearTimeout(searchT);
    searchT = setTimeout(() => { state.query = e.target.value.trim(); renderGrid(); }, 150);
  });
  $('#search').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('#catalogo').scrollIntoView({ behavior: 'smooth' }); });
  $('#mascot').addEventListener('click', shine);

  async function init() {
    renderSlides(); renderCats(); saveBag();
    setTimeout(shine, 900);
    try {
      const [products, stores, account] = await Promise.all([api('/api/loja/catalogo'), api('/api/loja/lojas'), api('/api/loja/conta')]);
      state.products = products; state.stores = stores; state.account = account;
      state.bag = state.bag.filter((i) => products.some((p) => p.sku === i.sku)); saveBag();
      updateAccountLabel(); renderGrid();
      if (location.hash === '#painel') open('painel');
      checkReplies(); setInterval(checkReplies, 15000);
    } catch (e) { $('#empty').hidden = false; $('#empty').textContent = 'Não foi possível carregar os produtos. Atualize a página.'; }
  }
  init();
})();
