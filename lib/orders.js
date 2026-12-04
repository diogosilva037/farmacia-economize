// Regras de pedidos: criação, status, estoque e pagamento
const { db, tx, getSettings, audit } = require('./db');

const STATUS = {
  aguardando_pagamento: 'Aguardando pagamento',
  novo: 'Novo',
  confirmado: 'Confirmado',
  separando: 'Separando',
  pronto: 'Pronto para retirada',
  saiu_entrega: 'Saiu para entrega',
  concluido: 'Concluído',
  cancelado: 'Cancelado',
};
const PAYMENT = { dinheiro: 'Dinheiro', cartao: 'Cartão na entrega/retirada', pix: 'Pix na entrega/retirada', online: 'Online (Mercado Pago)' };
const PAY_STATUS = { pendente: 'Pendente', pago: 'Pago', recusado: 'Recusado', estornado: 'Estornado' };

function itemsOf(orderId) { return db.prepare('SELECT * FROM order_items WHERE order_id=?').all(orderId); }
function eventsOf(orderId) { return db.prepare('SELECT at,user_name,text FROM order_events WHERE order_id=? ORDER BY id').all(orderId); }
function addEvent(orderId, user, text) { db.prepare('INSERT INTO order_events (order_id,at,user_name,text) VALUES (?,?,?,?)').run(orderId, Date.now(), user || 'sistema', text); }
function full(o) {
  if (!o) return null;
  return { ...o, items: itemsOf(o.id), status_label: STATUS[o.status] || o.status, payment_label: PAYMENT[o.payment_method] || o.payment_method, payment_status_label: PAY_STATUS[o.payment_status] || o.payment_status };
}
const byCode = (code) => db.prepare('SELECT * FROM orders WHERE code=?').get(code);

