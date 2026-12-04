// Pagamento online via Mercado Pago (Checkout Pro: Pix, cartão e boleto)
// Ative criando a variável MP_ACCESS_TOKEN no Railway (Access Token de produção da sua conta Mercado Pago).
const API = 'https://api.mercadopago.com';

const enabled = () => !!process.env.MP_ACCESS_TOKEN;

async function call(method, path, body) {
  const r = await fetch(API + path, {
    method,
    headers: { Authorization: `Bearer ${process.env.MP_ACCESS_TOKEN}`, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`Mercado Pago ${r.status}: ${data.message || 'erro'}`);
  return data;
}

async function createPreference(order, items, baseUrl) {
  const mpItems = items.map((i) => ({ id: i.sku, title: i.name, quantity: i.qty, unit_price: i.price / 100, currency_id: 'BRL' }));
  if (order.delivery_fee > 0) mpItems.push({ id: 'entrega', title: 'Taxa de entrega', quantity: 1, unit_price: order.delivery_fee / 100, currency_id: 'BRL' });
  const back = `${baseUrl}/?pedido=${encodeURIComponent(order.code)}`;
  const pref = await call('POST', '/checkout/preferences', {
    items: mpItems,
    external_reference: order.code,
    payer: { name: order.customer_name },
    back_urls: { success: back, pending: back, failure: back },
    auto_return: 'approved',
    notification_url: `${baseUrl}/api/webhooks/mercadopago`,
    statement_descriptor: 'ECONOMIZE',
    expires: true,
    expiration_date_to: new Date(Date.now() + 2 * 86400000).toISOString(),
  });
  return { id: pref.id, url: pref.init_point };
}

const getPayment = (id) => call('GET', `/v1/payments/${encodeURIComponent(id)}`);
async function findPaymentByOrder(code) {
  const r = await call('GET', `/v1/payments/search?external_reference=${encodeURIComponent(code)}&sort=date_created&criteria=desc`);
  return (r.results || [])[0] || null;
}

module.exports = { enabled, createPreference, getPayment, findPaymentByOrder };
