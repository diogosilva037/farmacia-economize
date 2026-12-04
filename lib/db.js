// Banco de dados SQLite (embutido no Node 22+)
const { DatabaseSync } = require('node:sqlite');
const fs = require('fs');
const path = require('path');

const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, '..', 'data');
fs.mkdirSync(DATA_DIR, { recursive: true });
const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

const db = new DatabaseSync(path.join(DATA_DIR, 'economize.db'));
db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;');

db.exec(`
CREATE TABLE IF NOT EXISTS products (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  sku TEXT UNIQUE NOT NULL,
  ean TEXT,
  name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'Outros',
  size TEXT DEFAULT '',
  description TEXT DEFAULT '',
  price INTEGER NOT NULL DEFAULT 0,
  previous INTEGER DEFAULT 0,
  cost INTEGER DEFAULT 0,
  stock INTEGER NOT NULL DEFAULT 0,
  track_stock INTEGER NOT NULL DEFAULT 1,
  active INTEGER NOT NULL DEFAULT 1,
  featured INTEGER NOT NULL DEFAULT 0,
  image TEXT DEFAULT '',
  tint TEXT DEFAULT '#f4f6f9',
  source TEXT DEFAULT 'manual',
  updated_at INTEGER
);
CREATE INDEX IF NOT EXISTS idx_products_ean ON products(ean);
CREATE TABLE IF NOT EXISTS stores (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, address TEXT DEFAULT '', whatsapp TEXT DEFAULT '',
  hours TEXT DEFAULT '', active INTEGER NOT NULL DEFAULT 1, sort INTEGER DEFAULT 0
);
CREATE TABLE IF NOT EXISTS neighborhoods (
  id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT UNIQUE NOT NULL, fee INTEGER NOT NULL DEFAULT 0,
  min_order INTEGER NOT NULL DEFAULT 0, eta TEXT DEFAULT '', active INTEGER NOT NULL DEFAULT 1,
  lat REAL, lng REAL
);
CREATE TABLE IF NOT EXISTS visitors (
  id TEXT PRIMARY KEY, created INTEGER, name TEXT, phone TEXT, favorites TEXT DEFAULT '[]',
  neighborhood_id INTEGER, address TEXT DEFAULT ''
);
CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT UNIQUE,
  visitor_id TEXT,
  customer_name TEXT, customer_phone TEXT,
  fulfillment TEXT NOT NULL DEFAULT 'retirada',
  store_id TEXT, store_name TEXT,
  neighborhood_id INTEGER, neighborhood_name TEXT, address TEXT DEFAULT '',
  delivery_fee INTEGER NOT NULL DEFAULT 0,
  subtotal INTEGER NOT NULL DEFAULT 0,
  total INTEGER NOT NULL DEFAULT 0,
  payment_method TEXT NOT NULL DEFAULT 'dinheiro',
  change_for INTEGER DEFAULT 0,
  payment_status TEXT NOT NULL DEFAULT 'pendente',
  mp_preference TEXT, mp_payment_id TEXT,
  status TEXT NOT NULL DEFAULT 'novo',
  notes TEXT DEFAULT '',
  cancel_reason TEXT DEFAULT '',
  created INTEGER, updated INTEGER
);
CREATE INDEX IF NOT EXISTS idx_orders_created ON orders(created);
CREATE INDEX IF NOT EXISTS idx_orders_visitor ON orders(visitor_id);
CREATE TABLE IF NOT EXISTS order_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT, order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id INTEGER, sku TEXT, name TEXT, size TEXT, price INTEGER, qty INTEGER
);
CREATE INDEX IF NOT EXISTS idx_items_order ON order_items(order_id);
CREATE TABLE IF NOT EXISTS order_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT, order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  at INTEGER, user_name TEXT, text TEXT
);
CREATE TABLE IF NOT EXISTS chats (
  id TEXT PRIMARY KEY, name TEXT, updated INTEGER, unread INTEGER DEFAULT 0
);
CREATE TABLE IF NOT EXISTS messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT, chat_id TEXT NOT NULL, from_role TEXT, user_name TEXT, text TEXT, at INTEGER
);
CREATE INDEX IF NOT EXISTS idx_messages_chat ON messages(chat_id);
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, username TEXT UNIQUE NOT NULL,
  pass_hash TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'atendente', active INTEGER NOT NULL DEFAULT 1,
  created INTEGER, last_login INTEGER
);
CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, created INTEGER, expires INTEGER
);
CREATE TABLE IF NOT EXISTS settings ( key TEXT PRIMARY KEY, value TEXT );
CREATE TABLE IF NOT EXISTS api_keys (
  id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT, hash TEXT UNIQUE, prefix TEXT, created INTEGER, last_used INTEGER
);
CREATE TABLE IF NOT EXISTS audit (
  id INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER, user_name TEXT, action TEXT, detail TEXT
);
`);

