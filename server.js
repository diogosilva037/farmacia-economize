// Farmácia Economize — servidor do site (Express + arquivo JSON)
const express = require('express');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || 3000;
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'loja.json');
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || '';

const STORES = [
  { id: 'loja1', name: 'Loja 1', address: 'Av. Rio Grande do Sul, 905', whatsapp: '5565996681361' },
  { id: 'loja2', name: 'Loja 2', address: 'Av. das Nações, próximo ao semáforo do Posto Sena', whatsapp: '5565999128579' },
];

const PRODUCTS = [
  { sku: 'solar', name: 'Protetor Solar FPS 50', category: 'Dermocosméticos', size: '120 g', price: 3990, previous: 5990, description: 'Protetor solar facial e corporal em bisnaga de 120 g.', tint: '#f6f3ee' },
  { sku: 'serum', name: 'Sérum Facial Vitamina C', category: 'Dermocosméticos', size: '30 ml', price: 3490, previous: 4990, description: 'Sérum facial com vitamina C em frasco de vidro com conta-gotas.', tint: '#fbf0ea' },
  { sku: 'hidratante', name: 'Loção Hidratante Corporal', category: 'Higiene e beleza', size: '200 ml', price: 2490, previous: 3490, description: 'Loção de uso corporal com válvula dosadora.', tint: '#eef3f8' },
  { sku: 'shampoo', name: 'Shampoo Infantil Suave', category: 'Mamãe e bebê', size: '200 ml', price: 1890, previous: 2490, description: 'Shampoo infantil em embalagem de 200 ml.', tint: '#fdf5e4' },
  { sku: 'sabonete', name: 'Sabonete em Barra', category: 'Higiene e beleza', size: '90 g', price: 590, previous: 790, description: 'Sabonete perfumado em barra de 90 g.', tint: '#fbecef' },
  { sku: 'escova', name: 'Escova Dental Macia', category: 'Saúde bucal', size: '1 unidade', price: 890, previous: 1290, description: 'Escova dental com cerdas macias.', tint: '#edf4ef' },
];

// ---------- armazenamento ----------
function emptyDb() {
  return { visitors: {}, orders: [], chats: {}, staffTokens: {} };
}
let db = emptyDb();
try {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (fs.existsSync(DATA_FILE)) db = { ...emptyDb(), ...JSON.parse(fs.readFileSync(DATA_FILE, 'utf8')) };
} catch (e) {
  console.error('Não foi possível ler os dados, começando do zero:', e.message);
}
let saveTimer = null;
function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try {
      const tmp = DATA_FILE + '.tmp';
      fs.writeFileSync(tmp, JSON.stringify(db));
      fs.renameSync(tmp, DATA_FILE);
    } catch (e) { console.error('Erro ao salvar dados:', e.message); }
  }, 200);
}

