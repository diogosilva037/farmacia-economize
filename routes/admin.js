// API do painel de gestão (/api/admin)
const express = require('express');
const fs = require('fs');
const path = require('path');
const { db, tx, getSettings, setSetting, audit, UPLOADS_DIR } = require('../lib/db');
const { id, sha256, parseCookies, setCookie, clean, int, toCents, slug, hashPassword, checkPassword, rateLimit } = require('../lib/util');
const orders = require('../lib/orders');
const mp = require('../lib/mercadopago');
const { upsertMany, TINTS } = require('../lib/products');

const r = express.Router();
const TZ = parseFloat(process.env.TZ_OFFSET || '-4'); // Cuiabá (UTC-4)
const ROLES = { dono: 'Dono', gerente: 'Gerente', atendente: 'Atendente' };
const CAN = {
  dashboard: ['dono', 'gerente'], pedidos: ['dono', 'gerente', 'atendente'], produtos: ['dono', 'gerente'],
  bairros: ['dono', 'gerente'], lojas: ['dono', 'gerente'], clientes: ['dono', 'gerente', 'atendente'],
  atendimento: ['dono', 'gerente', 'atendente'], usuarios: ['dono'], config: ['dono'], integracao: ['dono'],
};
const SESSION_DAYS = 14;
const SALE = "status NOT IN ('cancelado','aguardando_pagamento')"; // pedidos que contam como venda

// ---------- sessão ----------
function currentUser(req) {
  const t = parseCookies(req).eco_adm;
  if (!t) return null;
  const s = db.prepare('SELECT * FROM sessions WHERE token=?').get(sha256(t));
  if (!s || s.expires < Date.now()) return null;
  const u = db.prepare('SELECT id,name,username,role,active FROM users WHERE id=?').get(s.user_id);
  return u && u.active ? u : null;
}
const pub = (u) => u && { id: u.id, name: u.name, username: u.username, role: u.role, role_label: ROLES[u.role], can: Object.keys(CAN).filter((k) => CAN[k].includes(u.role)) };
function startSession(res, user) {
  const t = id(24);
  db.prepare('INSERT INTO sessions (token,user_id,created,expires) VALUES (?,?,?,?)').run(sha256(t), user.id, Date.now(), Date.now() + SESSION_DAYS * 86400000);
  db.prepare('DELETE FROM sessions WHERE expires<?').run(Date.now());
  db.prepare('UPDATE users SET last_login=? WHERE id=?').run(Date.now(), user.id);
  setCookie(res, 'eco_adm', t, SESSION_DAYS);
}

// mutações só com JSON (proteção contra envio de formulário de outro site)
r.use((req, res, next) => {
  if (req.method !== 'GET' && !req.is('application/json')) return res.status(415).json({ error: 'Formato inválido.' });
  next();
});

r.get('/estado', (req, res) => {
  const setup = !db.prepare('SELECT COUNT(*) n FROM users').get().n;
  res.json({ setup_needed: setup, setup_key_configured: !!process.env.ADMIN_PASSWORD, user: pub(currentUser(req)) });
});

const setupFails = new Map();
r.post('/setup', (req, res) => {
  if (db.prepare('SELECT COUNT(*) n FROM users').get().n) return res.status(400).json({ error: 'O painel já foi configurado.' });
  const fails = setupFails.get(req.ip) || { n: 0, t: Date.now() };
  if (Date.now() - fails.t > 600000) { fails.n = 0; fails.t = Date.now(); }
  if (fails.n >= 10) return res.status(429).json({ error: 'Muitas tentativas com a senha de configuração errada. Aguarde 10 minutos.' });
  const key = String(req.body.key || '');
  if (!process.env.ADMIN_PASSWORD || key !== process.env.ADMIN_PASSWORD) { fails.n++; setupFails.set(req.ip, fails); return res.status(401).json({ error: 'Senha de configuração incorreta (é a ADMIN_PASSWORD do Railway).' }); }
  const name = clean(req.body.name, 80), username = clean(req.body.username, 60).toLowerCase();
  const password = String(req.body.password || '');
  if (name.length < 2 || !/^[a-z0-9._@+-]{3,60}$/.test(username)) return res.status(400).json({ error: 'Informe seu nome e um usuário (pode ser seu e-mail, sem espaços).' });
  if (password.length < 8) return res.status(400).json({ error: 'A senha precisa ter pelo menos 8 caracteres.' });
  const info = db.prepare('INSERT INTO users (name,username,pass_hash,role,created) VALUES (?,?,?,?,?)').run(name, username, hashPassword(password), 'dono', Date.now());
  const u = db.prepare('SELECT * FROM users WHERE id=?').get(info.lastInsertRowid);
  audit(name, 'painel.setup', 'Conta do dono criada');
  startSession(res, u);
  res.json({ user: pub(u) });
});

r.post('/entrar', (req, res) => {
  const username = clean(req.body.username, 60).toLowerCase();
  if (!rateLimit('login:' + req.ip, 10, 300000) || !rateLimit('login-u:' + username, 10, 300000)) return res.status(429).json({ error: 'Muitas tentativas. Aguarde 5 minutos.' });
  const u = db.prepare('SELECT * FROM users WHERE username=?').get(username);
  if (!u || !u.active || !checkPassword(req.body.password || '', u.pass_hash)) return setTimeout(() => res.status(401).json({ error: 'Usuário ou senha incorretos.' }), 600);
  startSession(res, u);
  audit(u.name, 'login', '');
  res.json({ user: pub(u) });
});
r.post('/sair', (req, res) => {
  const t = parseCookies(req).eco_adm;
  if (t) db.prepare('DELETE FROM sessions WHERE token=?').run(sha256(t));
  setCookie(res, 'eco_adm', '', 0);
  res.json({ ok: true });
});

