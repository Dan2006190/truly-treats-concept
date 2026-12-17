import { cinematicHero } from './cinematic.js';
import { assortment, commercialStory, contactBlock, packingStory } from './public-editorial.js';
import { productById, products, sites } from './data.js';
import { canOrder, earliestDelivery, methodLabel, priceFor, quote, stock } from './domain.js';
import { badge, btn, demo, empty, heading, icon, label, link, money, number, quantityUnit, option, safe, searchField } from './ui.js';

export const categories = [...new Set(products.map(product => product.category))];
const categoryLink = name => 'catalog?category=' + encodeURIComponent(name);

function publicLogo() {
  return `<a class="brand" href="#/">
    <img src="./assets/mark-ochre.svg" alt="" width="38" height="38">
    <span>Truly Treats<small>WEST DIGITAL · Independent concept</small></span>
  </a>`;
}

export function publicShell(view, state, page) {
  const count = state.carts.commerce.length;
  const nav = [['catalog','Catalogue'], ['calculator','Pack planner'], ['delivery','Supply & delivery'], ['contacts','Contact']];
  const links = nav.map(([path, text]) => `<a href="#/${path}" ${page === path ? 'aria-current="page"' : ''}>${text}</a>`).join('');
  return `<div class="public-shell">
    <header class="site-nav"><div class="wide nav-inner">
      ${publicLogo()}
      <nav id="public-menu" class="site-links" aria-label="Main navigation">${links}<a class="mobile-cabinet" href="#/business">B2B portal</a></nav>
      <div class="nav-actions">
        <a class="cabinet" href="#/business">B2B portal</a>
        <a class="cart-button" href="#/cart" aria-label="Cart">${icon('cart', 20)}<span>${count}</span></a>
        <button class="public-burger" type="button" aria-label="Menu" aria-expanded="false" aria-controls="public-menu"><span aria-hidden="true"></span></button>
      </div>
    </div></header>
    <main id="content" tabindex="-1">${view}</main>
    ${footer()}
  </div>`;
}

function footer() {
  return `<footer class="footer"><div class="wide footer-inner"><div>${publicLogo()}<p>Handmade cakes & bakes · Devon, UK</p></div><div><a href="tel:+441803416160">01803 416160</a><a href="mailto:orders@trulytreats.com">orders@trulytreats.com</a><span>Units 1–3 Rocklands, Exeter Road, Kingsteignton, Devon, TQ12 3HX</span></div><div><a href="#/business">Wholesale portal</a><a href="#/control">Control</a><span>Independent commercial concept by WEST DIGITAL.<br>Unaffiliated with Truly Treats. Pack formats are drawn from published product specifications. Pricing, inventory and internal workflows are illustrative. Product imagery is from the public bakery catalogue.</span><a href="https://www.trulytreats.com/" rel="noopener">Official Truly Treats website ↗</a></div></div></footer>`;
}

export function home() {
  return `${cinematicHero()}
    <section class="facts bakery-facts" aria-label="Published supply information"><div class="wide facts-inner">
      <div><strong>Handmade</strong><span>Small-batch Devon bakery</span></div>
      <div><strong>Frozen from fresh</strong><span>Foodservice flexibility</span></div>
      <div><strong>UK-wide</strong><span>Network of wholesalers</span></div>
      <div><strong>10 days</strong><span>Standard direct lead time</span></div>
    </div></section>
    <div class="cinematic-bridge">${assortment()}</div>
    ${packingStory()}
    ${commercialStory()}
    ${contactBlock()}`;
}