// ---------- utilidades ----------
const id = (n = 12) => crypto.randomBytes(n).toString('hex');
function parseCookies(req) {
  const out = {};
  (req.headers.cookie || '').split(';').forEach((p) => {
    const i = p.indexOf('=');
    if (i > 0) out[p.slice(0, i).trim()] = decodeURIComponent(p.slice(i + 1).trim());
  });
  return out;
}
function setCookie(res, name, value, maxAgeDays) {
  const secure = process.env.NODE_ENV === 'production' || process.env.RAILWAY_ENVIRONMENT ? '; Secure' : '';
  res.append('Set-Cookie', `${name}=${encodeURIComponent(value)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeDays * 86400}${secure}`);
}
const clean = (s, max) => String(s || '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max);
const productBySku = (sku) => PRODUCTS.find((p) => p.sku === sku);

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', true);
app.use(express.json({ limit: '20kb' }));

// visitante identificado por cookie
app.use('/api', (req, res, next) => {
  const c = parseCookies(req);
  let vid = c.eco_vid;
  if (!vid || !db.visitors[vid]) {
    vid = id();
    db.visitors[vid] = { id: vid, created: Date.now(), profile: null, favorites: [] };
    setCookie(res, 'eco_vid', vid, 365);
    save();
  }
  req.visitor = db.visitors[vid];
  req.isStaff = !!(c.eco_staff && db.staffTokens[c.eco_staff]);
  next();
});

// ---------- loja ----------
app.get('/api/loja/catalogo', (req, res) => res.json(PRODUCTS));
app.get('/api/loja/lojas', (req, res) => res.json(STORES));

app.get('/api/loja/conta', (req, res) => {
  const v = req.visitor;
  res.json({ signed: !!v.profile, profile: v.profile, favorites: v.favorites, staff: req.isStaff, panel: !!ADMIN_PASSWORD });
});

app.post('/api/loja/conta', (req, res) => {
  const name = clean(req.body.name, 80);
  const phone = clean(req.body.phone, 20).replace(/[^\d()+\-\s]/g, '');
  if (name.length < 3) return res.status(400).json({ error: 'Informe seu nome completo.' });
  if (phone.replace(/\D/g, '').length < 10) return res.status(400).json({ error: 'Informe o telefone com DDD.' });
  req.visitor.profile = { name, phone };
  const chat = db.chats[req.visitor.id];
  if (chat) chat.name = name;
  save();
  res.json({ signed: true, profile: req.visitor.profile, favorites: req.visitor.favorites });
});

app.post('/api/loja/favoritos', (req, res) => {
  const sku = clean(req.body.sku, 40);
  if (!productBySku(sku)) return res.status(404).json({ error: 'Produto não encontrado.' });
  const f = req.visitor.favorites;
  const i = f.indexOf(sku);
  if (i >= 0) f.splice(i, 1); else f.push(sku);
  save();
  res.json({ favorites: f });
});

app.get('/api/loja/pedidos', (req, res) => {
  res.json(db.orders.filter((o) => o.visitor === req.visitor.id).slice().reverse());
});

app.post('/api/loja/pedidos', (req, res) => {
  const v = req.visitor;
  if (!v.profile) return res.status(401).json({ error: 'Faça seu cadastro para concluir o pedido.' });
  const store = STORES.find((s) => s.id === req.body.store);
  if (!store) return res.status(400).json({ error: 'Escolha a unidade de retirada.' });
  const items = (Array.isArray(req.body.items) ? req.body.items : []).slice(0, 30).map((it) => {
    const p = productBySku(it.sku);
    const qty = Math.max(1, Math.min(20, parseInt(it.qty, 10) || 1));
    return p && { sku: p.sku, name: p.name, size: p.size, price: p.price, qty };
  }).filter(Boolean);
  if (!items.length) return res.status(400).json({ error: 'Sua sacola está vazia.' });
  const recent = db.orders.filter((o) => o.visitor === v.id && Date.now() - o.created < 60000).length;
  if (recent >= 3) return res.status(429).json({ error: 'Aguarde um minuto antes de fazer outro pedido.' });
  const order = {
    id: 'EC' + String(db.orders.length + 1).padStart(4, '0'),
    visitor: v.id, customer: v.profile, store: store.id, storeName: `${store.name} · ${store.address}`,
    items, total: items.reduce((s, i) => s + i.price * i.qty, 0), status: 'Recebido', created: Date.now(),
  };
  db.orders.push(order);
  save();
  res.json(order);
});

// ---------- chat do cliente ----------
function chatFor(v, create) {
  let c = db.chats[v.id];
  if (!c && create) {
    c = db.chats[v.id] = { id: v.id, name: v.profile ? v.profile.name : 'Visitante', messages: [], updated: Date.now(), unread: 0 };
  }
  return c;
}
app.get('/api/loja/chat', (req, res) => {
  const c = chatFor(req.visitor, false);
  res.json({ messages: c ? c.messages : [] });
});
app.post('/api/loja/chat', (req, res) => {
  const text = clean(req.body.text, 1000);
  if (!text) return res.status(400).json({ error: 'Escreva sua mensagem.' });
  const c = chatFor(req.visitor, true);
  const lastMinute = c.messages.filter((m) => m.from === 'cliente' && Date.now() - m.at < 60000).length;
  if (lastMinute >= 10) return res.status(429).json({ error: 'Muitas mensagens seguidas. Aguarde um pouco.' });
  c.messages.push({ from: 'cliente', text, at: Date.now() });
  if (c.messages.length > 300) c.messages.splice(0, c.messages.length - 300);
  c.updated = Date.now();
  c.unread = (c.unread || 0) + 1;
  save();
  res.json({ messages: c.messages });
});

// ---------- painel de atendimento ----------
app.post('/api/painel/entrar', (req, res) => {
  if (!ADMIN_PASSWORD) return res.status(503).json({ error: 'Painel desativado: defina a variável ADMIN_PASSWORD no Railway.' });
  const given = Buffer.from(String(req.body.senha || ''));
  const real = Buffer.from(ADMIN_PASSWORD);
  if (given.length !== real.length || !crypto.timingSafeEqual(given, real)) {
    return setTimeout(() => res.status(401).json({ error: 'Senha incorreta.' }), 800);
  }
  const t = id(24);
  db.staffTokens[t] = Date.now();
  save();
  setCookie(res, 'eco_staff', t, 30);
  res.json({ ok: true });
});
app.post('/api/painel/sair', (req, res) => {
  const t = parseCookies(req).eco_staff;
  if (t) { delete db.staffTokens[t]; save(); }
  setCookie(res, 'eco_staff', '', 0);
  res.json({ ok: true });
});
app.use('/api/painel', (req, res, next) => (req.isStaff ? next() : res.status(401).json({ error: 'Entre com a senha do painel.' })));

app.get('/api/painel/conversas', (req, res) => {
  const list = Object.values(db.chats)
    .filter((c) => c.messages.length)
    .sort((a, b) => b.updated - a.updated)
    .map((c) => {
      const v = db.visitors[c.id];
      const last = c.messages[c.messages.length - 1];
      return { id: c.id, name: (v && v.profile && v.profile.name) || c.name, phone: v && v.profile ? v.profile.phone : '', last: last.text, lastFrom: last.from, updated: c.updated, unread: c.unread || 0 };
    });
  res.json(list);
});
app.get('/api/painel/conversas/:id', (req, res) => {
  const c = db.chats[req.params.id];
  if (!c) return res.status(404).json({ error: 'Conversa não encontrada.' });
  if (c.unread) { c.unread = 0; save(); }
  res.json({ messages: c.messages });
});
app.post('/api/painel/conversas/:id', (req, res) => {
  const c = db.chats[req.params.id];
  if (!c) return res.status(404).json({ error: 'Conversa não encontrada.' });
  const text = clean(req.body.text, 1000);
  if (!text) return res.status(400).json({ error: 'Escreva a resposta.' });
  c.messages.push({ from: 'equipe', text, at: Date.now() });
  c.updated = Date.now();
  c.unread = 0;
  save();
  res.json({ messages: c.messages });
});
app.get('/api/painel/pedidos', (req, res) => res.json(db.orders.slice().reverse().slice(0, 200)));
app.post('/api/painel/pedidos/:id', (req, res) => {
  const o = db.orders.find((x) => x.id === req.params.id);
  const allowed = ['Recebido', 'Separando', 'Pronto para retirada', 'Retirado', 'Cancelado'];
  if (!o) return res.status(404).json({ error: 'Pedido não encontrado.' });
  if (!allowed.includes(req.body.status)) return res.status(400).json({ error: 'Status inválido.' });
  o.status = req.body.status;
  save();
  res.json(o);
});

app.use('/api', (req, res) => res.status(404).json({ error: 'Não encontrado.' }));

// ---------- arquivos do site ----------
app.use(express.static(path.join(__dirname, 'public'), {
  maxAge: '7d',
  setHeaders: (res, file) => { if (file.endsWith('.html')) res.setHeader('Cache-Control', 'no-cache'); },
}));
app.get('*', (req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));

app.listen(PORT, () => console.log(`Farmácia Economize rodando na porta ${PORT}`));