// a partir daqui, precisa estar logado
r.use((req, res, next) => {
  const u = currentUser(req);
  if (!u) return res.status(401).json({ error: 'Sessão expirada. Entre novamente.' });
  req.user = u;
  next();
});
const can = (area) => (req, res, next) => (CAN[area].includes(req.user.role) ? next() : res.status(403).json({ error: 'Seu usuário não tem acesso a esta área.' }));

r.get('/eu', (req, res) => res.json({ user: pub(req.user) }));
r.post('/eu/senha', (req, res) => {
  const u = db.prepare('SELECT * FROM users WHERE id=?').get(req.user.id);
  if (!checkPassword(req.body.atual || '', u.pass_hash)) return res.status(400).json({ error: 'Senha atual incorreta.' });
  if (String(req.body.nova || '').length < 8) return res.status(400).json({ error: 'A nova senha precisa ter pelo menos 8 caracteres.' });
  db.prepare('UPDATE users SET pass_hash=? WHERE id=?').run(hashPassword(req.body.nova), u.id);
  audit(u.name, 'usuario.senha', 'Trocou a própria senha');
  res.json({ ok: true });
});

// ---------- datas ----------
function range(req) {
  const toMs = (s, end) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || ''));
    if (!m) return null;
    return Date.UTC(+m[1], +m[2] - 1, +m[3] + (end ? 1 : 0)) - TZ * 3600000 - (end ? 1 : 0);
  };
  const today = new Date(Date.now() + TZ * 3600000).toISOString().slice(0, 10);
  const from = toMs(req.query.de, false) ?? toMs(today, false) - 29 * 86400000;
  const to = toMs(req.query.ate, true) ?? toMs(today, true);
  return { from, to };
}
const dayExpr = `date((created/1000) + ${TZ * 3600}, 'unixepoch')`;

// ---------- painel / faturamento ----------
r.get('/resumo', can('dashboard'), (req, res) => {
  const { from, to } = range(req);
  const W = `created BETWEEN ? AND ?`;
  const span = to - from + 1;
  const tot = (a, b) => db.prepare(`SELECT COUNT(*) pedidos, COALESCE(SUM(total),0) faturamento, COALESCE(SUM(subtotal),0) produtos,
    COALESCE(SUM(delivery_fee),0) entregas, COALESCE(SUM(CASE WHEN payment_status='pago' THEN total END),0) recebido
    FROM orders WHERE ${W} AND ${SALE}`).get(a, b);
  const cur = tot(from, to), prev = tot(from - span, from - 1);
  const canc = db.prepare(`SELECT COUNT(*) n, COALESCE(SUM(total),0) v FROM orders WHERE ${W} AND status='cancelado'`).get(from, to);
  const cost = db.prepare(`SELECT COALESCE(SUM(i.qty*p.cost),0) c, COALESCE(SUM(CASE WHEN p.cost>0 THEN i.qty*i.price END),0) withcost
    FROM order_items i JOIN orders o ON o.id=i.order_id LEFT JOIN products p ON p.id=i.product_id WHERE o.created BETWEEN ? AND ? AND o.${SALE.replace('status', 'status')}`).get(from, to);
  res.json({
    periodo: { from, to },
    atual: { ...cur, ticket: cur.pedidos ? Math.round(cur.faturamento / cur.pedidos) : 0 },
    anterior: { ...prev, ticket: prev.pedidos ? Math.round(prev.faturamento / prev.pedidos) : 0 },
    cancelados: canc,
    margem: cost.withcost ? { custo: cost.c, vendas_com_custo: cost.withcost } : null,
    por_dia: db.prepare(`SELECT ${dayExpr} dia, COUNT(*) pedidos, SUM(total) faturamento FROM orders WHERE ${W} AND ${SALE} GROUP BY dia ORDER BY dia`).all(from, to),
    por_hora: db.prepare(`SELECT CAST(strftime('%H', (created/1000) + ${TZ * 3600}, 'unixepoch') AS INTEGER) hora, COUNT(*) pedidos, SUM(total) faturamento FROM orders WHERE ${W} AND ${SALE} GROUP BY hora`).all(from, to),
    por_bairro: db.prepare(`SELECT COALESCE(neighborhood_name,'Retirada na loja') bairro, neighborhood_id, COUNT(*) pedidos, SUM(total) faturamento, SUM(delivery_fee) taxas
      FROM orders WHERE ${W} AND ${SALE} GROUP BY bairro ORDER BY faturamento DESC`).all(from, to),
    por_pagamento: db.prepare(`SELECT payment_method metodo, COUNT(*) pedidos, SUM(total) faturamento FROM orders WHERE ${W} AND ${SALE} GROUP BY metodo ORDER BY faturamento DESC`).all(from, to)
      .map((x) => ({ ...x, label: orders.PAYMENT[x.metodo] || x.metodo })),
    por_loja: db.prepare(`SELECT COALESCE(store_name,'—') loja, fulfillment, COUNT(*) pedidos, SUM(total) faturamento FROM orders WHERE ${W} AND ${SALE} GROUP BY loja, fulfillment ORDER BY faturamento DESC`).all(from, to),
    top_produtos: db.prepare(`SELECT i.sku, i.name, SUM(i.qty) qtd, SUM(i.qty*i.price) faturamento FROM order_items i JOIN orders o ON o.id=i.order_id
      WHERE o.created BETWEEN ? AND ? AND o.status NOT IN ('cancelado','aguardando_pagamento') GROUP BY i.sku ORDER BY faturamento DESC LIMIT 10`).all(from, to),
    pendentes: db.prepare(`SELECT status, COUNT(*) n FROM orders WHERE status IN ('novo','confirmado','separando','pronto','saiu_entrega','aguardando_pagamento') GROUP BY status`).all()
      .map((x) => ({ ...x, label: orders.STATUS[x.status] })),
    estoque_baixo: db.prepare('SELECT id, sku, name, stock FROM products WHERE active=1 AND track_stock=1 AND stock<=5 ORDER BY stock, name LIMIT 12').all(),
    novos_clientes: db.prepare(`SELECT COUNT(DISTINCT visitor_id) n FROM orders o WHERE ${W} AND ${SALE} AND NOT EXISTS (SELECT 1 FROM orders x WHERE x.visitor_id=o.visitor_id AND x.created<? AND x.${SALE.replace('status', 'status')})`).get(from, to, from).n,
  });
});