export function catalog(state, filters) {
  return `<section class="wide section catalog-page">
    ${heading('Wholesale bakery selection', 'Bakery catalogue', 'Explore selected published products, case formats and illustrative trade prices.', link('business/catalog','Start trade order','primary','arrow'))}
    <div class="category-strip">${['', ...categories].map(name => `<a class="${name === filters.category ? 'selected' : ''}" href="#/${name ? categoryLink(name) : 'catalog'}">${name || 'All'}</a>`).join('')}</div>
    <form class="filters" data-form="catalog">${searchField('query', filters.query, 'Product name or SKU')}
      ${label('Availability', `<select name="available">${option('', 'All', filters.available)}${option('yes', 'In stock', filters.available)}${option('low', 'Low demo stock', filters.available)}</select>`)}
      ${label('Sort', `<select name="sort">${option('name','By name',filters.sort)}${option('cheap','Price: low to high',filters.sort)}${option('expensive','Price: high to low',filters.sort)}${option('stock','By stock',filters.sort)}</select>`)}
    </form>
    <p class="muted">Selected catalogue. See each product’s published specifications for nutritional and allergen information: <a class="inline-link" href="https://www.trulytreats.com/category/wholesale-cakes-and-bakes">official product pages</a>.</p><div class="catalog-result-bar"><span class="demo"><i></i> Illustrative prices & inventory · published pack formats</span>${btn('Clear filters','clear-catalog','','subtle')}</div>
    <div id="catalog-results">${catalogResults(state, filters)}</div>
  </section>`;
}
export function catalogResults(state, filters) {
  const query = filters.query.trim().toLowerCase();
  const items = products.filter(product => {
    const { available } = stock(state, product.id);
    return (!filters.category || product.category === filters.category) &&
      (!query || `${product.name} ${product.id} ${product.detail}`.toLowerCase().includes(query)) &&
      (!filters.available || (filters.available === 'yes' ? available > 0 : available < product.min));
  });
  const sorters = {
    name: (a, b) => a.name.localeCompare(b.name, 'en'),
    cheap: (a, b) => a.price - b.price, expensive: (a, b) => b.price - a.price,
    stock: (a, b) => stock(state, b.id).available - stock(state, a.id).available
  };
  items.sort(sorters[filters.sort] ?? sorters.name);
  return `<p class="muted result-count">Products found: ${items.length}</p>${items.length ? `<div class="products">${items.map(product => {
    const photo = product.image;
    const available = stock(state, product.id).available;
    const cartQty = state.carts.commerce.find(item => item.id === product.id)?.qty ?? 0;
    return `<article class="product">
      <div class="product-media">${photo ? `<img loading="lazy" src="./assets/categories/${photo}.webp" alt="${safe(product.name)}">` : icon('layers', 46)}</div>
      <div class="product-body"><span class="product-reference">${product.id} / ${product.category}</span><h2>${product.name}</h2><p>${product.detail}</p><small class="muted">${number(product.kg,2)} kg per case · ${product.packSize} · ${product.perLayer} cases/layer</small><a class="inline-link" href="${safe(product.source)}">Product specification ↗</a>
      ${badge(available ? 'Demo stock ' + quantityUnit(available,product.unit) : 'Out of demo stock', available ? 'good' : 'warn')}
      <div class="price"><strong>${money(product.price)}</strong><span> / ${product.unit}</span></div>
      <form class="product-add" data-form="add" data-id="${product.id}"><input type="number" min="1" max="${Math.max(1, available - cartQty)}" value="1" aria-label="Quantity: ${product.name}" ${available <= cartQty ? 'disabled' : ''}><button class="btn primary" ${available <= cartQty ? 'disabled' : ''}>${icon('cart', 17)}Add to cart</button></form>
      ${cartQty ? `<a class="inline-link" href="#/cart">In cart ${quantityUnit(cartQty,product.unit)}</a>` : ''}
      </div></article>`;
  }).join('')}</div>` : empty('No matching bakery products.')}`;
}

function calcField(name, title, unit, value, step, min = step, max = '') {
  return `<label class="field calc-field"><span>${title}</span>
    <span class="qty-box"><input name="${name}" type="number" inputmode="decimal" step="${step}" min="${min}" ${max ? `max="${max}"` : ''} value="${safe(value)}" aria-label="${title}, ${unit}" required><span aria-hidden="true">${unit}</span></span>
  </label>`;
}

