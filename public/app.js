// Farmácia Economize — loja
(() => {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const brl = (c) => 'R$ ' + ((c || 0) / 100).toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const icon = (n, cls = '') => `<svg class="ic ${cls}"><use href="#i-${n}"/></svg>`;
  const img = (p) => (p && p.image) || '/img/marca/economize.png';
  const hhmm = (t) => new Date(t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

  const state = {
    cfg: { slides: [], stores: [], neighborhoods: [], pickup: true, delivery: false, pay_on_delivery: true, pay_online: false },
    products: [], account: { signed: false, profile: null, favorites: [] },
    bag: load('eco_bag', []), checkout: load('eco_checkout', { fulfillment: '', store: '', neighborhood: '', address: {}, payment: '', change_for: '', notes: '' }),
    cat: 'Todas', query: '', chatSeen: load('eco_chat_seen', 0),
  };
  function load(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } }
  function keep(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
  const prod = (sku) => state.products.find((p) => p.sku === sku);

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
    toastT = setTimeout(() => t.classList.remove('on'), 2600);
  }

  // ---------- destaques ----------
  let slide = 0, slideT;
  function runAction(a) {
    a = String(a || '');
    if (a === 'ofertas') pickCat('Ofertas');
    else if (a === 'lojas') open('lojas');
    else if (a === 'chat') open('chat');
    else if (a.startsWith('cat:')) pickCat(a.slice(4));
    else if (a.startsWith('busca:')) { $('#search').value = a.slice(6); state.query = a.slice(6); renderGrid(); $('#catalogo').scrollIntoView({ behavior: 'smooth' }); }
    else pickCat('Ofertas');
  }
  function renderSlides() {
    const S = state.cfg.slides.length ? state.cfg.slides : [{ tag: 'Ofertas', a: 'Mais cuidado,', b: 'menos gasto.', p: '', btn: 'Ver ofertas', action: 'ofertas' }];
    $('#slides').innerHTML = S.map((s, i) => `
      <div class="slide" aria-hidden="true">
        ${s.tag ? `<span class="pill">${icon('tag')}${esc(s.tag)}</span>` : ''}
        <h1>${esc(s.a)}<em>${esc(s.b)}</em></h1>
        ${s.p ? `<p>${esc(s.p)}</p>` : ''}
        ${s.btn ? `<button class="btn-white" data-slide="${i}">${esc(s.btn)}</button>` : ''}
      </div>`).join('');
    $('#hero-dots').innerHTML = S.map((_, i) => `<button aria-label="Destaque ${i + 1}" data-dot="${i}"></button>`).join('');
    $$('[data-slide]').forEach((b) => (b.onclick = () => runAction(S[+b.dataset.slide].action)));
    $$('[data-dot]').forEach((b) => (b.onclick = () => go(+b.dataset.dot)));
    $('#prev').onclick = () => go(slide - 1);
    $('#next').onclick = () => go(slide + 1);
    $('.hero-arrows').hidden = S.length < 2;
    go(0);
  }
  function go(i) {
    const n = $$('.slide').length;
    slide = (i + n) % n;
    $$('.slide').forEach((el, k) => { el.classList.toggle('on', k === slide); el.setAttribute('aria-hidden', k !== slide); });
    $$('[data-dot]').forEach((el, k) => el.classList.toggle('on', k === slide));
    clearInterval(slideT);
    if (n > 1) slideT = setInterval(() => go(slide + 1), 6500);
  }
  function shine() { const m = $('#mascot'); m.classList.remove('glow'); void m.offsetWidth; m.classList.add('glow'); }

  // ---------- catálogo ----------
  const cats = () => [...new Set(state.products.map((p) => p.category))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
  function pickCat(cat) {
    state.cat = cat;
    $('#cat-select').value = cats().includes(cat) ? cat : 'Todas';
    renderGrid();
    $('#catalogo').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function renderCats() {
    const C = cats();
    $('#cat-select').innerHTML = ['Todas', ...C].map((c) => `<option value="${esc(c)}">${c === 'Todas' ? 'Todas as categorias' : esc(c)}</option>`).join('');
    $('#cat-select').onchange = (e) => { state.cat = e.target.value; renderGrid(); };
    $('#cat-drop').innerHTML = ['Ofertas', ...C].map((c) => `<button data-cat="${esc(c)}">${esc(c)}</button>`).join('');
    $$('.navlink[data-cat]').forEach((b) => { if (b.dataset.cat !== 'Ofertas') b.hidden = !C.includes(b.dataset.cat); });
  }
  $('#cat-toggle').onclick = (e) => { e.stopPropagation(); const d = $('#cat-drop'); d.hidden = !d.hidden; e.currentTarget.setAttribute('aria-expanded', !d.hidden); };
  document.addEventListener('click', () => { $('#cat-drop').hidden = true; });

  function renderChips() {
    const count = (c) => state.products.filter((p) => (c === 'Ofertas' ? p.previous > p.price : p.category === c)).length;
    const all = [['Todas', 'Todos', state.products.length], ['Ofertas', 'Ofertas', count('Ofertas')], ...cats().map((c) => [c, c, count(c)])];
    $('#chips').innerHTML = all.filter((x) => x[2] > 0 || x[0] === 'Todas').map(([k, t, n]) => `<button class="chip ${state.cat === k ? 'on' : ''}" data-chip="${esc(k)}">${esc(t)}<i>${n}</i></button>`).join('');
    $$('[data-chip]').forEach((b) => (b.onclick = () => { state.cat = b.dataset.chip; $('#cat-select').value = cats().includes(state.cat) ? state.cat : 'Todas'; renderGrid(); }));
  }
  function renderGrid() {
    renderChips();
    const q = norm(state.query);
    const list = state.products.filter((p) => {
      if (state.cat === 'Ofertas' && !(p.previous > p.price)) return false;
      if (state.cat !== 'Todas' && state.cat !== 'Ofertas' && p.category !== state.cat) return false;
      if (q) return q.split(/\s+/).every((w) => norm(p.name + ' ' + p.category + ' ' + p.size + ' ' + p.description).includes(w));
      return true;
    });
    $('#catalog-title').textContent = state.query ? `Resultados para “${state.query}”` : state.cat === 'Todas' ? 'Ofertas em destaque' : state.cat === 'Ofertas' ? 'Ofertas da semana' : state.cat;
    $$('.navlink[data-cat]').forEach((b) => b.classList.toggle('active', b.dataset.cat === state.cat && state.cat !== 'Ofertas'));
    $('#empty').hidden = list.length > 0;
    $('#empty').textContent = 'Nenhum produto encontrado.';
    const favs = state.account.favorites || [];
    $('#grid').innerHTML = list.slice(0, 400).map((p) => {
      const off = p.previous > p.price ? Math.round((1 - p.price / p.previous) * 100) : 0;
      return `<article class="card ${p.available ? '' : 'soldout'}">
        <div class="thumb" style="background:${esc(p.tint)}">
          ${off ? `<span class="off">−${off}%</span>` : ''}${!p.available ? '<span class="off gray">Esgotado</span>' : ''}
          <button class="fav ${favs.includes(p.sku) ? 'on' : ''}" data-fav="${esc(p.sku)}" aria-label="Favoritar ${esc(p.name)}">${icon('heart')}</button>
          <button data-detail="${esc(p.sku)}" aria-label="Detalhes de ${esc(p.name)}" style="width:100%;height:100%"><img src="${esc(img(p))}" alt="${esc(p.name)}" loading="lazy" width="512" height="512"></button>
        </div>
        <div class="card-body">
          <span class="card-cat">${esc(p.category)}</span>
          <button class="card-name" data-detail="${esc(p.sku)}">${esc(p.name)}</button>
          <span class="card-size">${esc(p.size)}${p.low ? ' · <b class="low">últimas unidades</b>' : ''}</span>
          <div class="card-foot">
            <div>${off ? `<div class="was">${brl(p.previous)}</div><span class="save">economize ${brl(p.previous - p.price)}</span>` : ''}<div class="price">${brl(p.price)}</div></div>
            ${inBag(p.sku) ? `<span class="stepper"><button data-dec="${esc(p.sku)}" aria-label="Diminuir">${icon('minus')}</button><b>${inBag(p.sku)}</b><button data-add="${esc(p.sku)}" aria-label="Aumentar">${icon('plus')}</button></span>` : `<button class="add" data-add="${esc(p.sku)}" ${p.available ? '' : 'disabled'} aria-label="Adicionar ${esc(p.name)} à sacola">${icon('plus')}</button>`}
          </div>
        </div>
      </article>`;
    }).join('');
  }

  // ---------- sacola ----------
  const bagItems = () => state.bag.map((i) => ({ ...i, p: prod(i.sku) })).filter((i) => i.p);
  const bagCount = () => state.bag.reduce((s, i) => s + i.qty, 0);
  const inBag = (sku) => (state.bag.find((i) => i.sku === sku) || {}).qty || 0;
  function decBag(sku) {
    const it = state.bag.find((i) => i.sku === sku); if (!it) return;
    it.qty -= 1; if (it.qty <= 0) state.bag = state.bag.filter((x) => x !== it);
    saveBag();
  }
  const subtotal = () => bagItems().reduce((s, i) => s + i.p.price * i.qty, 0);
  function saveBag() {
    keep('eco_bag', state.bag);
    const n = bagCount(), bb = $('#bagbar');
    $('#bag-count').textContent = n;
    bb.hidden = !n || !state.products.length;
    $('#bagbar-n').textContent = n + (n === 1 ? ' item' : ' itens');
    $('#bagbar-t').textContent = brl(subtotal());
    document.body.classList.toggle('has-bag', !bb.hidden);
    if (state.products.length) renderGrid();
  }
  function addToBag(sku) {
    const p = prod(sku);
    if (!p || !p.available) return toast('Produto esgotado');
    const it = state.bag.find((i) => i.sku === sku);
    if (it) it.qty = Math.min(50, it.qty + 1); else state.bag.push({ sku, qty: 1 });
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
  const head = (title, back) => `<div class="m-head">${back ? `<button class="x" data-back="${back}" aria-label="Voltar">${icon('left')}</button>` : ''}<h3>${esc(title)}</h3><button class="x" data-close aria-label="Fechar">${icon('x')}</button></div>`;
  function show(html) {
    box.innerHTML = html;
    if (!modal.open) modal.showModal();
    $$('[data-close]', box).forEach((b) => (b.onclick = () => modal.close()));
    $$('[data-back]', box).forEach((b) => (b.onclick = () => open(b.dataset.back)));
    box.scrollTop = 0;
  }
  modal.addEventListener('close', () => { current = null; clearInterval(poll); poll = null; });
  modal.addEventListener('click', (e) => { if (e.target === modal) modal.close(); });
  function open(name, arg) {
    clearInterval(poll); poll = null; current = name;
    const v = { lojas, detalhe, sacola, entrega, pagamento, conta, favoritos, pedidos, pedido, chat }[name];
    if (v) v(arg);
  }

  function lojas() {
    show(head('Nossas lojas') + `<p class="m-sub">Farmácia Economize em ${esc(state.cfg.city || 'Lucas do Rio Verde, MT')}.</p>` +
      state.cfg.stores.map((s) => `<div class="store">${icon('store')}<div>
        <h4>${esc(s.name)}</h4><p>${icon('pin')}${esc(s.address)}</p>${s.hours ? `<p>${icon('clock')}${esc(s.hours)}</p>` : ''}
        ${s.whatsapp ? `<a class="link" href="https://wa.me/${esc(s.whatsapp)}" target="_blank" rel="noopener">Conversar pelo WhatsApp</a>` : ''}</div></div>`).join(''));
  }
  function detalhe(sku) {
    const p = prod(sku); if (!p) return;
    show(head('Detalhes do produto') + `
      <div class="pd-img" style="background:${esc(p.tint)}"><img src="${esc(img(p))}" alt="${esc(p.name)}"></div>
      <div class="pd-meta">${esc(p.category)}${p.size ? ' · ' + esc(p.size) : ''}</div>
      <div class="pd-name">${esc(p.name)}</div>
      ${p.description ? `<p class="pd-desc">${esc(p.description)}</p>` : ''}
      <div class="pd-price"><b>${brl(p.price)}</b>${p.previous > p.price ? `<span class="was">${brl(p.previous)}</span>` : ''}</div>
      <button class="btn" id="pd-add" ${p.available ? '' : 'disabled'}>${p.available ? 'Adicionar à sacola' : 'Esgotado'}</button>`);
    if (p.available) $('#pd-add').onclick = () => { addToBag(p.sku); open('sacola'); };
  }

  function sacola() {
    const items = bagItems();
    if (!items.length) return show(head('Minha sacola') + `<p class="m-sub">Sua sacola está vazia.</p><button class="btn" data-close>Ver ofertas</button>`);
    show(head('Minha sacola') + items.map((i) => `
      <div class="bag-item"><img src="${esc(img(i.p))}" alt="">
        <div><b>${esc(i.p.name)}</b><small>${esc(i.p.size)} · ${brl(i.p.price)}</small>
          <span class="qty"><button data-q="-1" data-s="${esc(i.sku)}" aria-label="Diminuir">${icon('minus')}</button>${i.qty}<button data-q="1" data-s="${esc(i.sku)}" aria-label="Aumentar">${icon('plus')}</button></span></div>
        <b>${brl(i.p.price * i.qty)}</b></div>`).join('') + `
      <div class="total"><span>Subtotal</span><b>${brl(subtotal())}</b></div>
      <button class="btn" id="bag-go">Continuar</button>`);
    $$('[data-q]', box).forEach((b) => (b.onclick = () => {
      const it = state.bag.find((x) => x.sku === b.dataset.s);
      it.qty = Math.min(50, it.qty + +b.dataset.q);
      if (it.qty <= 0) state.bag = state.bag.filter((x) => x !== it);
      saveBag(); sacola();
    }));
    $('#bag-go').onclick = () => (state.account.signed ? open('entrega') : open('conta', 'entrega'));
  }

  // passo 2: retirada ou entrega
  function entrega() {
    const c = state.checkout, cfg = state.cfg;
    if (!c.fulfillment || (c.fulfillment === 'entrega' && !cfg.delivery) || (c.fulfillment === 'retirada' && !cfg.pickup)) c.fulfillment = cfg.pickup ? 'retirada' : 'entrega';
    if (!c.store || !cfg.stores.some((s) => s.id === c.store)) c.store = cfg.stores[0]?.id || '';
    const p = state.account.profile || {};
    if (!c.neighborhood && p.neighborhood_id) c.neighborhood = String(p.neighborhood_id);
    const a = c.address || {};
    const hood = cfg.neighborhoods.find((n) => String(n.id) === String(c.neighborhood));
    show(head('Como você quer receber?', 'sacola') + `
      <div class="choice">
        ${cfg.pickup ? `<label class="opt ${c.fulfillment === 'retirada' ? 'on' : ''}"><input type="radio" name="ful" value="retirada" ${c.fulfillment === 'retirada' ? 'checked' : ''}>${icon('store')}<span><b>Retirar na loja</b><small>Grátis</small></span></label>` : ''}
        ${cfg.delivery ? `<label class="opt ${c.fulfillment === 'entrega' ? 'on' : ''}"><input type="radio" name="ful" value="entrega" ${c.fulfillment === 'entrega' ? 'checked' : ''}>${icon('truck')}<span><b>Receber em casa</b><small>Taxa por bairro</small></span></label>` : ''}
      </div>
      <form id="ful-form">
      ${c.fulfillment === 'retirada' ? `
        <label class="field"><span>Unidade de retirada</span>
          <select name="store">${cfg.stores.map((s) => `<option value="${esc(s.id)}" ${s.id === c.store ? 'selected' : ''}>${esc(s.name)} · ${esc(s.address)}</option>`).join('')}</select></label>` : `
        <label class="field"><span>Bairro</span>
          <select name="neighborhood" required><option value="">Escolha seu bairro</option>${cfg.neighborhoods.map((n) => `<option value="${n.id}" ${String(n.id) === String(c.neighborhood) ? 'selected' : ''}>${esc(n.name)} — ${n.fee ? brl(n.fee) : 'grátis'}</option>`).join('')}</select></label>
        ${hood ? `<p class="hint-line">${icon('truck', 'sm')} Entrega em ${esc(hood.eta || 'até 1 hora')} · taxa ${hood.fee ? brl(hood.fee) : 'grátis'}${hood.min_order ? ` · pedido mínimo ${brl(hood.min_order)}` : ''}</p>` : ''}
        <div class="row2"><label class="field"><span>Rua / avenida</span><input name="street" required maxlength="120" value="${esc(a.street || '')}" autocomplete="address-line1"></label>
        <label class="field" style="max-width:110px"><span>Número</span><input name="number" required maxlength="20" value="${esc(a.number || '')}"></label></div>
        <label class="field"><span>Complemento <i>(opcional)</i></span><input name="complement" maxlength="80" value="${esc(a.complement || '')}" placeholder="Apto, bloco, casa..."></label>
        <label class="field"><span>Ponto de referência <i>(opcional)</i></span><input name="reference" maxlength="120" value="${esc(a.reference || '')}"></label>
        <p class="muted small">Não encontrou seu bairro? Fale com a gente pelo chat ou escolha retirar na loja.</p>`}
        <p class="err" id="ful-err"></p>
        <button class="btn" type="submit">Ir para o pagamento</button>
      </form>`);
    $$('input[name=ful]', box).forEach((r) => (r.onchange = () => { saveForm(); c.fulfillment = r.value; keep('eco_checkout', c); entrega(); }));
    const f = $('#ful-form');
    const saveForm = () => {
      if (f.store) c.store = f.store.value;
      if (f.neighborhood) { c.neighborhood = f.neighborhood.value; c.address = { street: f.street.value, number: f.number.value, complement: f.complement.value, reference: f.reference.value }; }
      keep('eco_checkout', c);
    };
    if (f.neighborhood) f.neighborhood.onchange = () => { saveForm(); entrega(); };
    f.onsubmit = (e) => {
      e.preventDefault(); saveForm();
      if (c.fulfillment === 'entrega') {
        const h = cfg.neighborhoods.find((n) => String(n.id) === String(c.neighborhood));
        if (!h) return ($('#ful-err').textContent = 'Escolha seu bairro.');
        if (h.min_order && subtotal() < h.min_order) return ($('#ful-err').textContent = `Pedido mínimo para ${h.name}: ${brl(h.min_order)}.`);
      }
      if (cfg.min_order && subtotal() < cfg.min_order) return ($('#ful-err').textContent = `Pedido mínimo: ${brl(cfg.min_order)}.`);
      open('pagamento');
    };
  }

  // passo 3: pagamento e confirmação
  function pagamento() {
    const c = state.checkout, cfg = state.cfg;
    const opts = [];
    if (cfg.pay_online) opts.push(['online', 'card', 'Pagar agora pelo site', 'Pix, cartão de crédito ou débito (Mercado Pago)']);
    if (cfg.pay_on_delivery) {
      const when = c.fulfillment === 'entrega' ? 'na entrega' : 'na retirada';
      opts.push(['pix', 'tag', `Pix ${when}`, 'Pague com Pix na hora']);
      opts.push(['cartao', 'card', `Cartão ${when}`, 'Crédito ou débito na maquininha']);
      opts.push(['dinheiro', 'bag', `Dinheiro ${when}`, 'Informe se precisa de troco']);
    }
    if (!opts.some((o) => o[0] === c.payment)) c.payment = opts[0]?.[0] || '';
    const hood = c.fulfillment === 'entrega' ? cfg.neighborhoods.find((n) => String(n.id) === String(c.neighborhood)) : null;
    const fee = hood ? hood.fee : 0, sub = subtotal(), total = sub + fee;
    const store = cfg.stores.find((s) => s.id === c.store);
    const p = state.account.profile || {};
    show(head('Pagamento', 'entrega') + `
      <div class="choice col">${opts.map(([v, ic, t, d]) => `<label class="opt ${c.payment === v ? 'on' : ''}"><input type="radio" name="pay" value="${v}" ${c.payment === v ? 'checked' : ''}>${icon(ic)}<span><b>${t}</b><small>${d}</small></span></label>`).join('')}</div>
      ${c.payment === 'dinheiro' ? `<label class="field"><span>Troco para quanto? <i>(opcional)</i></span><input id="change" inputmode="decimal" placeholder="Ex.: 100,00" value="${esc(c.change_for || '')}"></label>` : ''}
      <label class="field"><span>Observações <i>(opcional)</i></span><input id="notes" maxlength="300" value="${esc(c.notes || '')}" placeholder="Algum recado para a farmácia?"></label>
      <div class="summary">
        <div><span>${esc(p.name || '')} · ${esc(p.phone || '')}</span></div>
        <div><span>${c.fulfillment === 'entrega' ? `Entrega: ${esc(hood?.name || '')} — ${esc((c.address || {}).street || '')}, ${esc((c.address || {}).number || '')}` : `Retirada: ${esc(store ? store.name + ' · ' + store.address : '')}`}</span></div>
        <div class="srow"><span>Produtos (${bagCount()})</span><span>${brl(sub)}</span></div>
        ${c.fulfillment === 'entrega' ? `<div class="srow"><span>Entrega</span><span>${fee ? brl(fee) : 'Grátis'}</span></div>` : ''}
        <div class="srow big"><span>Total</span><b>${brl(total)}</b></div>
      </div>
      <p class="err" id="pay-err"></p>
      <button class="btn" id="pay-go">${c.payment === 'online' ? 'Fazer pedido e pagar' : 'Confirmar pedido'}</button>`);
    $$('input[name=pay]', box).forEach((r) => (r.onchange = () => { c.payment = r.value; keep('eco_checkout', c); pagamento(); }));
    $('#pay-go').onclick = async (e) => {
      c.notes = $('#notes').value; if ($('#change')) c.change_for = $('#change').value;
      keep('eco_checkout', c);
      const change = c.payment === 'dinheiro' && c.change_for ? Math.round(parseFloat(String(c.change_for).replace(/\./g, '').replace(',', '.')) * 100) || 0 : 0;
      if (change && change < total) return ($('#pay-err').textContent = 'O troco precisa ser maior que o total.');
      e.target.disabled = true; e.target.textContent = 'Enviando...';
      try {
        const r = await api('/api/loja/pedidos', {
          items: state.bag, fulfillment: c.fulfillment, store: c.store, neighborhood: c.neighborhood, address: c.address,
          payment: c.payment, change_for: change, notes: c.notes,
        });
        state.bag = []; saveBag(); c.notes = ''; c.change_for = ''; keep('eco_checkout', c);
        loadCatalog();
        if (r.pay_url) { location.href = r.pay_url; return; }
        open('pedido', { code: r.order.code, fresh: true });
      } catch (err) { $('#pay-err').textContent = err.message; e.target.disabled = false; e.target.textContent = 'Tentar novamente'; }
    };
  }

  function conta(next) {
    const p = state.account.profile;
    show(head('Minha conta') + `
      <p class="m-sub">${p ? 'Seus dados para os pedidos.' : 'Informe seu nome e telefone para fazer seu pedido.'}</p>
      <form id="acc-form">
        <label class="field"><span>Nome completo</span><input name="name" autocomplete="name" required value="${esc(p?.name || '')}"></label>
        <label class="field"><span>Telefone com DDD (WhatsApp)</span><input name="phone" type="tel" autocomplete="tel" required placeholder="(65) 99999-9999" value="${esc(p?.phone || '')}"></label>
        <p class="err" id="acc-err"></p>
        <button class="btn" type="submit">${next ? 'Continuar' : 'Salvar cadastro'}</button>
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
        Object.assign(state.account, await api('/api/loja/conta', { name: f.name.value, phone: f.phone.value }));
        updateAccountLabel(); toast('Cadastro salvo');
        next ? open(next) : modal.close();
      } catch (err) { $('#acc-err').textContent = err.message; }
    };
    $('#go-orders').onclick = () => open('pedidos');
    $('#go-favs').onclick = () => open('favoritos');
  }
  function updateAccountLabel() {
    const n = state.account.profile?.name;
    $('#conta-label').textContent = n ? 'Olá, ' + n.split(' ')[0] : 'Meu cadastro';
  }

  const statusClass = (o) => (o.status === 'cancelado' ? 'bad' : o.status === 'concluido' ? 'ok' : o.status === 'aguardando_pagamento' ? 'warn' : '');
  function orderHtml(o) {
    return `<div class="order"><div class="order-top"><span>${esc(o.code)}</span><span class="status ${statusClass(o)}">${esc(o.status_label)}</span></div>
      <div class="muted">${new Date(o.created).toLocaleString('pt-BR')} · ${o.fulfillment === 'entrega' ? 'Entrega em ' + esc(o.neighborhood_name) : esc(o.store_name)}</div>
      <div>${o.items.map((i) => `${i.qty}× ${esc(i.name)}`).join(', ')}</div>
      <div class="order-top" style="margin:6px 0 0"><b>${brl(o.total)}</b><span class="muted">${esc(o.payment_label)} · ${esc(o.payment_status_label)}</span></div>
      <button class="link" data-order="${esc(o.code)}">Ver detalhes</button></div>`;
  }
  async function pedidos() {
    show(head('Meus pedidos') + `<p class="m-sub">Carregando…</p>`);
    try {
      const list = await api('/api/loja/pedidos');
      if (current !== 'pedidos') return;
      show(head('Meus pedidos') + (list.length ? list.map(orderHtml).join('') : `<p class="m-sub">Você ainda não fez pedidos.</p>`));
      $$('[data-order]', box).forEach((b) => (b.onclick = () => open('pedido', { code: b.dataset.order })));
    } catch (e) { show(head('Meus pedidos') + `<p class="err">${esc(e.message)}</p>`); }
  }
  const STEPS_R = ['novo', 'confirmado', 'separando', 'pronto', 'concluido'], STEPS_E = ['novo', 'confirmado', 'separando', 'saiu_entrega', 'concluido'];
  const STEP_LABEL = { novo: 'Recebido', confirmado: 'Confirmado', separando: 'Separando', pronto: 'Pronto', saiu_entrega: 'A caminho', concluido: 'Concluído' };
  async function pedido({ code, fresh }) {
    show(head(fresh ? 'Pedido feito!' : 'Pedido ' + code, fresh ? null : 'pedidos') + `<p class="m-sub">Carregando…</p>`);
    const render = (o) => {
      const steps = o.fulfillment === 'entrega' ? STEPS_E : STEPS_R;
      const idx = steps.indexOf(o.status);
      show(head(fresh ? 'Pedido feito!' : 'Pedido ' + o.code, fresh ? null : 'pedidos') + `
        ${fresh ? `<p class="m-sub">Recebemos seu pedido <b>${esc(o.code)}</b>. Você pode acompanhar por aqui.</p>` : ''}
        ${o.status === 'cancelado' ? `<div class="note bad">Este pedido foi cancelado.</div>` :
          o.status === 'aguardando_pagamento' ? `<div class="note warn">Aguardando a confirmação do pagamento online.</div><button class="btn" id="pay-now">Pagar agora</button><br>` :
          `<div class="steps">${steps.map((s, i) => `<div class="step ${i <= idx ? 'done' : ''}"><i></i><span>${STEP_LABEL[s]}</span></div>`).join('')}</div>`}
        <div class="summary">
          <div><span>${o.fulfillment === 'entrega' ? `Entrega: ${esc(o.neighborhood_name)} — ${esc(o.address)}` : `Retirada: ${esc(o.store_name)}`}</span></div>
          ${o.items.map((i) => `<div class="srow"><span>${i.qty}× ${esc(i.name)}</span><span>${brl(i.price * i.qty)}</span></div>`).join('')}
          ${o.delivery_fee ? `<div class="srow"><span>Entrega</span><span>${brl(o.delivery_fee)}</span></div>` : ''}
          <div class="srow big"><span>Total</span><b>${brl(o.total)}</b></div>
          <div class="srow"><span>${esc(o.payment_label)}${o.change_for ? ' · troco p/ ' + brl(o.change_for) : ''}</span><span>${esc(o.payment_status_label)}</span></div>
        </div>
        <button class="btn light" id="o-chat">Falar com a farmácia sobre este pedido</button>`);
      const pn = $('#pay-now');
      if (pn) pn.onclick = async () => { pn.disabled = true; try { location.href = (await api(`/api/loja/pedidos/${encodeURIComponent(o.code)}/pagar`, {})).pay_url; } catch (e) { toast(e.message); pn.disabled = false; } };
      $('#o-chat').onclick = () => open('chat', `Olá! Sobre o pedido ${o.code}: `);
    };
    const load = async () => {
      try { const o = await api('/api/loja/pedidos/' + encodeURIComponent(code)); if (current === 'pedido') render(o); }
      catch (e) { if (current === 'pedido') show(head('Pedido') + `<p class="err">${esc(e.message)}</p>`); }
    };
    await load();
    poll = setInterval(load, 15000);
  }

  function favoritos() {
    const favs = state.products.filter((p) => (state.account.favorites || []).includes(p.sku));
    show(head('Meus favoritos') + (favs.length ? favs.map((p) => `
      <div class="bag-item"><img src="${esc(img(p))}" alt=""><div><b>${esc(p.name)}</b><small>${esc(p.size)} · ${brl(p.price)}</small></div>
        <button class="add" data-fadd="${esc(p.sku)}" ${p.available ? '' : 'disabled'} aria-label="Adicionar à sacola">${icon('plus')}</button></div>`).join('')
      : `<p class="m-sub">Toque no coração dos produtos para guardá-los aqui.</p>`));
    $$('[data-fadd]', box).forEach((b) => (b.onclick = () => addToBag(b.dataset.fadd)));
  }

  // chat
  function msgsHtml(list) {
    if (!list.length) return `<p class="hint">Como podemos ajudar? Escreva sua primeira mensagem.</p>`;
    return list.map((m) => `<div class="msg ${m.from === 'cliente' ? 'me' : 'them'}">${esc(m.text)}<small>${m.from === 'equipe' ? 'Equipe Economize' : 'Você'} · ${hhmm(m.at)}</small></div>`).join('');
  }
  function fillMsgs(el, html) {
    const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 40;
    if (el.dataset.h === html) return;
    el.dataset.h = html; el.innerHTML = html;
    if (atBottom || !el.dataset.scrolled) { el.scrollTop = el.scrollHeight; el.dataset.scrolled = 1; }
  }
  function chat(prefill) {
    show(head('Atendimento Economize') + `
      <div class="chat-head">${icon('headset')}<div><b>Equipe Economize</b><small>Mensagens sobre produtos, entrega e pedidos.</small></div></div>
      <div class="msgs" id="c-msgs"><p class="hint">Carregando…</p></div>
      <form class="composer" id="c-form"><input name="t" placeholder="Escreva sua mensagem..." autocomplete="off" maxlength="1000"><button type="submit" aria-label="Enviar" disabled>${icon('send')}</button></form>`);
    const el = $('#c-msgs'), form = $('#c-form'), btn = form.querySelector('button');
    const refresh = async () => { try { const r = await api('/api/loja/chat'); if (current === 'chat') { fillMsgs(el, msgsHtml(r.messages)); markSeen(r.messages); } } catch {} };
    form.t.oninput = () => (btn.disabled = !form.t.value.trim());
    if (typeof prefill === 'string') { form.t.value = prefill; btn.disabled = false; }
    form.onsubmit = async (e) => {
      e.preventDefault();
      const t = form.t.value.trim(); if (!t) return;
      btn.disabled = true;
      try { const r = await api('/api/loja/chat', { text: t }); form.t.value = ''; fillMsgs(el, msgsHtml(r.messages)); }
      catch (err) { toast(err.message); btn.disabled = false; }
      form.t.focus();
    };
    refresh(); poll = setInterval(refresh, 4000);
    form.t.focus();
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

  // ---------- eventos ----------
  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-open],[data-cat],[data-detail],[data-add],[data-dec],[data-fav]');
    if (!t || (box.contains(t) && !t.matches('[data-open]'))) return;
    if (t.dataset.open) open(t.dataset.open);
    else if (t.dataset.cat) pickCat(t.dataset.cat);
    else if (t.dataset.detail) open('detalhe', t.dataset.detail);
    else if (t.dataset.add) addToBag(t.dataset.add);
    else if (t.dataset.dec) decBag(t.dataset.dec);
    else if (t.dataset.fav) toggleFav(t.dataset.fav);
  });
  let searchT;
  $('#search').addEventListener('input', (e) => { clearTimeout(searchT); searchT = setTimeout(() => { state.query = e.target.value.trim(); renderGrid(); }, 150); });
  $('#search').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('#catalogo').scrollIntoView({ behavior: 'smooth' }); });
  $('#mascot').addEventListener('click', shine);

  async function loadCatalog() {
    state.products = await api('/api/loja/catalogo');
    state.bag = state.bag.filter((i) => prod(i.sku)); saveBag();
    renderCats(); renderGrid();
  }
  async function init() {
    saveBag();
    setTimeout(shine, 900);
    try {
      const [cfg, account] = await Promise.all([api('/api/loja/config'), api('/api/loja/conta')]);
      state.cfg = cfg; state.account = account;
      $('#cfg-city').textContent = cfg.city || ''; $('#cfg-hours').textContent = cfg.hours || ''; $('#cfg-note').textContent = cfg.footer_note || '';
      $('#f-stores').innerHTML = cfg.stores.map((s) => `<p><b>${esc(s.name)}</b><br>${esc(s.address)}${s.whatsapp ? `<br><a href="https://wa.me/${esc(s.whatsapp)}" target="_blank" rel="noopener">WhatsApp</a>` : ''}</p>`).join('');
      renderSlides(); updateAccountLabel();
      await loadCatalog();
      const q = new URLSearchParams(location.search);
      if (q.get('pedido')) { history.replaceState(null, '', '/'); open('pedido', { code: q.get('pedido'), fresh: q.get('status') === 'approved' || q.get('collection_status') === 'approved' }); }
      checkReplies(); setInterval(checkReplies, 15000);
    } catch (e) { $('#empty').hidden = false; $('#empty').textContent = 'Não foi possível carregar a loja. Atualize a página.'; }
  }
  init();
})();
