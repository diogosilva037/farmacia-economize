// Farmácia Economize — servidor (loja + painel de gestão + integrações)
const express = require('express');
const path = require('path');
const { db, getSettings, UPLOADS_DIR } = require('./lib/db');
const { id, sha256, parseCookies, setCookie, clean, rateLimit } = require('./lib/util');
const orders = require('./lib/orders');
const mp = require('./lib/mercadopago');
const { publicProduct, upsertMany } = require('./lib/products');

const PORT = process.env.PORT || 3000;
const app = express();
app.disable('x-powered-by');
app.set('trust proxy', true);

const baseUrl = (req) => (process.env.PUBLIC_URL || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
const ip = (req) => req.ip || 'x';

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  next();
});
app.use('/api/admin/produtos/imagem', express.json({ limit: '4mb' }));
app.use('/api/admin/produtos/importar', express.json({ limit: '25mb' }));
app.use('/api/integracao', express.json({ limit: '25mb' }));
app.use(express.json({ limit: '50kb' }));

// ===================== LOJA =====================
const loja = express.Router();
loja.use((req, res, next) => {
  const c = parseCookies(req);
  let v = c.eco_vid && db.prepare('SELECT * FROM visitors WHERE id=?').get(c.eco_vid);
  if (!v) {
    const vid = id();
    db.prepare('INSERT INTO visitors (id,created) VALUES (?,?)').run(vid, Date.now());
    setCookie(res, 'eco_vid', vid, 365);
    v = db.prepare('SELECT * FROM visitors WHERE id=?').get(vid);
  }
  req.visitor = v;
  if (req.method !== 'GET' && !rateLimit('loja:' + ip(req), 120, 60000)) return res.status(429).json({ error: 'Muitas tentativas. Aguarde um minuto.' });
  next();
});
const favs = (v) => { try { return JSON.parse(v.favorites || '[]'); } catch { return []; } };
const onlineOn = (s) => mp.enabled() && s.pay_online === '1';

loja.get('/config', (req, res) => {
  const s = getSettings();
  let slides = [];
  try { slides = JSON.parse(s.slides || '[]'); } catch {}
  res.json({
    city: s.city, hours: s.hours, footer_note: s.footer_note, slides,
    pickup: s.pickup_enabled === '1', delivery: s.delivery_enabled === '1',
    pay_on_delivery: s.pay_on_delivery === '1', pay_online: onlineOn(s),
    min_order: parseInt(s.min_order, 10) || 0,
    stores: db.prepare('SELECT id,name,address,whatsapp,hours FROM stores WHERE active=1 ORDER BY sort,name').all(),
    neighborhoods: db.prepare('SELECT id,name,fee,min_order,eta FROM neighborhoods WHERE active=1 ORDER BY name').all(),
  });
});
loja.get('/catalogo', (req, res) => {
  res.json(db.prepare('SELECT * FROM products WHERE active=1 ORDER BY featured DESC, name').all().map(publicProduct));
});
loja.get('/conta', (req, res) => {
  const v = req.visitor;
  res.json({ signed: !!v.name, profile: v.name ? { name: v.name, phone: v.phone, neighborhood_id: v.neighborhood_id, address: v.address } : null, favorites: favs(v) });
});
loja.post('/conta', (req, res) => {
  const name = clean(req.body.name, 80);
  const phone = clean(req.body.phone, 20).replace(/[^\d()+\-\s]/g, '');
  if (name.length < 3) return res.status(400).json({ error: 'Informe seu nome completo.' });
  if (phone.replace(/\D/g, '').length < 10) return res.status(400).json({ error: 'Informe o telefone com DDD.' });
  db.prepare('UPDATE visitors SET name=?, phone=? WHERE id=?').run(name, phone, req.visitor.id);
  db.prepare('UPDATE chats SET name=? WHERE id=?').run(name, req.visitor.id);
  const v = db.prepare('SELECT * FROM visitors WHERE id=?').get(req.visitor.id);
  res.json({ signed: true, profile: { name: v.name, phone: v.phone, neighborhood_id: v.neighborhood_id, address: v.address }, favorites: favs(v) });
});
loja.post('/favoritos', (req, res) => {
  const sku = clean(req.body.sku, 60);
  if (!db.prepare('SELECT 1 FROM products WHERE sku=?').get(sku)) return res.status(404).json({ error: 'Produto não encontrado.' });
  const f = favs(req.visitor);
  const i = f.indexOf(sku);
  if (i >= 0) f.splice(i, 1); else f.push(sku);
  db.prepare('UPDATE visitors SET favorites=? WHERE id=?').run(JSON.stringify(f.slice(-200)), req.visitor.id);
  res.json({ favorites: f });
});