// Cria pedido validando estoque, bairro e configurações
function createOrder({ visitor, input, onlineAvailable }) {
  const s = getSettings();
  const fulfillment = input.fulfillment === 'entrega' ? 'entrega' : 'retirada';
  if (fulfillment === 'entrega' && s.delivery_enabled !== '1') throw new Error('Entrega indisponível no momento.');
  if (fulfillment === 'retirada' && s.pickup_enabled !== '1') throw new Error('Retirada indisponível no momento.');

  let store = null, hood = null, address = '';
  if (fulfillment === 'retirada') {
    store = db.prepare('SELECT * FROM stores WHERE id=? AND active=1').get(String(input.store || ''));
    if (!store) throw new Error('Escolha a unidade de retirada.');
  } else {
    hood = db.prepare('SELECT * FROM neighborhoods WHERE id=? AND active=1').get(parseInt(input.neighborhood, 10) || 0);
    if (!hood) throw new Error('Escolha um bairro atendido para a entrega.');
    const a = input.address || {};
    const street = String(a.street || '').trim().slice(0, 120), number = String(a.number || '').trim().slice(0, 20);
    if (street.length < 3 || !number) throw new Error('Informe rua e número para a entrega.');
    address = [`${street}, ${number}`, String(a.complement || '').trim().slice(0, 80), String(a.reference || '').trim().slice(0, 120) && `Ref.: ${String(a.reference).trim().slice(0, 120)}`].filter(Boolean).join(' · ');
    store = db.prepare('SELECT * FROM stores WHERE active=1 ORDER BY sort LIMIT 1').get();
  }

  const method = ['dinheiro', 'cartao', 'pix', 'online'].includes(input.payment) ? input.payment : null;
  if (!method) throw new Error('Escolha a forma de pagamento.');
  if (method === 'online' && (!onlineAvailable || s.pay_online !== '1')) throw new Error('Pagamento online indisponível. Escolha pagar na entrega ou retirada.');
  if (method !== 'online' && s.pay_on_delivery !== '1') throw new Error('Escolha o pagamento online.');

  const raw = (Array.isArray(input.items) ? input.items : []).slice(0, 50);
  if (!raw.length) throw new Error('Sua sacola está vazia.');

  return tx(() => {
    const items = [];
    for (const it of raw) {
      const p = db.prepare('SELECT * FROM products WHERE sku=? AND active=1').get(String(it.sku || ''));
      if (!p) continue;
      const qty = Math.max(1, Math.min(50, parseInt(it.qty, 10) || 1));
      if (p.track_stock && p.stock < qty) throw new Error(p.stock > 0 ? `Só temos ${p.stock} unidade(s) de ${p.name}.` : `${p.name} está esgotado.`);
      items.push({ p, qty });
    }
    if (!items.length) throw new Error('Os produtos da sacola não estão mais disponíveis.');
    const subtotal = items.reduce((t, i) => t + i.p.price * i.qty, 0);
    const minOrder = Math.max(parseInt(s.min_order, 10) || 0, hood ? hood.min_order : 0);
    if (subtotal < minOrder) throw new Error(`Pedido mínimo de R$ ${(minOrder / 100).toFixed(2).replace('.', ',')}${hood ? ' para ' + hood.name : ''}.`);
    const fee = hood ? hood.fee : 0;
    const total = subtotal + fee;
    const changeFor = method === 'dinheiro' ? Math.max(0, parseInt(input.change_for, 10) || 0) : 0;
    const now = Date.now();
    const r = db.prepare(`INSERT INTO orders (visitor_id,customer_name,customer_phone,fulfillment,store_id,store_name,neighborhood_id,neighborhood_name,address,
      delivery_fee,subtotal,total,payment_method,change_for,payment_status,status,notes,created,updated) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
      .run(visitor.id, visitor.name, visitor.phone, fulfillment, store ? store.id : null, store ? `${store.name} · ${store.address}` : null,
        hood ? hood.id : null, hood ? hood.name : null, address, fee, subtotal, total, method, changeFor, 'pendente',
        method === 'online' ? 'aguardando_pagamento' : 'novo', String(input.notes || '').slice(0, 300), now, now);
    const orderId = Number(r.lastInsertRowid);
    const code = 'EC' + String(orderId).padStart(5, '0');
    db.prepare('UPDATE orders SET code=? WHERE id=?').run(code, orderId);
    const insI = db.prepare('INSERT INTO order_items (order_id,product_id,sku,name,size,price,qty) VALUES (?,?,?,?,?,?,?)');
    const dec = db.prepare('UPDATE products SET stock=stock-? WHERE id=? AND track_stock=1');
    for (const { p, qty } of items) { insI.run(orderId, p.id, p.sku, p.name, p.size, p.price, qty); dec.run(qty, p.id); }
    if (hood || address) db.prepare('UPDATE visitors SET neighborhood_id=COALESCE(?,neighborhood_id), address=CASE WHEN ?<>\'\' THEN ? ELSE address END WHERE id=?').run(hood ? hood.id : null, address, address, visitor.id);
    addEvent(orderId, visitor.name, 'Pedido feito pelo site');
    return full(db.prepare('SELECT * FROM orders WHERE id=?').get(orderId));
  });
}

function restock(orderId) {
  const inc = db.prepare('UPDATE products SET stock=stock+? WHERE id=? AND track_stock=1');
  itemsOf(orderId).forEach((i) => i.product_id && inc.run(i.qty, i.product_id));
}

function setStatus(order, status, user, reason) {
  if (!STATUS[status]) throw new Error('Status inválido.');
  if (order.status === status) return full(order);
  if (order.status === 'cancelado') throw new Error('Pedido cancelado não pode ser reaberto.');
  return tx(() => {
    if (status === 'cancelado') restock(order.id);
    db.prepare('UPDATE orders SET status=?, cancel_reason=?, updated=? WHERE id=?').run(status, status === 'cancelado' ? String(reason || '').slice(0, 200) : order.cancel_reason, Date.now(), order.id);
    // pagamento na hora: ao concluir, marca como pago
    if (status === 'concluido' && order.payment_method !== 'online' && order.payment_status === 'pendente') db.prepare("UPDATE orders SET payment_status='pago' WHERE id=?").run(order.id);
    addEvent(order.id, user, `Status: ${STATUS[status]}${status === 'cancelado' && reason ? ' — ' + reason : ''}`);
    audit(user, 'pedido.status', `${order.code} → ${status}`);
    return full(db.prepare('SELECT * FROM orders WHERE id=?').get(order.id));
  });
}

// Atualiza a partir de um pagamento do Mercado Pago
function applyPayment(payment) {
  if (!payment || !payment.external_reference) return null;
  const o = byCode(payment.external_reference);
  if (!o) return null;
  const map = { approved: 'pago', rejected: 'recusado', cancelled: 'recusado', refunded: 'estornado', charged_back: 'estornado' };
  const ps = map[payment.status] || 'pendente';
  if (ps === o.payment_status && String(payment.id) === String(o.mp_payment_id)) return full(o);
  const paidOk = ps === 'pago' && Math.abs(Math.round(payment.transaction_amount * 100) - o.total) <= 1;
  tx(() => {
    db.prepare('UPDATE orders SET payment_status=?, mp_payment_id=?, updated=? WHERE id=?').run(ps === 'pago' && !paidOk ? 'pendente' : ps, String(payment.id), Date.now(), o.id);
    if (paidOk && o.status === 'aguardando_pagamento') db.prepare("UPDATE orders SET status='novo' WHERE id=?").run(o.id);
    addEvent(o.id, 'Mercado Pago', paidOk ? 'Pagamento aprovado' : ps === 'pago' ? 'Pagamento com valor divergente — conferir' : `Pagamento: ${PAY_STATUS[ps]}`);
  });
  return full(byCode(o.code));
}

module.exports = { STATUS, PAYMENT, PAY_STATUS, createOrder, setStatus, applyPayment, full, byCode, itemsOf, eventsOf, addEvent };