export function calculator(calc, result, error = '') {
  return `<div class="calculator-surface"><section class="wide section calculator-page">
    ${heading('Catering planning','Pack planner','Estimate servings and the number of whole order units needed for an event.',demo)}
    <div class="calc-workspace"><form class="calc-form" data-form="calc">
      <div class="calc-step"><fieldset><legend class="step-title"><span aria-hidden="true">01</span> Bakery product</legend>
        <label class="field"><span>Bakery product</span><select name="id" aria-label="Bakery product" required>
          ${products.map(product => option(product.id, product.name + ' · ' + product.servings + ' servings / ' + product.unit, calc.id)).join('')}
        </select></label>
      </fieldset></div>
      <div class="calc-step"><fieldset><legend class="step-title"><span aria-hidden="true">02</span> Guests & portions</legend>
        <div class="calc-fields">
          ${calcField('guests','Number of guests','guests',calc.guests,'1',1,100000)}
          ${calcField('portions','Servings per guest','servings',calc.portions,'.5','.5',20)}
        </div>
      </fieldset></div>
      <div class="calc-step"><fieldset><legend class="step-title"><span aria-hidden="true">03</span> Extra servings</legend>
        <div class="qty-row"><input type="range" min="0" max="50" step=".1" value="${safe(calc.margin)}" aria-label="Extra servings, percent" aria-describedby="reserve-hint" data-margin-range>
          ${calcField('margin','Allowance','%',calc.margin,'.1',0,50)}</div>
        <p class="calc-hint" id="reserve-hint">Use the slider or enter an allowance from 0 to 50%.</p>
      </fieldset></div>
      <button class="btn secondary">${icon('calc',18)}Calculate</button>
    </form><aside class="calc-result" tabindex="-1" aria-label="Estimate results"><div class="calc-result-body">${calculatorResult(calc.id,result,error)}</div>
    <p class="public-sr-only" role="status" data-calc-status></p></aside></div>
  </section></div>`;
}
export function calculatorResult(id, result, error = '') {
  const product = productById(id);
  return `<p class="eyebrow">Event estimate</p>
    ${error ? `<p class="calc-error">${safe(error)}</p>` : result ? `
      <h2><span class="calc-value" data-metric="quantity">${number(result.qty,0)}</span> <span class="calc-unit">${product.unit}${result.qty === 1 ? '' : product.unit === 'box' ? 'es' : 's'}</span></h2>
      <p class="calc-material">${product.name}</p>
      <dl class="facts-list"><div><dt>Required servings with allowance</dt><dd>${number(result.required,0)}</dd></div>
      <div><dt>Servings supplied</dt><dd>${number(result.servings,0)}</dd></div>
      <div><dt>Individual baked items</dt><dd>${number(result.pieces,0)}</dd></div></dl>
      <div class="calc-cost"><span>Illustrative trade subtotal</span><strong class="calc-value" data-metric="cost">${money(result.cost)}</strong></div>
      <p class="calc-note">Order quantities are rounded up to the published case formats. Direct pallet orders must also meet the full-layer and half-pallet guidance.</p>
      ${btn('Add estimate to trade order','calc-add','','primary')}` : `<p class="calc-error">Check guest count and serving quantities.</p>`}`;
}

export function scheduleMessage(date, method) {
  if (!date) return 'Choose a requested date.';
  if (!canOrder(date, method)) return method === 'direct'
    ? 'Choose a later date: the standard direct lead time is 10 days from PO receipt.'
    : 'Choose a valid requested date from today.';
  return method === 'direct'
    ? 'Standard 10-day lead time from PO receipt. Requested date is subject to confirmation.'
    : method === 'collection' ? 'Collection is subject to confirmed stock and an agreed time.'
    : 'Your wholesaler confirms availability, lead time, minimum and delivery date.';
}

