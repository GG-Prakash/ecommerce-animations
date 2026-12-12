/*
 * Client-side mock of the Shopify AJAX Cart API for the static Ecommerse Animations (Horizon) clone.
 * - Intercepts fetch() calls to /cart/add, /cart/change, /cart/update, /cart/clear, /cart.js|json
 * - Keeps the cart in localStorage
 * - Re-renders the theme's own cart drawer / cart page sections from captured server markup
 * Requires window.__MOCK_CART__ (cart-data.js) to be loaded first.
 */
(function () {
  'use strict';
  const M = window.__MOCK_CART__;
  if (!M) return;
  const LS_KEY = 'ecommerse-animations-cart';
  const LATENCY = 180; // ms - keeps the theme's loading states / animations visible like the real store

  // ---------- money ----------
  const money = (c) => '$' + (c / 100).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const moneyC = (c) => money(c) + ' USD';
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const escRe = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  // ---------- state ----------
  const empty = () => ({ token: 'mock-' + Math.random().toString(36).slice(2), lines: [], note: '', attributes: {}, discountCodes: [] });
  function load() {
    try { return JSON.parse(localStorage.getItem(LS_KEY)) || empty(); } catch { return empty(); }
  }
  function save(s) { localStorage.setItem(LS_KEY, JSON.stringify(s)); }

  function hash(str) {
    let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
    for (let i = 0; i < str.length; i++) {
      const ch = str.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761); h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    const a = (h2 >>> 0).toString(16).padStart(8, '0') + (h1 >>> 0).toString(16).padStart(8, '0');
    return (a + a.split('').reverse().join('')).slice(0, 32);
  }
  const lineKey = (vid, props) => vid + ':' + hash(vid + JSON.stringify(props || {}));

  function lineItem(l) {
    const c = M.catalog[l.variant_id];
    const title = c.only_default ? c.product_title : c.product_title + ' - ' + c.variant_title;
    const img = c.image;
    return {
      id: Number(l.variant_id), properties: l.properties || {}, quantity: l.quantity, variant_id: Number(l.variant_id), key: l.key,
      title, price: c.price, original_price: c.price, presentment_price: c.price / 100, discounted_price: c.price,
      line_price: c.price * l.quantity, original_line_price: c.price * l.quantity, total_discount: 0, discounts: [],
      sku: c.sku, grams: c.grams, vendor: c.vendor, taxable: c.taxable, product_id: c.product_id,
      product_has_only_default_variant: c.only_default, gift_card: false, final_price: c.price, final_line_price: c.price * l.quantity,
      url: '/products/' + c.handle + '?variant=' + l.variant_id,
      featured_image: img ? { aspect_ratio: img.width / img.height, alt: img.alt || c.product_title, height: img.height, url: img.url, width: img.width } : null,
      image: img ? img.url : null, handle: c.handle, requires_shipping: c.requires_shipping, product_type: c.product_type,
      product_title: c.product_title, product_description: c.description, variant_title: c.only_default ? null : c.variant_title,
      variant_options: c.options.map((o) => o.value), options_with_values: c.options,
      line_level_discount_allocations: [], line_level_total_discount: 0,
      quantity_rule: { min: 1, max: null, increment: 1 }, has_components: false,
    };
  }

  function cartJson(s) {
    const items = s.lines.map(lineItem);
    const total = items.reduce((a, i) => a + i.final_line_price, 0);
    return {
      token: s.token, note: s.note, attributes: s.attributes, original_total_price: total, total_price: total, total_discount: 0,
      total_weight: items.reduce((a, i) => a + i.grams * i.quantity, 0), item_count: items.reduce((a, i) => a + i.quantity, 0),
      items, requires_shipping: items.some((i) => i.requires_shipping), currency: 'USD', items_subtotal_price: total,
      cart_level_discount_applications: [], discount_codes: s.discountCodes.map((code) => ({ code, applicable: false })),
    };
  }

  // ---------- section rendering ----------
  const ref = M.ref;
  const refImgName = (ref.image || '').split('/').pop().split('?')[0];

  function rowHtml(refRow, item, idx) {
    let r = refRow;
    r = r.split(ref.key).join(item.key);
    r = r.split(String(ref.variant_id)).join(String(item.variant_id));
    r = r.split('/products/' + ref.handle + '?').join('/products/' + item.handle + '?');
    r = r.split('/products/' + ref.handle + '"').join('/products/' + item.handle + '"');
    if (refImgName && item.image) {
      r = r.replace(new RegExp('[^"\\s,]*' + escRe(refImgName) + '[^"\\s,]*', 'g'), item.image);
      r = r.replace(/(<img[^>]*?\balt=")[^"]*(")/, '$1' + esc(item.featured_image.alt) + '$2');
    }
    r = r.split('Remove ' + ref.title).join('Remove ' + esc(item.title));
    r = r.split('>' + ref.product_title + '<').join('>' + esc(item.product_title) + '<');
    const dl = item.product_has_only_default_variant ? '' : item.options_with_values.map((o) =>
      '<div class="cart-items__variant">\n<dt class="visually-hidden">' + esc(o.name) + ':</dt>\n<dd>' + esc(o.value) + '</dd>\n</div>').join('');
    r = r.replace(/(<dl class="cart-items__variants">)[\s\S]*?(<\/dl>)/, '$1' + dl + '$2');
    r = r.split(money(ref.final_line_price)).join('\u0000LINE\u0000');
    r = r.split(money(ref.final_price)).join(money(item.final_price));
    r = r.split('\u0000LINE\u0000').join(money(item.final_line_price));
    r = r.replace(/(name="updates\[\]"\s+value=")\d+(")/, '$1' + item.quantity + '$2');
    r = r.replace(/data-cart-quantity="\d+"/g, 'data-cart-quantity="' + item.quantity + '"');
    r = r.replace(/data-cart-line="\d+"/g, 'data-cart-line="' + idx + '"');
    r = r.replace(/onLineItemRemove\/\d+"/g, 'onLineItemRemove/' + idx + '"');
    r = r.replace(/cartItemErrorContainer-\d+"/g, 'cartItemErrorContainer-' + idx + '"');
    r = r.replace(/cartItemError-\d+"/g, 'cartItemError-' + idx + '"');
    return r;
  }

  function renderSection(sid, cart) {
    const t = M.tpl[sid];
    if (!t) return null;
    if (!cart.item_count) return t.empty;
    const tpl = document.createElement('template');
    tpl.innerHTML = t.filled;
    const root = tpl.content;
    const refRowEl = root.querySelector('tr[data-key="' + CSS.escape(ref.key) + '"]');
    if (refRowEl) {
      const refRow = refRowEl.outerHTML;
      const tbody = refRowEl.parentNode;
      tbody.querySelectorAll('tr[data-key]').forEach((tr) => tr.remove());
      tbody.insertAdjacentHTML('beforeend', cart.items.map((it, i) => rowHtml(refRow, it, i + 1)).join(''));
    }
    root.querySelectorAll('[view-event-payload]').forEach((el) => el.setAttribute('view-event-payload', JSON.stringify({
      context: null, cart: { totalQuantity: cart.item_count, cost: { totalAmount: { amount: (cart.total_price / 100).toFixed(1), currencyCode: 'USD' } } },
    })));
    let html = tpl.innerHTML;
    html = html.split(moneyC(M.refTotal)).join(moneyC(cart.total_price));
    html = html.split(money(M.refTotal)).join(money(cart.total_price));
    html = html.replace(/(class="theme-drawer__badge"[^>]*>)\s*\d+\s*</g, '$1' + cart.item_count + '<');
    html = html.replace(/Total items in cart: \d+/g, 'Total items in cart: ' + cart.item_count);
    html = html.replace(/(ref="cartItemCount"[^>]*>)\s*\d+\s*</g, '$1' + cart.item_count + '<');
    return html;
  }

  async function sectionsFor(ids, cart, sectionsUrl) {
    if (!ids) return undefined;
    const list = (Array.isArray(ids) ? ids : String(ids).split(',')).map((s) => s.trim()).filter(Boolean);
    const out = {};
    for (const id of list) {
      const local = renderSection(id, cart);
      if (local != null) { out[id] = local; continue; }
      try {
        const u = new URL(sectionsUrl || location.pathname, location.origin);
        u.searchParams.set('section_id', id);
        const res = await realFetch(u.toString());
        out[id] = res.ok ? await res.text() : null;
      } catch { out[id] = null; }
    }
    return out;
  }

  // ---------- request parsing ----------
  async function readBody(init, req) {
    let body = init && init.body;
    if (body == null && req) { try { body = await req.clone().text(); } catch { body = null; } }
    if (body == null) return {};
    if (typeof FormData !== 'undefined' && body instanceof FormData) return formToObj(Array.from(body.entries()));
    if (body instanceof URLSearchParams) return formToObj(Array.from(body.entries()));
    if (typeof body === 'string') {
      try { return JSON.parse(body); } catch { return formToObj(Array.from(new URLSearchParams(body).entries())); }
    }
    return {};
  }
  function formToObj(entries) {
    const o = {};
    for (const [k, v] of entries) {
      let m;
      if ((m = k.match(/^items\[(\d+)\]\[(\w+)\]$/))) { o.items = o.items || []; (o.items[m[1]] = o.items[m[1]] || {})[m[2]] = v; }
      else if ((m = k.match(/^properties\[(.+)\]$/))) { (o.properties = o.properties || {})[m[1]] = v; }
      else if ((m = k.match(/^updates\[(.*)\]$/))) { o.updates = o.updates || (m[1] === '' ? [] : {}); Array.isArray(o.updates) ? o.updates.push(v) : (o.updates[m[1]] = v); }
      else if ((m = k.match(/^attributes\[(.+)\]$/))) { (o.attributes = o.attributes || {})[m[1]] = v; }
      else o[k] = v;
    }
    return o;
  }

  const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const cartError = (status, description) => json({ status, message: 'Cart Error', description }, status);

  function findLine(s, idOrKey, line) {
    if (line) return s.lines[Number(line) - 1];
    const id = String(idOrKey);
    return s.lines.find((l) => l.key === id) || s.lines.find((l) => String(l.variant_id) === id);
  }

  async function handle(path, url, method, body) {
    await sleep(LATENCY);
    const s = load();
    const sections = body.sections || url.searchParams.get('sections');
    const sectionsUrl = body.sections_url || url.searchParams.get('sections_url');

    if (path === '/cart/add') {
      const items = body.items ? body.items.filter(Boolean) : [{ id: body.id, quantity: body.quantity, properties: body.properties }];
      const added = [];
      for (const it of items) {
        const vid = String(it.id);
        const c = M.catalog[vid];
        if (!c) return cartError(404, 'Cannot find variant');
        if (c.available === false) return cartError(422, 'The product \'' + c.product_title + '\' is already sold out.');
        const qty = Math.max(1, parseInt(it.quantity || 1, 10));
        const props = it.properties || {};
        const key = lineKey(vid, props);
        let l = s.lines.find((x) => x.key === key);
        if (l) l.quantity += qty; else { l = { key, variant_id: vid, quantity: qty, properties: props }; s.lines.push(l); }
        added.push(l);
      }
      save(s);
      const cart = cartJson(s);
      const addedItems = added.map((l) => cart.items.find((i) => i.key === l.key));
      const secs = await sectionsFor(sections, cart, sectionsUrl);
      if (body.items) return json({ items: addedItems, ...(secs && { sections: secs }) });
      return json({ ...addedItems[0], ...(secs && { sections: secs }) });
    }

    if (path === '/cart/change') {
      const l = findLine(s, body.id, body.line);
      if (!l) return cartError(400, 'no valid id or line parameter');
      const q = parseInt(body.quantity, 10);
      if (!isNaN(q)) { if (q <= 0) s.lines.splice(s.lines.indexOf(l), 1); else l.quantity = q; }
      if (body.properties) l.properties = body.properties;
      save(s);
    } else if (path === '/cart/update') {
      if (body.updates) {
        if (Array.isArray(body.updates)) body.updates.forEach((q, i) => { if (s.lines[i]) s.lines[i].quantity = parseInt(q, 10); });
        else for (const [k, q] of Object.entries(body.updates)) {
          const l = findLine(s, k);
          if (l) l.quantity = parseInt(q, 10);
          else if (M.catalog[k] && parseInt(q, 10) > 0) s.lines.push({ key: lineKey(k, {}), variant_id: String(k), quantity: parseInt(q, 10), properties: {} });
        }
        s.lines = s.lines.filter((l) => l.quantity > 0);
      }
      if (typeof body.note === 'string') s.note = body.note;
      if (body.attributes) Object.assign(s.attributes, body.attributes);
      if (body.discount !== undefined) s.discountCodes = String(body.discount).split(',').map((x) => x.trim()).filter(Boolean);
      save(s);
    } else if (path === '/cart/clear') {
      s.lines = []; s.discountCodes = []; save(s);
    }
    const cart = cartJson(s);
    const secs = await sectionsFor(sections, cart, sectionsUrl);
    return json({ ...cart, ...(secs && { sections: secs }) });
  }

  // ---------- fetch interception ----------
  const realFetch = window.fetch.bind(window);
  window.__realFetch = realFetch;
  window.fetch = async function (input, init) {
    init = init || {};
    const req = typeof Request !== 'undefined' && input instanceof Request ? input : null;
    let url;
    try { url = new URL(req ? req.url : String(input), location.href); } catch { return realFetch(input, init); }
    if (url.origin === location.origin) {
      const p = url.pathname.replace(/\/$/, '');
      const base = p.replace(/\.(js|json)$/, '');
      const method = String(init.method || (req && req.method) || 'GET').toUpperCase();
      const isApi = ['/cart/add', '/cart/change', '/cart/update', '/cart/clear'].includes(base) || (base === '/cart' && /\.(js|json)$/.test(p));
      if (isApi && (method !== 'GET' || base === '/cart')) {
        return handle(base, url, method, method === 'GET' ? {} : await readBody(init, req));
      }
    }
    return realFetch(input, init);
  };

  // ---------- hydrate server-rendered (empty-cart) markup on page load ----------
  function hydrate() {
    const cart = cartJson(load());
    if (cart.item_count) {
      for (const sid of Object.keys(M.tpl)) {
        const el = document.getElementById('shopify-section-' + sid);
        if (el) el.outerHTML = renderSection(sid, cart);
      }
    }
    document.querySelectorAll('cart-icon').forEach((icon) => {
      const count = icon.querySelector('[ref="cartBubbleCount"]');
      const bubble = icon.querySelector('[ref="cartBubble"]');
      if (count) { count.textContent = cart.item_count < 100 ? String(cart.item_count) : ''; count.classList.toggle('hidden', !cart.item_count); }
      if (bubble) bubble.classList.toggle('visually-hidden', !cart.item_count);
      icon.classList.toggle('header-actions__cart-icon--has-cart', cart.item_count > 0);
    });
    sessionStorage.setItem('cart-count', JSON.stringify({ value: String(cart.item_count), timestamp: Date.now() }));
  }
  hydrate();

  // ---------- "Buy it now" (Shopify accelerated checkout web component) ----------
  if (!customElements.get('shopify-accelerated-checkout')) {
    const st = document.createElement('style');
    st.textContent = 'shopify-accelerated-checkout,shopify-buy-it-now-button{display:block;width:100%}' +
      'button.shopify-payment-button__button--unbranded{width:100%;min-height:52px;font-family:Helvetica,Arial,sans-serif;font-size:14px;' +
      'font-weight:400;line-height:19.6px;padding:16px 24px;border-radius:0;text-transform:none;letter-spacing:normal}';
    document.head.appendChild(st);
    customElements.define('shopify-accelerated-checkout', class extends HTMLElement {
      connectedCallback() {
        if (this.querySelector('button')) return;
        this.innerHTML = '<shopify-buy-it-now-button><button type="button" class="shopify-payment-button__button shopify-payment-button__button--unbranded">Buy it now</button></shopify-buy-it-now-button>';
        this.querySelector('button').addEventListener('click', async () => {
          const form = this.closest('form') || this.closest('product-form-component')?.querySelector('form') || document.querySelector('form[action*="/cart/add"]');
          const id = form?.querySelector('[name="id"]')?.value;
          const qty = document.querySelector('quantity-selector-component input, input[name="quantity"]')?.value || 1;
          if (id) await window.fetch('/cart/add.js', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ items: [{ id, quantity: qty }] }) });
          location.href = '/checkout';
        });
      }
    });
  }
  // ---------- header account button (Shopify <shopify-account> web component) ----------
  if (!customElements.get('shopify-account')) {
    customElements.define('shopify-account', class extends HTMLElement {
      connectedCallback() {
        if (this.shadowRoot) return;
        const root = this.attachShadow({ mode: 'open' });
        root.innerHTML = '<button type="button" aria-label="Account" style="all:unset;cursor:pointer;display:flex;align-items:center;gap:8px">' +
          '<slot name="signed-out-avatar"></slot></button>';
        root.querySelector('button').addEventListener('click', () => { location.href = '/account'; });
      }
    });
  }
  window.__mockCart = { load, save, cartJson, renderSection, clear: () => { save(empty()); hydrate(); } };
})();