// ---------- pedidos ----------
function orderFilters(req) {
  const { from, to } = range(req);
  const w = ['created BETWEEN ? AND ?'], a = [from, to];
  if (req.query.status) {
    if (req.query.status === 'abertos') w.push("status IN ('novo','confirmado','separando','pronto','saiu_entrega')");
    else { w.push('status=?'); a.push(String(req.query.status)); }
  }
  if (req.query.tipo) { w.push('fulfillment=?'); a.push(String(req.query.tipo)); }
  if (req.query.bairro) { w.push('neighborhood_id=?'); a.push(int(req.query.bairro)); }
  if (req.query.loja) { w.push('store_id=?'); a.push(String(req.query.loja)); }
  if (req.query.pagamento) { w.push('payment_method=?'); a.push(String(req.query.pagamento)); }
  if (req.query.q) { w.push('(code LIKE ? OR customer_name LIKE ? OR customer_phone LIKE ?)'); const q = `%${clean(req.query.q, 60)}%`; a.push(q, q, q); }
  return { where: w.join(' AND '), args: a };
}
r.get('/pedidos', can('pedidos'), (req, res) => {
  const { where, args } = orderFilters(req);
  const page = Math.max(1, int(req.query.pagina, 1)), per = 50;
  const total = db.prepare(`SELECT COUNT(*) n, COALESCE(SUM(CASE WHEN ${SALE} THEN total END),0) v FROM orders WHERE ${where}`).get(...args);
  const list = db.prepare(`SELECT * FROM orders WHERE ${where} ORDER BY id DESC LIMIT ${per} OFFSET ${(page - 1) * per}`).all(...args).map(orders.full);
  const novos = db.prepare("SELECT COUNT(*) n FROM orders WHERE status='novo'").get().n;
  res.json({ total: total.n, soma: total.v, pagina: page, paginas: Math.max(1, Math.ceil(total.n / per)), novos, pedidos: list, status: orders.STATUS });
});
r.get('/pedidos.csv', can('pedidos'), (req, res) => {
  const { where, args } = orderFilters(req);
  const rows = db.prepare(`SELECT * FROM orders WHERE ${where} ORDER BY id`).all(...args).map(orders.full);
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const money = (c) => ((c || 0) / 100).toFixed(2).replace('.', ',');
  const lines = [['Pedido', 'Data', 'Cliente', 'Telefone', 'Tipo', 'Loja', 'Bairro', 'Endereço', 'Itens', 'Subtotal', 'Entrega', 'Total', 'Pagamento', 'Situação pagamento', 'Status'].map(esc).join(';')];
  rows.forEach((o) => lines.push([o.code, new Date(o.created + TZ * 3600000).toISOString().replace('T', ' ').slice(0, 16), o.customer_name, o.customer_phone,
    o.fulfillment, o.store_name, o.neighborhood_name, o.address, o.items.map((i) => `${i.qty}x ${i.name}`).join(' | '),
    money(o.subtotal), money(o.delivery_fee), money(o.total), o.payment_label, o.payment_status_label, o.status_label].map(esc).join(';')));
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="pedidos.csv"');
  res.send('﻿' + lines.join('\r\n'));
});
const getOrder = (req, res) => {
  const o = orders.byCode(req.params.code);
  if (!o) { res.status(404).json({ error: 'Pedido não encontrado.' }); return null; }
  return o;
};
r.get('/pedidos/:code', can('pedidos'), (req, res) => {
  const o = getOrder(req, res); if (!o) return;
  const v = o.visitor_id && db.prepare('SELECT id FROM visitors WHERE id=?').get(o.visitor_id);
  const prevCount = o.visitor_id ? db.prepare(`SELECT COUNT(*) n FROM orders WHERE visitor_id=? AND ${SALE}`).get(o.visitor_id).n : 0;
  res.json({ ...orders.full(o), events: orders.eventsOf(o.id), customer_orders: prevCount, has_chat: !!(v && db.prepare('SELECT 1 FROM chats WHERE id=?').get(v.id)) });
});
r.post('/pedidos/:code/status', can('pedidos'), (req, res) => {
  const o = getOrder(req, res); if (!o) return;
  if (req.body.status === 'cancelado' && req.user.role === 'atendente' && o.status !== 'novo') return res.status(403).json({ error: 'Só gerente ou dono pode cancelar pedidos em andamento.' });
  try { res.json(orders.setStatus(o, String(req.body.status), req.user.name, clean(req.body.motivo, 200))); }
  catch (e) { res.status(400).json({ error: e.message }); }
});
r.post('/pedidos/:code/pagamento', can('pedidos'), (req, res) => {
  const o = getOrder(req, res); if (!o) return;
  const ps = String(req.body.payment_status);
  if (!orders.PAY_STATUS[ps]) return res.status(400).json({ error: 'Situação inválida.' });
  if (req.user.role === 'atendente' && ps !== 'pago') return res.status(403).json({ error: 'Sem permissão.' });
  db.prepare('UPDATE orders SET payment_status=?, updated=? WHERE id=?').run(ps, Date.now(), o.id);
  if (ps === 'pago' && o.status === 'aguardando_pagamento') db.prepare("UPDATE orders SET status='novo' WHERE id=?").run(o.id);
  orders.addEvent(o.id, req.user.name, `Pagamento marcado como ${orders.PAY_STATUS[ps]}`);
  audit(req.user.name, 'pedido.pagamento', `${o.code} → ${ps}`);
  res.json(orders.full(orders.byCode(o.code)));
});
r.post('/pedidos/:code/nota', can('pedidos'), (req, res) => {
  const o = getOrder(req, res); if (!o) return;
  const text = clean(req.body.text, 400);
  if (!text) return res.status(400).json({ error: 'Escreva a observação.' });
  orders.addEvent(o.id, req.user.name, 'Obs.: ' + text);
  res.json({ events: orders.eventsOf(o.id) });
});
r.post('/pedidos/:code/verificar-pagamento', can('pedidos'), async (req, res) => {
  const o = getOrder(req, res); if (!o) return;
  if (!mp.enabled()) return res.status(400).json({ error: 'Mercado Pago não configurado.' });
  try { const p = await mp.findPaymentByOrder(o.code); if (p) orders.applyPayment(p); res.json(orders.full(orders.byCode(o.code))); }
  catch (e) { res.status(502).json({ error: e.message }); }
});