// ---------- dados iniciais ----------
function seed() {
  const has = db.prepare('SELECT COUNT(*) n FROM products').get().n;
  if (!has) {
    const ins = db.prepare(`INSERT INTO products (sku,name,category,size,description,price,previous,stock,featured,image,tint,updated_at)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`);
    const now = Date.now();
    [
      ['solar', 'Protetor Solar FPS 50', 'Dermocosméticos', '120 g', 'Protetor solar facial e corporal em bisnaga de 120 g.', 3990, 5990, '#f6f3ee'],
      ['serum', 'Sérum Facial Vitamina C', 'Dermocosméticos', '30 ml', 'Sérum facial com vitamina C em frasco de vidro com conta-gotas.', 3490, 4990, '#fbf0ea'],
      ['hidratante', 'Loção Hidratante Corporal', 'Higiene e beleza', '200 ml', 'Loção de uso corporal com válvula dosadora.', 2490, 3490, '#eef3f8'],
      ['shampoo', 'Shampoo Infantil Suave', 'Mamãe e bebê', '200 ml', 'Shampoo infantil em embalagem de 200 ml.', 1890, 2490, '#fdf5e4'],
      ['sabonete', 'Sabonete em Barra', 'Higiene e beleza', '90 g', 'Sabonete perfumado em barra de 90 g.', 590, 790, '#fbecef'],
      ['escova', 'Escova Dental Macia', 'Saúde bucal', '1 unidade', 'Escova dental com cerdas macias.', 890, 1290, '#edf4ef'],
    ].forEach(([sku, name, cat, size, desc, price, prev, tint]) =>
      ins.run(sku, name, cat, size, desc, price, prev, 60, 1, `/img/produtos/${sku}.webp`, tint, now));
  }
  if (!db.prepare('SELECT COUNT(*) n FROM stores').get().n) {
    const ins = db.prepare('INSERT INTO stores (id,name,address,whatsapp,hours,sort) VALUES (?,?,?,?,?,?)');
    ins.run('loja1', 'Loja 1', 'Av. Rio Grande do Sul, 905', '5565996681361', 'Todos os dias, das 7h à meia-noite', 1);
    ins.run('loja2', 'Loja 2', 'Av. das Nações, próximo ao semáforo do Posto Sena', '5565999128579', 'Todos os dias, das 7h à meia-noite', 2);
  }
  if (!db.prepare('SELECT COUNT(*) n FROM neighborhoods').get().n) {
    const ins = db.prepare('INSERT INTO neighborhoods (name,fee,eta,active) VALUES (?,?,?,?)');
    const bairros = ['Centro', 'Alvorada', 'Bandeirantes', 'Bom Jesus', 'Cidade Nova', 'Florais dos Buritis', 'Jaime Seiti Fujii',
      'Jardim Amazônia', 'Jardim Cerrado', 'Jardim das Palmeiras', 'Jardim Esperança I', 'Jardim Imperial', 'Jardim Primaveras',
      'Loteamento Alamedas dos Buritis', 'Menino Deus', 'Parque das Américas', 'Parque das Araras', 'Parque das Emas',
      'Parque dos Buritis', 'Pioneiro', 'Rio Verde', 'Tessele Júnior', 'Veneza', 'Vida Nova', 'Águas do Cerrado'];
    bairros.forEach((b) => ins.run(b, 500, '30 a 60 min', 1));
    ['Industrial', 'Industrial V', 'Industrial VI', 'Loteamento Industrial VII', 'Complexo Industrial Senador Atílio Fontana', 'Agrovila Itambiquara']
      .forEach((b) => ins.run(b, 1000, '60 a 90 min', 0));
  }
  const defaults = {
    slides: JSON.stringify([
      { tag: 'Ofertas da semana', a: 'Mais cuidado,', b: 'menos gasto.', p: 'Os essenciais do seu dia a dia com preços que cabem no bolso.', btn: 'Explorar ofertas', action: 'ofertas' },
      { tag: 'Dermocosméticos', a: 'Sua pele,', b: 'seu cuidado.', p: 'Encontre protetor solar e sérum facial na nossa seleção.', btn: 'Ver dermocosméticos', action: 'cat:Dermocosméticos' },
      { tag: 'Pertinho de você', a: 'Sua farmácia,', b: 'aqui em Lucas.', p: 'Encontre a unidade Economize mais próxima de você.', btn: 'Conhecer as lojas', action: 'lojas' },
    ]),
    city: 'Lucas do Rio Verde, MT',
    hours: 'Todos os dias, das 7h à meia-noite',
    pickup_enabled: '1',
    delivery_enabled: '1',
    pay_on_delivery: '1',
    pay_online: '1',
    min_order: '0',
    footer_note: 'Imagens ilustrativas. Preços válidos para compras no site.',
  };
  const ins = db.prepare('INSERT OR IGNORE INTO settings (key,value) VALUES (?,?)');
  Object.entries(defaults).forEach(([k, v]) => ins.run(k, v));
}
seed();

function getSettings() {
  const out = {};
  db.prepare('SELECT key,value FROM settings').all().forEach((r) => { out[r.key] = r.value; });
  return out;
}
function setSetting(k, v) { db.prepare('INSERT INTO settings (key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').run(k, String(v)); }

function tx(fn) {
  db.exec('BEGIN IMMEDIATE');
  try { const r = fn(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; }
}

function audit(user, action, detail) {
  db.prepare('INSERT INTO audit (at,user_name,action,detail) VALUES (?,?,?,?)').run(Date.now(), user || 'sistema', action, String(detail || '').slice(0, 500));
}

module.exports = { db, tx, getSettings, setSetting, audit, DATA_DIR, UPLOADS_DIR };