const publicOrder = (o) => o && ({
  code: o.code, created: o.created, status: o.status, status_label: o.status_label, fulfillment: o.fulfillment,
  store_name: o.store_name, neighborhood_name: o.neighborhood_name, address: o.address, delivery_fee: o.delivery_fee,
  subtotal: o.subtotal, total: o.total, payment_method: o.payment_method, payment_label: o.payment_label,
  payment_status: o.payment_status, payment_status_label: o.payment_status_label, change_for: o.change_for,
  items: o.items.map((i) => ({ sku: i.sku, name: i.name, size: i.size, price: i.price, qty: i.qty })),
});
loja.get('/pedidos', (req, res) => {
  res.json(db.prepare('SELECT * FROM orders WHERE visitor_id=? ORDER BY id DESC LIMIT 50').all(req.visitor.id).map((o) => publicOrder(orders.full(o))));
});
loja.post('/pedidos', async (req, res) => {
  const v = req.visitor;
  if (!v.name) return res.status(401).json({ error: 'Faça seu cadastro para concluir o pedido.' });
  const recent = db.prepare('SELECT COUNT(*) n FROM orders WHERE visitor_id=? AND created>?').get(v.id, Date.now() - 60000).n;
  if (recent >= 3) return res.status(429).json({ error: 'Aguarde um minuto antes de fazer outro pedido.' });
  let order;
  try { order = orders.createOrder({ visitor: v, input: req.body || {}, onlineAvailable: onlineOn(getSettings()) }); }
  catch (e) { return res.status(400).json({ error: e.message }); }
  let pay_url = null;
  if (order.payment_method === 'online') {
    try {
      const pref = await mp.createPreference(order, order.items, baseUrl(req));
      db.prepare('UPDATE orders SET mp_preference=? WHERE id=?').run(pref.id, order.id);
      pay_url = pref.url;
    } catch (e) {
      console.error(e.message);
      orders.addEvent(order.id, 'sistema', 'Falha ao gerar link de pagamento: ' + e.message);
    }
  }
  res.json({ order: publicOrder(order), pay_url });
});
loja.get('/pedidos/:code', async (req, res) => {
  let o = orders.byCode(req.params.code);
  if (!o || o.visitor_id !== req.visitor.id) return res.status(404).json({ error: 'Pedido não encontrado.' });
  if (o.payment_method === 'online' && o.payment_status !== 'pago' && mp.enabled()) {
    try { const p = await mp.findPaymentByOrder(o.code); if (p) orders.applyPayment(p); } catch (e) { console.error(e.message); }
    o = orders.byCode(o.code);
  }
  res.json(publicOrder(orders.full(o)));
});
loja.post('/pedidos/:code/pagar', async (req, res) => {
  const o = orders.byCode(req.params.code);
  if (!o || o.visitor_id !== req.visitor.id) return res.status(404).json({ error: 'Pedido não encontrado.' });
  if (o.payment_method !== 'online' || o.payment_status === 'pago' || o.status === 'cancelado') return res.status(400).json({ error: 'Este pedido não está aguardando pagamento online.' });
  if (!mp.enabled()) return res.status(503).json({ error: 'Pagamento online indisponível no momento.' });
  try {
    const full = orders.full(o);
    const pref = await mp.createPreference(full, full.items, baseUrl(req));
    db.prepare('UPDATE orders SET mp_preference=? WHERE id=?').run(pref.id, o.id);
    res.json({ pay_url: pref.url });
  } catch (e) { res.status(502).json({ error: 'Não foi possível gerar o pagamento. Tente novamente.' }); }
});