export function cart(state, channel, form, business = false) {
  const lines = state.carts[channel];
  const rates = quote(lines, channel);
  return `<section class="${business ? '' : 'wide section'}">${heading(business ? 'Wholesale order desk' : 'Checkout', business ? 'New order' : 'Cart & delivery', 'Review cases, trade account and your chosen supply route.', demo)}
    ${lines.length ? `<div class="split cart-grid"><div class="panel cart-panel">
      <div class="panel-title"><h2>Order items</h2>${link(business ? 'business/catalog' : 'catalog','Browse products','secondary')}</div>
      ${lines.map(line => {
        const product = productById(line.id);
        const available = stock(state, line.id).available;
        return `<div class="cart-row"><div><b>${product.name}</b><span class="muted">${product.id} · ${money(priceFor(line.id, channel))} / ${product.unit} · ${product.servings} portions/case · ${product.perLayer} cases/layer · demo stock ${available}</span></div>
          <form data-form="qty" data-id="${line.id}"><input type="number" value="${line.qty}" min="1" max="${available}" aria-label="Quantity ${product.name}" required><button class="btn secondary">Save</button></form>
          <div class="cart-line-end"><strong>${money(priceFor(line.id, channel) * line.qty)}</strong>${btn(icon('close',17), 'remove', `data-id="${product.id}" aria-label="Remove ${product.name}"`, 'icon-btn')}</div></div>`;
      }).join('')}
    </div><form class="panel form-panel" data-form="checkout"><h2>Trade account & supply</h2>
      ${label('Supply channel',`<select name="method" required>${['distributor','direct','collection'].map(method=>option(method,methodLabel(method),form.method)).join('')}</select>`)}
      <p class="muted" id="supply-guidance">${supplyGuidance(form.method)}</p>
      ${label('Account reference',`<input name="account" value="${safe(form.account)}" minlength="3" maxlength="40" required>`)}
      ${label('Contact name',`<input name="contactName" value="${safe(form.contactName)}" minlength="2" maxlength="80" required>`)}
      ${label('Phone',`<input type="tel" name="phone" value="${safe(form.phone)}" required>`)}
      ${label('Email',`<input type="email" name="email" value="${safe(form.email)}" required>`)}
      ${label('Purchase order reference',`<input name="reference" value="${safe(form.reference)}" maxlength="80" ${form.method === 'direct' ? 'required' : ''}>`)}
      <div id="supplier-field" ${form.method === 'distributor' ? '' : 'hidden'}>${label('Preferred wholesaler',`<input name="supplier" value="${safe(form.supplier)}" maxlength="100" ${form.method === 'distributor' ? 'required' : ''}>`)}
        <a class="inline-link" href="https://www.trulytreats.com/cake-wholesalers">Find a real stockist ↗</a></div>
      ${business ? label('Customer location',`<select name="site" required>${option('', 'Select location',form.site)}${sites.map(site=>option(site.id,site.name,form.site)).join('')}</select>`) : ''}
      <div id="delivery-fields" ${form.method === 'collection' ? 'hidden' : ''}>
        ${label('Delivery address',`<input name="address" placeholder="Street, town, county" value="${safe(form.address)}" minlength="5" maxlength="160" ${form.method !== 'collection' ? 'required' : ''}>`)}
        ${label('UK postcode',`<input name="postcode" value="${safe(form.postcode)}" maxlength="10" ${form.method !== 'collection' ? 'required' : ''}>`)}
      </div>
      <p id="collection-address" class="cutoff-status" ${form.method !== 'collection' ? 'hidden' : ''}>Collect from Units 1–3 Rocklands, Exeter Road, Kingsteignton, Devon, TQ12 3HX.</p>
      ${label('Requested date',`<input type="date" name="date" min="${earliestDelivery(form.method)}" value="${safe(form.date)}" required>`)}
      <p id="order-cutoff" class="cutoff-status" role="status">${scheduleMessage(form.date, form.method)}</p>
      ${label('Order notes',`<textarea name="notes" maxlength="400" rows="2" placeholder="Receiving instructions or product queries">${safe(form.notes)}</textarea>`)}
      <div id="cart-quote">${cartQuote(rates,form.method)}</div>
      <button class="btn primary">Save demo request</button><small class="muted">Local demonstration · no real order or email will be sent. Trade prices, stock, charges and requested delivery dates are subject to supplier confirmation.</small>
    </form></div>` : `<div class="panel">${empty('Your cart is empty.')}${link(business ? 'business/catalog' : 'catalog', 'Choose baked goods')}</div>`}
  </section>`;
}
export function supplyGuidance(method) {
  return method === 'direct' ? 'For direct delivery, the published terms require full product layers, at least half a mixed pallet, standard 10-day lead time and an approved trade account. Full pallet delivery is included; half pallet contribution is to be confirmed.'
    : method === 'collection' ? 'Published collection option has no minimum. Confirm stock and time with the bakery before travelling.'
    : 'Recommended for smaller or frequent orders. Your chosen wholesaler confirms its own pricing, minimums, availability and delivery.';
}
export const cartQuote = (rates,method) => `<dl class="facts-list">
    <div><dt>Cases</dt><dd>${number(rates.cases,0)}</dd></div>
    <div><dt>Published gross case weight</dt><dd>${number(rates.kg,2)} kg</dd></div>
    <div><dt>Indicative mixed pallet fill</dt><dd>${number(rates.pallets,2)} pallets</dd></div>
    ${method === 'direct' ? `<div><dt>Layer check</dt><dd>${rates.fullLayers ? 'Full layers' : 'Adjust case quantities'}</dd></div>
    <div><dt>Direct delivery terms</dt><dd>${!rates.fullLayers || rates.pallets < 0.5 - 1e-9 ? 'Half pallet / full layers required' : rates.pallets < 1 - 1e-9 ? 'Half pallet · contribution to confirm' : 'Full pallet · confirm loading'}</dd></div>` : `<div><dt>Supply terms</dt><dd>${method === 'collection' ? 'No collection minimum' : 'Wholesaler to confirm'}</dd></div>`}
    <div class="total"><dt>Illustrative trade subtotal</dt><dd>${money(rates.cost)}</dd></div></dl>`;

