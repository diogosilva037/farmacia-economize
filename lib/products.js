// Cadastro de produtos: atualização em massa (planilha do Alpha7 ou API de integração)
const { db, tx, audit } = require('./db');
const { toCents, slug, clean } = require('./util');

const TINTS = ['#f6f3ee', '#fbf0ea', '#eef3f8', '#fdf5e4', '#fbecef', '#edf4ef', '#f1eef8', '#eef6f6'];

function publicProduct(p) {
  return {
    sku: p.sku, name: p.name, category: p.category, size: p.size, description: p.description,
    price: p.price, previous: p.previous, image: p.image || '', tint: p.tint, featured: !!p.featured,
    available: !p.track_stock || p.stock > 0, low: !!p.track_stock && p.stock > 0 && p.stock <= 3,
  };
}

// row: { codigo|sku, ean, nome, categoria, apresentacao, descricao, preco, preco_de, custo, estoque, ativo }
function normalizeRow(r) {
  const g = (...keys) => { for (const k of keys) if (r[k] !== undefined && r[k] !== null && String(r[k]).trim() !== '') return r[k]; return undefined; };
  const stockRaw = g('estoque', 'stock', 'saldo', 'quantidade');
  const ativo = g('ativo', 'active');
  return {
    sku: clean(g('codigo', 'sku', 'cod', 'código') ?? '', 60),
    ean: clean(g('ean', 'codigo_barras', 'barras', 'gtin') ?? '', 20).replace(/\D/g, ''),
    name: clean(g('nome', 'name', 'descricao_produto', 'produto') ?? '', 140),
    category: clean(g('categoria', 'category', 'grupo', 'secao') ?? '', 60),
    size: clean(g('apresentacao', 'size', 'tamanho', 'embalagem') ?? '', 60),
    description: clean(g('descricao', 'description') ?? '', 600),
    price: toCents(g('preco', 'price', 'preco_venda', 'valor')),
    previous: toCents(g('preco_de', 'previous', 'preco_antigo', 'preco_tabela')),
    cost: toCents(g('custo', 'cost', 'preco_custo')),
    stock: stockRaw === undefined ? undefined : Math.max(0, Math.round(parseFloat(String(stockRaw).replace(',', '.')) || 0)),
    active: ativo === undefined ? undefined : /^(1|s|sim|true|ativo|y|yes)$/i.test(String(ativo).trim()) ? 1 : 0,
  };
}

function upsertMany(rows, { source = 'planilha', user = 'sistema', createNew = true } = {}) {
  const res = { criados: 0, atualizados: 0, ignorados: 0, erros: [] };
  const now = Date.now();
  tx(() => {
    const findSku = db.prepare('SELECT * FROM products WHERE sku=?');
    const findEan = db.prepare('SELECT * FROM products WHERE ean=? AND ean<>\'\'');
    rows.slice(0, 20000).forEach((raw, i) => {
      const r = normalizeRow(raw || {});
      if (!r.sku && !r.ean) { res.ignorados++; if (res.erros.length < 30) res.erros.push(`Linha ${i + 2}: sem código nem EAN`); return; }
      let p = (r.sku && findSku.get(r.sku)) || (r.ean && findEan.get(r.ean));
      if (p) {
        const f = [], v = [];
        const set = (col, val) => { if (val !== undefined && val !== null && val !== '') { f.push(`${col}=?`); v.push(val); } };
        set('name', r.name); set('category', r.category); set('size', r.size); set('description', r.description);
        set('price', r.price); set('previous', r.previous); set('cost', r.cost); set('stock', r.stock); set('active', r.active);
        if (r.ean && !p.ean) set('ean', r.ean);
        if (!f.length) { res.ignorados++; return; }
        f.push('updated_at=?', 'source=?'); v.push(now, source, p.id);
        db.prepare(`UPDATE products SET ${f.join(',')} WHERE id=?`).run(...v);
        res.atualizados++;
      } else {
        if (!createNew) { res.ignorados++; return; }
        if (!r.name || !r.price) { res.ignorados++; if (res.erros.length < 30) res.erros.push(`Linha ${i + 2}: produto novo sem nome ou preço`); return; }
        const sku = r.sku || r.ean || slug(r.name);
        db.prepare(`INSERT INTO products (sku,ean,name,category,size,description,price,previous,cost,stock,active,tint,source,updated_at)
          VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(sku, r.ean, r.name, r.category || 'Outros', r.size, r.description, r.price,
          r.previous || 0, r.cost || 0, r.stock ?? 0, r.active ?? 1, TINTS[Math.floor(Math.random() * TINTS.length)], source, now);
        res.criados++;
      }
    });
  });
  audit(user, 'produtos.importar', `${source}: ${res.criados} novos, ${res.atualizados} atualizados, ${res.ignorados} ignorados`);
  return res;
}

module.exports = { publicProduct, upsertMany, TINTS };