// chat do cliente
loja.get('/chat', (req, res) => {
  res.json({ messages: db.prepare('SELECT from_role "from", text, at FROM messages WHERE chat_id=? ORDER BY id DESC LIMIT 200').all(req.visitor.id).reverse() });
});
loja.post('/chat', (req, res) => {
  const text = clean(req.body.text, 1000);
  if (!text) return res.status(400).json({ error: 'Escreva sua mensagem.' });
  const v = req.visitor;
  const last = db.prepare("SELECT COUNT(*) n FROM messages WHERE chat_id=? AND from_role='cliente' AND at>?").get(v.id, Date.now() - 60000).n;
  if (last >= 10) return res.status(429).json({ error: 'Muitas mensagens seguidas. Aguarde um pouco.' });
  const now = Date.now();
  db.prepare(`INSERT INTO chats (id,name,updated,unread) VALUES (?,?,?,1)
    ON CONFLICT(id) DO UPDATE SET updated=excluded.updated, unread=unread+1, name=excluded.name`).run(v.id, v.name || 'Visitante', now);
  db.prepare("INSERT INTO messages (chat_id,from_role,text,at) VALUES (?,'cliente',?,?)").run(v.id, text, now);
  res.json({ messages: db.prepare('SELECT from_role "from", text, at FROM messages WHERE chat_id=? ORDER BY id DESC LIMIT 200').all(v.id).reverse() });
});
app.use('/api/loja', loja);

// ===================== MERCADO PAGO =====================
app.post('/api/webhooks/mercadopago', async (req, res) => {
  res.sendStatus(200);
  try {
    const type = req.query.type || req.query.topic || (req.body && (req.body.type || req.body.topic));
    const pid = req.query['data.id'] || req.query.id || (req.body && req.body.data && req.body.data.id);
    if (type === 'payment' && pid && mp.enabled()) orders.applyPayment(await mp.getPayment(pid));
  } catch (e) { console.error('webhook MP:', e.message); }
});

// ===================== INTEGRAÇÃO (Alpha7 ou outro sistema) =====================
const integ = express.Router();
integ.use((req, res, next) => {
  const auth = req.get('authorization') || '';
  const key = auth.startsWith('Bearer ') ? auth.slice(7).trim() : req.get('x-api-key');
  if (!rateLimit('integ:' + ip(req), 300, 60000)) return res.status(429).json({ error: 'Muitas requisições.' });
  const row = key && db.prepare('SELECT * FROM api_keys WHERE hash=?').get(sha256(key));
  if (!row) return res.status(401).json({ error: 'Chave de integração inválida.' });
  db.prepare('UPDATE api_keys SET last_used=? WHERE id=?').run(Date.now(), row.id);
  req.keyName = row.name;
  next();
});
integ.get('/produtos', (req, res) => {
  res.json(db.prepare('SELECT sku codigo, ean, name nome, category categoria, size apresentacao, price preco_centavos, previous preco_de_centavos, stock estoque, active ativo, updated_at FROM products ORDER BY id').all());
});
integ.post('/produtos', (req, res) => {
  const rows = Array.isArray(req.body) ? req.body : Array.isArray(req.body.produtos) ? req.body.produtos : null;
  if (!rows) return res.status(400).json({ error: 'Envie uma lista de produtos.' });
  res.json(upsertMany(rows, { source: 'api:' + req.keyName, user: 'API ' + req.keyName, createNew: req.query.criar !== '0' }));
});
integ.get('/pedidos', (req, res) => {
  const since = parseInt(req.query.desde, 10) || 0;
  const list = db.prepare('SELECT * FROM orders WHERE updated>=? ORDER BY updated LIMIT 500').all(since).map(orders.full)
    .map(({ visitor_id, mp_preference, ...o }) => o);
  res.json(list);
});
app.use('/api/integracao', integ);

// ===================== PAINEL DE GESTÃO =====================
app.use('/api/admin', require('./routes/admin'));

app.use('/api', (req, res) => res.status(404).json({ error: 'Não encontrado.' }));

// ===================== ARQUIVOS =====================
app.use('/uploads', express.static(UPLOADS_DIR, { maxAge: '30d', fallthrough: false }));
app.use(express.static(path.join(__dirname, 'public'), {
  maxAge: '7d',
  setHeaders: (res, file) => { if (/\.(html|js|css)$/.test(file)) res.setHeader('Cache-Control', 'no-cache'); },
}));
app.get(['/admin', '/admin/*'], (req, res) => res.sendFile(path.join(__dirname, 'public', 'admin', 'index.html')));
app.get('*', (req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));

app.use((err, req, res, next) => {
  console.error(err);
  if (res.headersSent) return;
  res.status(err.status || 500).json({ error: err.type === 'entity.too.large' ? 'Arquivo grande demais.' : 'Erro no servidor.' });
});

app.listen(PORT, () => console.log(`Farmácia Economize rodando na porta ${PORT}`));