export function information(page) {
  if (page === 'contacts') return `<div class="contact-page"><div class="wide section">
    ${heading('Truly Treats · Devon','Contact the bakery','Handmade wholesale cakes and bakes for foodservice throughout the UK.')}
  </div>${contactBlock()}<div class="wide estimate-invite"><div><h2>Trade accounts</h2></div>
    <div><p>Open a trade account through the real bakery’s credit application process. Independent cafés can also source products through a wholesaler.</p>${link('business','Trade portal','secondary','arrow')}</div></div></div>`;
  return `<div class="delivery-page"><div class="wide section">${heading('Frozen foodservice supply','Supply & delivery rules','Published ordering and distribution information from Truly Treats.',demo)}</div>
    <section class="wide delivery-details">
      <article><h2>Direct pallet delivery</h2><p>Standard lead time is 10 days after receipt of a purchase order. Published free delivery minimum is a mixed pallet; half a pallet is available with a contribution to delivery. Full layers of each product are used. In this concept, pallet fill is indicative, and actual loading, fees and dates need confirmation.</p>${link('business/catalog','Build a trade request','primary','arrow')}</article>
      <article><h2>Wholesale partners</h2><p>Smaller, regular orders can be sourced through UK foodservice wholesalers. Their own availability, lead times, minimums and prices apply.</p><a class="inline-link" href="https://www.trulytreats.com/cake-wholesalers">Find a stockist ↗</a></article>
      <article><h2>Frozen from fresh</h2><p>Products are supplied frozen through the distribution network. Published product storage instructions specify −18°C; always refer to the exact product specification and packaging for storage and preparation. This demo does not record actual temperatures.</p><a class="inline-link" href="https://www.trulytreats.com/useful-info/how-to-store-and-display-cakes">Official storage guidance ↗</a></article>
      <article><h2>Trade accounts & collection</h2><p>Direct trade accounts require a credit application and approval. The public order form is returned by email to the bakery. Collection has no published minimum and is subject to availability. Actual customer terms apply.</p><a class="inline-link" href="https://www.trulytreats.com/useful-info/order-form">Official order form ↗</a></article>
      <article><h2>Products & specifications</h2><p>Check the official product specification for ingredients, allergens, frozen and defrosted shelf life. This demonstration supplies no invented allergen or expiry information.</p><a class="inline-link" href="https://www.trulytreats.com/useful-info/cake-allergens-nutritional-information">Official product information ↗</a></article>
      <article><h2>National distribution</h2><p>Truly Treats supplies via cold-chain distribution partners across the UK, serving cafés, caterers and wholesale depots.</p><a class="inline-link" href="https://www.trulytreats.com/cake-suppliers-find-out-more/faq-s">Official FAQs ↗</a></article>
    </section></div>`;
}