// ---------- produtos ----------
r.get('/produtos', can('produtos'), (req, res) => {
  const w = ['1=1'], a = [];
  if (req.query.q) { const q = `%${clean(req.query.q, 60)}%`; w.push('(name LIKE ? OR sku LIKE ? OR ean LIKE ?)'); a.push(q, q, q); }
  if (req.query.categoria) { w.push('category=?'); a.push(String(req.query.categoria)); }
  if (req.query.filtro === 'ativos') w.push('active=1');
  if (req.query.filtro === 'inativos') w.push('active=0');
  if (req.query.filtro === 'sem_estoque') w.push('track_stock=1 AND stock<=0');
  if (req.query.filtro === 'estoque_baixo') w.push('track_stock=1 AND stock BETWEEN 1 AND 5');
  if (req.query.filtro === 'sem_foto') w.push("(image IS NULL OR image='')");
  if (req.query.filtro === 'destaque') w.push('featured=1');
  const page = Math.max(1, int(req.query.pagina, 1)), per = 60;
  const where = w.join(' AND ');
  const total = db.prepare(`SELECT COUNT(*) n FROM products WHERE ${where}`).get(...a).n;
  const order = { nome: 'name', preco: 'price DESC', estoque: 'stock', atualizado: 'updated_at DESC' }[req.query.ordem] || 'name';
  res.json({
    total, pagina: page, paginas: Math.max(1, Math.ceil(total / per)),
    produtos: db.prepare(`SELECT * FROM products WHERE ${where} ORDER BY ${order} LIMIT ${per} OFFSET ${(page - 1) * per}`).all(...a),
    categorias: db.prepare('SELECT category, COUNT(*) n FROM products GROUP BY category ORDER BY category').all(),
    contagem: db.prepare(`SELECT COUNT(*) total, SUM(active) ativos, SUM(CASE WHEN track_stock=1 AND stock<=0 AND active=1 THEN 1 ELSE 0 END) sem_estoque FROM products`).get(),
  });
});
function productFields(b, existing) {
  const f = {};
  if (b.name !== undefined) { f.name = clean(b.name, 140); if (f.name.length < 2) throw new Error('Informe o nome do produto.'); }
  if (b.category !== undefined) f.category = clean(b.category, 60) || 'Outros';
  if (b.size !== undefined) f.size = clean(b.size, 60);
  if (b.description !== undefined) f.description = clean(b.description, 600);
  if (b.ean !== undefined) f.ean = clean(b.ean, 20).replace(/\D/g, '');
  for (const k of ['price', 'previous', 'cost']) if (b[k] !== undefined) { const c = toCents(b[k]); f[k] = c === null ? 0 : Math.max(0, c); }
  if (f.price !== undefined && f.price <= 0) throw new Error('Informe um preço maior que zero.');
  if (b.stock !== undefined) f.stock = Math.max(0, int(b.stock, 0));
  for (const k of ['track_stock', 'active', 'featured']) if (b[k] !== undefined) f[k] = b[k] ? 1 : 0;
  if (b.tint !== undefined && /^#[0-9a-f]{6}$/i.test(b.tint)) f.tint = b.tint;
  if (b.sku !== undefined) {
    f.sku = clean(b.sku, 60);
    if (!f.sku) throw new Error('Informe o código do produto.');
    const dup = db.prepare('SELECT id FROM products WHERE sku=?').get(f.sku);
    if (dup && (!existing || dup.id !== existing.id)) throw new Error('Já existe um produto com esse código.');
  }
  return f;
}
r.get('/produtos.csv', can('produtos'), (req, res) => {
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const m = (c) => ((c || 0) / 100).toFixed(2).replace('.', ',');
  const lines = ['codigo;ean;nome;categoria;apresentacao;preco;preco_de;custo;estoque;ativo'];
  db.prepare('SELECT * FROM products ORDER BY name').all().forEach((p) =>
    lines.push([p.sku, p.ean, p.name, p.category, p.size, m(p.price), m(p.previous), m(p.cost), p.stock, p.active ? 'sim' : 'nao'].map(esc).join(';')));
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="produtos.csv"');
  res.send('﻿' + lines.join('\r\n'));
});
r.get('/produtos/:id', can('produtos'), (req, res) => {
  const p = db.prepare('SELECT * FROM products WHERE id=?').get(int(req.params.id));
  if (!p) return res.status(404).json({ error: 'Produto não encontrado.' });
  const vendas = db.prepare(`SELECT COALESCE(SUM(i.qty),0) qtd, COALESCE(SUM(i.qty*i.price),0) total FROM order_items i JOIN orders o ON o.id=i.order_id WHERE i.product_id=? AND o.${SALE}`).get(p.id);
  res.json({ ...p, vendas });
});
r.post('/produtos', can('produtos'), (req, res) => {
  try {
    const f = productFields({ ...req.body, sku: req.body.sku || slug(req.body.name) + '-' + id(2) }, null);
    if (f.price === undefined) throw new Error('Informe o preço.');
    f.tint = f.tint || TINTS[Math.floor(Math.random() * TINTS.length)];
    f.updated_at = Date.now(); f.source = 'manual';
    const cols = Object.keys(f);
    const info = db.prepare(`INSERT INTO products (${cols.join(',')}) VALUES (${cols.map(() => '?').join(',')})`).run(...cols.map((c) => f[c]));
    audit(req.user.name, 'produto.criar', f.name);
    res.json(db.prepare('SELECT * FROM products WHERE id=?').get(info.lastInsertRowid));
  } catch (e) { res.status(400).json({ error: e.message }); }
});
r.post('/produtos/precos', can('produtos'), (req, res) => {
  const ids = (Array.isArray(req.body.ids) ? req.body.ids : []).map((x) => int(x)).filter(Boolean).slice(0, 5000);
  const v = parseFloat(String(req.body.valor).replace(',', '.'));
  if (!ids.length || !Number.isFinite(v)) return res.status(400).json({ error: 'Escolha os produtos e o valor.' });
  const modo = req.body.modo;
  tx(() => {
    const get = db.prepare('SELECT * FROM products WHERE id=?');
    ids.forEach((pid) => {
      const p = get.get(pid); if (!p) return;
      if (modo === 'percentual') db.prepare('UPDATE products SET price=MAX(1, CAST(ROUND(price*(1+?/100.0)) AS INTEGER)), updated_at=? WHERE id=?').run(v, Date.now(), pid);
      else if (modo === 'promocao') db.prepare('UPDATE products SET previous=CASE WHEN previous>price THEN previous ELSE price END, price=MAX(1, CAST(ROUND((CASE WHEN previous>price THEN previous ELSE price END)*(1-?/100.0)) AS INTEGER)), updated_at=? WHERE id=?').run(v, Date.now(), pid);
      else if (modo === 'tirar_promocao') db.prepare('UPDATE products SET price=CASE WHEN previous>price THEN previous ELSE price END, previous=0, updated_at=? WHERE id=?').run(Date.now(), pid);
      else if (modo === 'ativar') db.prepare('UPDATE products SET active=?, updated_at=? WHERE id=?').run(v ? 1 : 0, Date.now(), pid);
      else if (modo === 'destaque') db.prepare('UPDATE products SET featured=?, updated_at=? WHERE id=?').run(v ? 1 : 0, Date.now(), pid);
    });
  });
  audit(req.user.name, 'produtos.lote', `${modo} ${v} em ${ids.length} produto(s)`);
  res.json({ ok: true, alterados: ids.length });
});
r.post('/produtos/importar', can('produtos'), (req, res) => {
  const rows = Array.isArray(req.body.rows) ? req.body.rows : null;
  if (!rows || !rows.length) return res.status(400).json({ error: 'A planilha está vazia.' });
  try { res.json(upsertMany(rows, { source: clean(req.body.origem, 40) || 'planilha', user: req.user.name, createNew: req.body.criar !== false })); }
  catch (e) { res.status(400).json({ error: e.message }); }
});
r.post('/produtos/imagem', can('produtos'), (req, res) => {
  const p = db.prepare('SELECT * FROM products WHERE id=?').get(int(req.body.id));
  if (!p) return res.status(404).json({ error: 'Produto não encontrado.' });
  const m = /^data:image\/(webp|png|jpeg);base64,([A-Za-z0-9+/=]+)$/.exec(String(req.body.data || ''));
  if (!m) return res.status(400).json({ error: 'Imagem inválida.' });
  const buf = Buffer.from(m[2], 'base64');
  if (buf.length > 2.5 * 1024 * 1024) return res.status(400).json({ error: 'Imagem grande demais.' });
  const name = `${slug(p.sku) || p.id}-${id(4)}.${m[1] === 'jpeg' ? 'jpg' : m[1]}`;
  fs.writeFileSync(path.join(UPLOADS_DIR, name), buf);
  if (p.image && p.image.startsWith('/uploads/')) fs.rm(path.join(UPLOADS_DIR, path.basename(p.image)), () => {});
  db.prepare('UPDATE products SET image=?, updated_at=? WHERE id=?').run('/uploads/' + name, Date.now(), p.id);
  audit(req.user.name, 'produto.foto', p.name);
  res.json({ image: '/uploads/' + name });
});
r.post('/produtos/:id', can('produtos'), (req, res) => {
  const p = db.prepare('SELECT * FROM products WHERE id=?').get(int(req.params.id));
  if (!p) return res.status(404).json({ error: 'Produto não encontrado.' });
  try {
    const f = productFields(req.body, p);
    if (!Object.keys(f).length) return res.json(p);
    f.updated_at = Date.now();
    const cols = Object.keys(f);
    db.prepare(`UPDATE products SET ${cols.map((c) => c + '=?').join(',')} WHERE id=?`).run(...cols.map((c) => f[c]), p.id);
    const changes = [];
    if (f.price !== undefined && f.price !== p.price) changes.push(`preço ${(p.price / 100).toFixed(2)} → ${(f.price / 100).toFixed(2)}`);
    if (f.stock !== undefined && f.stock !== p.stock) changes.push(`estoque ${p.stock} → ${f.stock}`);
    audit(req.user.name, 'produto.editar', `${p.name}${changes.length ? ': ' + changes.join(', ') : ''}`);
    res.json(db.prepare('SELECT * FROM products WHERE id=?').get(p.id));
  } catch (e) { res.status(400).json({ error: e.message }); }
});
r.post('/produtos/:id/excluir', can('produtos'), (req, res) => {
  const p = db.prepare('SELECT * FROM products WHERE id=?').get(int(req.params.id));
  if (!p) return res.status(404).json({ error: 'Produto não encontrado.' });
  const used = db.prepare('SELECT 1 FROM order_items WHERE product_id=? LIMIT 1').get(p.id);
  if (used) { db.prepare('UPDATE products SET active=0 WHERE id=?').run(p.id); audit(req.user.name, 'produto.desativar', p.name); return res.json({ ok: true, desativado: true }); }
  db.prepare('DELETE FROM products WHERE id=?').run(p.id);
  if (p.image && p.image.startsWith('/uploads/')) fs.rm(path.join(UPLOADS_DIR, path.basename(p.image)), () => {});
  audit(req.user.name, 'produto.excluir', p.name);
  res.json({ ok: true });
});

// ---------- bairros ----------
r.get('/bairros', can('bairros'), (req, res) => {
  const { from, to } = range(req);
  res.json(db.prepare(`SELECT n.*, COALESCE(s.pedidos,0) pedidos, COALESCE(s.faturamento,0) faturamento, COALESCE(c.clientes,0) clientes FROM neighborhoods n
    LEFT JOIN (SELECT neighborhood_id, COUNT(*) pedidos, SUM(total) faturamento FROM orders WHERE created BETWEEN ? AND ? AND ${SALE} GROUP BY neighborhood_id) s ON s.neighborhood_id=n.id
    LEFT JOIN (SELECT neighborhood_id, COUNT(*) clientes FROM visitors WHERE name IS NOT NULL GROUP BY neighborhood_id) c ON c.neighborhood_id=n.id
    ORDER BY n.name`).all(from, to));
});
function hoodFields(b) {
  const f = {};
  if (b.name !== undefined) { f.name = clean(b.name, 80); if (f.name.length < 2) throw new Error('Informe o nome do bairro.'); }
  if (b.fee !== undefined) f.fee = Math.max(0, toCents(b.fee) || 0);
  if (b.min_order !== undefined) f.min_order = Math.max(0, toCents(b.min_order) || 0);
  if (b.eta !== undefined) f.eta = clean(b.eta, 40);
  if (b.active !== undefined) f.active = b.active ? 1 : 0;
  if (b.lat !== undefined) f.lat = b.lat === null ? null : Number(b.lat);
  if (b.lng !== undefined) f.lng = b.lng === null ? null : Number(b.lng);
  return f;
}
r.post('/bairros', can('bairros'), (req, res) => {
  try {
    const f = hoodFields(req.body);
    if (!f.name) throw new Error('Informe o nome do bairro.');
    if (db.prepare('SELECT 1 FROM neighborhoods WHERE name=?').get(f.name)) throw new Error('Esse bairro já existe.');
    const cols = Object.keys(f);
    const info = db.prepare(`INSERT INTO neighborhoods (${cols.join(',')}) VALUES (${cols.map(() => '?').join(',')})`).run(...cols.map((c) => f[c]));
    audit(req.user.name, 'bairro.criar', f.name);
    res.json(db.prepare('SELECT * FROM neighborhoods WHERE id=?').get(info.lastInsertRowid));
  } catch (e) { res.status(400).json({ error: e.message }); }
});
r.post('/bairros/lote', can('bairros'), (req, res) => {
  const ids = (req.body.ids || []).map((x) => int(x)).filter(Boolean);
  const f = hoodFields(req.body.campos || {});
  delete f.name; delete f.lat; delete f.lng;
  const cols = Object.keys(f);
  if (!ids.length || !cols.length) return res.status(400).json({ error: 'Nada para alterar.' });
  tx(() => ids.forEach((hid) => db.prepare(`UPDATE neighborhoods SET ${cols.map((c) => c + '=?').join(',')} WHERE id=?`).run(...cols.map((c) => f[c]), hid)));
  audit(req.user.name, 'bairro.lote', `${ids.length} bairros: ${JSON.stringify(f)}`);
  res.json({ ok: true });
});
r.post('/bairros/:id', can('bairros'), (req, res) => {
  const h = db.prepare('SELECT * FROM neighborhoods WHERE id=?').get(int(req.params.id));
  if (!h) return res.status(404).json({ error: 'Bairro não encontrado.' });
  try {
    const f = hoodFields(req.body);
    if (f.name && f.name !== h.name && db.prepare('SELECT 1 FROM neighborhoods WHERE name=?').get(f.name)) throw new Error('Esse bairro já existe.');
    const cols = Object.keys(f);
    if (cols.length) db.prepare(`UPDATE neighborhoods SET ${cols.map((c) => c + '=?').join(',')} WHERE id=?`).run(...cols.map((c) => f[c]), h.id);
    if (f.fee !== undefined && f.fee !== h.fee) audit(req.user.name, 'bairro.taxa', `${h.name}: ${(h.fee / 100).toFixed(2)} → ${(f.fee / 100).toFixed(2)}`);
    res.json(db.prepare('SELECT * FROM neighborhoods WHERE id=?').get(h.id));
  } catch (e) { res.status(400).json({ error: e.message }); }
});
r.post('/bairros/:id/excluir', can('bairros'), (req, res) => {
  const h = db.prepare('SELECT * FROM neighborhoods WHERE id=?').get(int(req.params.id));
  if (!h) return res.status(404).json({ error: 'Bairro não encontrado.' });
  if (db.prepare('SELECT 1 FROM orders WHERE neighborhood_id=? LIMIT 1').get(h.id)) { db.prepare('UPDATE neighborhoods SET active=0 WHERE id=?').run(h.id); return res.json({ ok: true, desativado: true }); }
  db.prepare('DELETE FROM neighborhoods WHERE id=?').run(h.id);
  audit(req.user.name, 'bairro.excluir', h.name);
  res.json({ ok: true });
});

// ---------- lojas ----------
r.get('/lojas', can('pedidos'), (req, res) => res.json(db.prepare('SELECT * FROM stores ORDER BY sort,name').all()));
function storeFields(b) {
  const f = {};
  if (b.name !== undefined) { f.name = clean(b.name, 60); if (!f.name) throw new Error('Informe o nome da loja.'); }
  if (b.address !== undefined) f.address = clean(b.address, 160);
  if (b.whatsapp !== undefined) f.whatsapp = clean(b.whatsapp, 20).replace(/\D/g, '');
  if (b.hours !== undefined) f.hours = clean(b.hours, 80);
  if (b.active !== undefined) f.active = b.active ? 1 : 0;
  if (b.sort !== undefined) f.sort = int(b.sort);
  return f;
}
r.post('/lojas', can('lojas'), (req, res) => {
  try {
    const f = storeFields(req.body);
    if (!f.name) throw new Error('Informe o nome da loja.');
    f.id = slug(f.name) + '-' + id(2);
    const cols = Object.keys(f);
    db.prepare(`INSERT INTO stores (${cols.join(',')}) VALUES (${cols.map(() => '?').join(',')})`).run(...cols.map((c) => f[c]));
    audit(req.user.name, 'loja.criar', f.name);
    res.json(db.prepare('SELECT * FROM stores WHERE id=?').get(f.id));
  } catch (e) { res.status(400).json({ error: e.message }); }
});
r.post('/lojas/:id', can('lojas'), (req, res) => {
  const s = db.prepare('SELECT * FROM stores WHERE id=?').get(String(req.params.id));
  if (!s) return res.status(404).json({ error: 'Loja não encontrada.' });
  try {
    const f = storeFields(req.body);
    const cols = Object.keys(f);
    if (cols.length) db.prepare(`UPDATE stores SET ${cols.map((c) => c + '=?').join(',')} WHERE id=?`).run(...cols.map((c) => f[c]), s.id);
    audit(req.user.name, 'loja.editar', s.name);
    res.json(db.prepare('SELECT * FROM stores WHERE id=?').get(s.id));
  } catch (e) { res.status(400).json({ error: e.message }); }
});

// ---------- clientes ----------
r.get('/clientes', can('clientes'), (req, res) => {
  const w = ['v.name IS NOT NULL'], a = [];
  if (req.query.q) { const q = `%${clean(req.query.q, 60)}%`; w.push('(v.name LIKE ? OR v.phone LIKE ?)'); a.push(q, q); }
  if (req.query.bairro) { w.push('v.neighborhood_id=?'); a.push(int(req.query.bairro)); }
  const page = Math.max(1, int(req.query.pagina, 1)), per = 50;
  const where = w.join(' AND ');
  const order = { gasto: 'total DESC', pedidos: 'pedidos DESC', recente: 'ultimo DESC' }[req.query.ordem] || 'ultimo DESC';
  const base = `FROM visitors v LEFT JOIN neighborhoods n ON n.id=v.neighborhood_id
    LEFT JOIN (SELECT visitor_id, COUNT(*) pedidos, SUM(total) total, MAX(created) ultimo FROM orders WHERE ${SALE} GROUP BY visitor_id) o ON o.visitor_id=v.id WHERE ${where}`;
  res.json({
    total: db.prepare(`SELECT COUNT(*) n ${base}`).get(...a).n,
    pagina: page,
    clientes: db.prepare(`SELECT v.id, v.name, v.phone, v.created, v.address, n.name bairro, COALESCE(o.pedidos,0) pedidos, COALESCE(o.total,0) total, o.ultimo ${base}
      ORDER BY ${order} NULLS LAST LIMIT ${per} OFFSET ${(page - 1) * per}`).all(...a),
  });
});
r.get('/clientes/:id', can('clientes'), (req, res) => {
  const v = db.prepare('SELECT v.*, n.name bairro FROM visitors v LEFT JOIN neighborhoods n ON n.id=v.neighborhood_id WHERE v.id=?').get(String(req.params.id));
  if (!v) return res.status(404).json({ error: 'Cliente não encontrado.' });
  res.json({ id: v.id, name: v.name, phone: v.phone, bairro: v.bairro, address: v.address, created: v.created,
    pedidos: db.prepare('SELECT * FROM orders WHERE visitor_id=? ORDER BY id DESC LIMIT 100').all(v.id).map(orders.full) });
});

// ---------- atendimento ----------
r.get('/conversas', can('atendimento'), (req, res) => {
  res.json(db.prepare(`SELECT c.id, COALESCE(v.name, c.name) name, v.phone, c.updated, c.unread,
    (SELECT text FROM messages m WHERE m.chat_id=c.id ORDER BY id DESC LIMIT 1) last,
    (SELECT from_role FROM messages m WHERE m.chat_id=c.id ORDER BY id DESC LIMIT 1) lastFrom
    FROM chats c LEFT JOIN visitors v ON v.id=c.id ORDER BY c.updated DESC LIMIT 200`).all());
});
r.get('/conversas/:id', can('atendimento'), (req, res) => {
  const c = db.prepare('SELECT * FROM chats WHERE id=?').get(String(req.params.id));
  if (!c) return res.status(404).json({ error: 'Conversa não encontrada.' });
  if (c.unread) db.prepare('UPDATE chats SET unread=0 WHERE id=?').run(c.id);
  res.json({ messages: db.prepare('SELECT from_role "from", user_name, text, at FROM messages WHERE chat_id=? ORDER BY id DESC LIMIT 300').all(c.id).reverse() });
});
r.post('/conversas/:id', can('atendimento'), (req, res) => {
  const c = db.prepare('SELECT * FROM chats WHERE id=?').get(String(req.params.id));
  if (!c) return res.status(404).json({ error: 'Conversa não encontrada.' });
  const text = clean(req.body.text, 1000);
  if (!text) return res.status(400).json({ error: 'Escreva a resposta.' });
  db.prepare("INSERT INTO messages (chat_id,from_role,user_name,text,at) VALUES (?,'equipe',?,?,?)").run(c.id, req.user.name, text, Date.now());
  db.prepare('UPDATE chats SET updated=?, unread=0 WHERE id=?').run(Date.now(), c.id);
  res.json({ messages: db.prepare('SELECT from_role "from", user_name, text, at FROM messages WHERE chat_id=? ORDER BY id DESC LIMIT 300').all(c.id).reverse() });
});
r.get('/contadores', (req, res) => {
  res.json({
    pedidos_novos: CAN.pedidos.includes(req.user.role) ? db.prepare("SELECT COUNT(*) n FROM orders WHERE status='novo'").get().n : 0,
    conversas: CAN.atendimento.includes(req.user.role) ? db.prepare('SELECT COALESCE(SUM(unread),0) n FROM chats').get().n : 0,
  });
});

// ---------- usuários ----------
r.get('/usuarios', can('usuarios'), (req, res) => res.json(db.prepare('SELECT id,name,username,role,active,created,last_login FROM users ORDER BY active DESC, name').all()));
r.post('/usuarios', can('usuarios'), (req, res) => {
  const name = clean(req.body.name, 80), username = clean(req.body.username, 60).toLowerCase(), role = String(req.body.role);
  if (name.length < 2 || !/^[a-z0-9._@+-]{3,60}$/.test(username)) return res.status(400).json({ error: 'Informe nome e usuário (pode ser e-mail, sem espaços; mínimo 3).' });
  if (!ROLES[role]) return res.status(400).json({ error: 'Escolha o nível de acesso.' });
  if (String(req.body.password || '').length < 8) return res.status(400).json({ error: 'A senha precisa ter pelo menos 8 caracteres.' });
  if (db.prepare('SELECT 1 FROM users WHERE username=?').get(username)) return res.status(400).json({ error: 'Esse usuário já existe.' });
  db.prepare('INSERT INTO users (name,username,pass_hash,role,created) VALUES (?,?,?,?,?)').run(name, username, hashPassword(req.body.password), role, Date.now());
  audit(req.user.name, 'usuario.criar', `${username} (${role})`);
  res.json({ ok: true });
});
r.post('/usuarios/:id', can('usuarios'), (req, res) => {
  const u = db.prepare('SELECT * FROM users WHERE id=?').get(int(req.params.id));
  if (!u) return res.status(404).json({ error: 'Usuário não encontrado.' });
  const f = {};
  if (req.body.name !== undefined) f.name = clean(req.body.name, 80);
  if (req.body.role !== undefined) { if (!ROLES[req.body.role]) return res.status(400).json({ error: 'Nível inválido.' }); f.role = req.body.role; }
  if (req.body.active !== undefined) f.active = req.body.active ? 1 : 0;
  if (req.body.password) { if (String(req.body.password).length < 8) return res.status(400).json({ error: 'A senha precisa ter pelo menos 8 caracteres.' }); f.pass_hash = hashPassword(req.body.password); }
  const donos = db.prepare("SELECT COUNT(*) n FROM users WHERE role='dono' AND active=1").get().n;
  if (u.role === 'dono' && donos <= 1 && ((f.role && f.role !== 'dono') || f.active === 0)) return res.status(400).json({ error: 'Precisa existir pelo menos um dono ativo.' });
  const cols = Object.keys(f);
  if (cols.length) db.prepare(`UPDATE users SET ${cols.map((c) => c + '=?').join(',')} WHERE id=?`).run(...cols.map((c) => f[c]), u.id);
  if (f.active === 0 || f.pass_hash) db.prepare('DELETE FROM sessions WHERE user_id=?').run(u.id);
  audit(req.user.name, 'usuario.editar', `${u.username}: ${cols.filter((c) => c !== 'pass_hash').join(', ')}${f.pass_hash ? ' senha' : ''}`);
  res.json({ ok: true });
});

// ---------- configurações ----------
const SETTING_KEYS = ['city', 'hours', 'pickup_enabled', 'delivery_enabled', 'pay_on_delivery', 'pay_online', 'min_order', 'footer_note'];
r.get('/config', can('config'), (req, res) => {
  const s = getSettings();
  let slides = []; try { slides = JSON.parse(s.slides || '[]'); } catch {}
  res.json({ ...Object.fromEntries(SETTING_KEYS.map((k) => [k, s[k]])), slides, mp_configured: mp.enabled() });
});
r.post('/config', can('config'), (req, res) => {
  const b = req.body || {};
  for (const k of SETTING_KEYS) if (b[k] !== undefined) {
    let v = b[k];
    if (['pickup_enabled', 'delivery_enabled', 'pay_on_delivery', 'pay_online'].includes(k)) v = v ? '1' : '0';
    else if (k === 'min_order') v = String(Math.max(0, toCents(v) || 0));
    else v = clean(v, 200);
    setSetting(k, v);
  }
  if (Array.isArray(b.slides)) {
    const slides = b.slides.slice(0, 6).map((x) => ({ tag: clean(x.tag, 40), a: clean(x.a, 40), b: clean(x.b, 40), p: clean(x.p, 140), btn: clean(x.btn, 30), action: clean(x.action, 80) }));
    setSetting('slides', JSON.stringify(slides));
  }
  const s = getSettings();
  if (s.pickup_enabled !== '1' && s.delivery_enabled !== '1') setSetting('pickup_enabled', '1');
  if (s.pay_on_delivery !== '1' && s.pay_online !== '1') setSetting('pay_on_delivery', '1');
  audit(req.user.name, 'config.salvar', Object.keys(b).join(', '));
  res.json({ ok: true });
});

// ---------- integração ----------
r.get('/chaves', can('integracao'), (req, res) => res.json(db.prepare('SELECT id,name,prefix,created,last_used FROM api_keys ORDER BY id DESC').all()));
r.post('/chaves', can('integracao'), (req, res) => {
  const name = clean(req.body.name, 40) || 'Integração';
  const key = 'eco_' + id(24);
  db.prepare('INSERT INTO api_keys (name,hash,prefix,created) VALUES (?,?,?,?)').run(name, sha256(key), key.slice(0, 10), Date.now());
  audit(req.user.name, 'integracao.chave', `Criou chave ${name}`);
  res.json({ key });
});
r.post('/chaves/:id/excluir', can('integracao'), (req, res) => {
  db.prepare('DELETE FROM api_keys WHERE id=?').run(int(req.params.id));
  audit(req.user.name, 'integracao.chave', 'Removeu chave');
  res.json({ ok: true });
});
r.get('/auditoria', can('usuarios'), (req, res) => res.json(db.prepare('SELECT * FROM audit ORDER BY id DESC LIMIT 300').all()));

module.exports = r;
