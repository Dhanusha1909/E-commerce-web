const $ = (s) => document.querySelector(s);
const esc = (v) => String(v).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const load = (k, d) => JSON.parse(localStorage.getItem(k)) ?? d;
const save = (k, v) => localStorage.setItem(k, JSON.stringify(v));
let auth = load('auth', null), cart = load('cart', []), products = [], editing = null;

async function api(path, method = 'GET', body) {
  const res = await fetch('/api' + path, {
    method, body: body && JSON.stringify(body),
    headers: { 'Content-Type': 'application/json', ...(auth && { Authorization: 'Bearer ' + auth.token }) }
  });
  const data = res.status === 204 ? null : await res.json();
  if (res.status === 401 && auth) { auth = null; save('auth', null); nav(); }
  if (!res.ok) throw new Error(data.error);
  return data;
}
const say = (t) => $('#msg').textContent = t;
const btn = (label, action, id = '', off = false) =>
  `<button type="button" data-a="${action}" data-id="${id}" ${off ? 'disabled' : ''}>${label}</button>`;
const field = (name, label, type = 'text', value = '') =>
  `<input name="${name}" type="${type}" placeholder="${label}" aria-label="${label}" value="${esc(value)}" ${type === 'number' ? 'min="0" step="any"' : ''} ${name === 'description' ? '' : 'required'}>`;
function nav() {
  $('#nav').innerHTML = btn('Shop', 'shop') + btn(`Cart (${cart.reduce((n, i) => n + i.quantity, 0)})`, 'cart') +
    (auth ? btn('Orders', 'orders') + (auth.user.role === 'admin' ? btn('Manage products', 'admin') : '') +
      btn('Log out', 'logout') : btn('Log in', 'login'));
}

const views = {
  async shop() {
    products = await api('/products');
    return `<div class="grid">${products.map(p => `<article class="card"><h2>${esc(p.name)}</h2>
      <p>${esc(p.description)}</p><p><span class="price">₹${p.price}</span> ${p.stock} in stock</p>
      ${btn('Add to cart', 'add', p.id, !p.stock)}</article>`).join('') || 'No products yet.'}</div>`;
  },
  cart() {
    if (!cart.length) return 'Your cart is empty. Add something from the shop.';
    return cart.map(i => `<div class="card row">${esc(i.name)} × ${i.quantity} = ₹${(i.price * i.quantity).toFixed(2)}
      ${btn('−', 'less', i.productId)}${btn('+', 'add', i.productId)}${btn('Remove', 'remove', i.productId)}</div>`).join('') +
      `<h2>Total ₹${cart.reduce((n, i) => n + i.price * i.quantity, 0).toFixed(2)}</h2>
      <form data-f="checkout">${field('address', 'Delivery address')}<button>Place order (cash on delivery)</button></form>`;
  },
  login() {
    return `<h2>Log in</h2><form data-f="login">${field('email', 'Email', 'email')}${field('password', 'Password', 'password')}<button>Log in</button></form>
      <h2>Create account</h2><form data-f="register">${field('name', 'Name')}${field('email', 'Email', 'email')}${field('password', 'Password (8+ characters)', 'password')}<button>Create account</button></form>`;
  },
  async orders() {
    const list = await api('/orders'), admin = auth.user.role === 'admin';
    return list.map(o => `<div class="card"><b>Order #${o.id}</b> ₹${o.total}, ${o.status}
      <div>${esc(o.items)}</div><div>${esc(o.address)} ${admin ? esc(o.email) : ''}</div>
      ${admin && o.status !== 'cancelled' ? `<select data-id="${o.id}" aria-label="Status">${['placed', 'shipped', 'delivered', 'cancelled']
        .map(s => `<option ${s === o.status ? 'selected' : ''}>${s}</option>`).join('')}</select>` : ''}</div>`).join('') || 'No orders yet.';
  },
  async admin() {
    products = await api('/products');
    const p = products.find(x => x.id === editing) || {};
    return `<form data-f="product">${field('name', 'Name', 'text', p.name ?? '')}${field('description', 'Description', 'text', p.description ?? '')}
      ${field('price', 'Price', 'number', p.price ?? '')}${field('stock', 'Stock', 'number', p.stock ?? '')}
      <button>${editing ? 'Save changes' : 'Add product'}</button></form>` +
      products.map(x => `<div class="card row">${esc(x.name)}, ₹${x.price}, stock ${x.stock}
        ${btn('Edit', 'edit', x.id)}${btn('Delete', 'delete', x.id)}</div>`).join('');
  }
};
let current = 'shop';
async function show(name = current) {
  current = name;
  nav();
  try { $('#view').innerHTML = await views[name](); } catch (e) { say(e.message); }
}

document.addEventListener('click', async (e) => {
  const el = e.target.closest('[data-a]');
  if (!el) return;
  const { a } = el.dataset, id = Number(el.dataset.id);
  say('');
  try {
    if (a === 'add') {
      const item = cart.find(i => i.productId === id), p = products.find(x => x.id === id);
      if (item) item.quantity++;
      else cart.push({ productId: id, name: p.name, price: Number(p.price), quantity: 1 });
      say('Added to cart');
    }
    if (a === 'less') cart.find(i => i.productId === id).quantity--;
    if (a === 'remove') cart = cart.filter(i => i.productId !== id);
    cart = cart.filter(i => i.quantity > 0);
    save('cart', cart);
    if (a === 'logout') { auth = null; save('auth', null); return show('shop'); }
    if (a === 'edit') editing = id;
    if (a === 'delete') { await api('/products/' + id, 'DELETE'); editing = null; }
    await show(views[a] ? a : current);
  } catch (err) { say(err.message); }
});

document.addEventListener('submit', async (e) => {
  e.preventDefault();
  const type = e.target.dataset.f, data = Object.fromEntries(new FormData(e.target));
  say('');
  try {
    if (type === 'login' || type === 'register') {
      auth = await api('/auth/' + type, 'POST', data);
      save('auth', auth);
      return show('shop');
    }
    if (type === 'checkout') {
      if (!auth) { say('Log in to place your order'); return show('login'); }
      await api('/orders', 'POST', { ...data, items: cart });
      cart = []; save('cart', cart); say('Order placed');
      return show('orders');
    }
    await api('/products' + (editing ? '/' + editing : ''), editing ? 'PUT' : 'POST', data);
    editing = null; say('Product saved');
    show('admin');
  } catch (err) { say(err.message); }
});

document.addEventListener('change', async (e) => {
  if (!e.target.matches('select')) return;
  try { await api('/orders/' + e.target.dataset.id, 'PATCH', { status: e.target.value }); await show(); }
  catch (err) { say(err.message); }
});
show();
