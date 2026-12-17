import { productById, products, sites } from './data.js';
import { earliestDelivery, methodLabel, priceFor, states, stock } from './domain.js';
import { orderBadge } from './control.js';
import { deliveryDate, orderProgress, scheduledDeliveries, workspace } from './workspace.js';
import { btn, date, empty, heading, icon, label, link, money, number, quantityUnit, option, row, safe, searchField, table } from './ui.js';

const ordersPath = 'business/orders';
const detailPath = order => ordersPath + '?id=' + encodeURIComponent(order.id);
const organizationOrders = state => state.orders.filter(order => order.channel === 'business');
const inProgress = order => !['cancelled','complete'].includes(order.status);
const objectFor = order => sites.find(site => site.id === order.site);
const orderPlace = order => objectFor(order)?.name ?? order.address;
const orderChannel = order => order.channel === 'business' ? 'B2B order' : 'Storefront';
const links = [
  ['','Overview','layout'], ['orders','Orders','list'], ['objects','Locations','pin'],
  ['calendar','Deliveries','truck'], ['catalog','Products & prices','layers'], ['cart','Order draft','cart']
];

export function businessShell(view, page, state) {
  return workspace(view, {
    mode: 'business', title: 'B2B portal', page,
    links: links.map(([slug, ...rest]) => [slug, ...rest, slug === 'cart' ? state.carts.business.length : 0]),
    primary: link('business/catalog', 'New order', 'primary', 'plus'),
    secondary: '<a href="#/">Storefront</a><a href="#/control">Control</a>'
  });
}

function businessList(orders, message = 'No matching orders.') {
  if (!orders.length) return empty(message);
  return `<ul class="order-register">${orders.map(order => `
    <li><a class="order-record" href="#/${detailPath(order)}">
      <span class="record-key"><strong class="mono">${safe(order.id)}</strong><small>${orderChannel(order)}</small></span>
      <span class="record-object"><strong>${safe(orderPlace(order))}</strong><small>${deliveryDate(order)} · ${methodLabel(order.method)}</small></span>
      ${orderBadge(order)}
      <b class="record-total">${money(order.cost + order.freight)}</b>
      ${icon('arrow', 17)}
    </a></li>`).join('')}</ul>`;
}

function schedule(orders, limit = Infinity) {
  const planned = scheduledDeliveries(orders).slice(0, limit);
  return planned.length ? businessList(planned) : empty('No upcoming deliveries.');
}

function objectList(state) {
  const active = organizationOrders(state).filter(inProgress);
  return `<div class="work-object-grid">${sites.map(site => {
    const matches = active.filter(order => order.site === site.id);
    const next = scheduledDeliveries(matches)[0];
    return `<a class="panel work-object" href="#/business/objects?id=${encodeURIComponent(site.id)}">
      <span class="work-object-icon">${icon('pin', 19)}</span>
      <span><strong>${safe(site.name)}</strong><small>${safe(site.stage)}</small></span>
      <span class="work-object-meta">${matches.length} active${next ? ' · ' + date(next.date) : ''}</span>${icon('arrow', 17)}
    </a>`;
  }).join('')}</div>`;
}

export function businessOverview(state) {
  const orders = organizationOrders(state);
  const active = orders.filter(inProgress);
  const next = scheduledDeliveries(active);
  const draft = state.carts.business;
  const draftTotal = draft.reduce((sum,line) => sum + line.qty * priceFor(line.id,'business'),0);
  return `${heading('Trade account · TT-DEMO-001','Trade overview','Manage orders for your locations. Sample account and commercial data.')}<div class="panel work-draft cutoff-banner"><div><h2>Direct supply lead time</h2><p>${date(earliestDelivery('direct'))} · Standard 10 days from PO. Distributor dates are agreed with your wholesaler.</p></div>${link('business/catalog','Start an order','primary','arrow')}</div>
    <div class="business-summary">
      <a href="#/business/orders"><span>Active orders</span><strong>${active.length}</strong>${icon('list', 20)}</a>
      <a href="#/business/objects"><span>Locations</span><strong>${sites.length}</strong>${icon('pin', 20)}</a>
      <a href="#/business/calendar"><span>Next requested supply</span><strong>${next.length ? date(next[0].date) : 'Unscheduled'}</strong>${icon('truck', 20)}</a>
    </div>
    ${draft.length ? `<div class="panel work-draft"><div><h2>Order draft</h2><p>${draft.length} items · ${money(draftTotal)}</p></div>${link('business/cart','Continue checkout','primary','arrow')}</div>` : ''}
    <div class="business-overview-grid">
      <section class="panel"><div class="panel-title"><h2>In progress</h2><a class="table-link" href="#/business/orders">All orders</a></div>
        ${businessList(active.slice(0,4),'No active orders. Browse bakery products to build a new order.')}</section>
      <section class="panel"><div class="panel-title"><h2>Upcoming deliveries</h2><a class="table-link" href="#/business/calendar">Schedule</a></div>${schedule(orders, 3)}</section>
    </div>
    <section class="work-section"><h2>Customer locations</h2>${objectList(state)}</section>`;
}

export function businessOrderResults(state, filters) {
  const query = filters.query.trim().toLowerCase();
  return businessList(state.orders.filter(order =>
    (!filters.channel || order.channel === filters.channel) && (!filters.status || order.status === filters.status) &&
    (!filters.site || order.site === filters.site) &&
    (!query || [order.id, orderPlace(order), order.address, ...order.lines.map(line => productById(line.id).name)]
      .join(' ').toLowerCase().includes(query))
  ));
}

export function businessOrders(state, order, filters, justCreated) {
  if (order) return businessOrderDetail(order, justCreated);
  return `${heading('Trade ordering','Orders','')}
    <form class="filters work-filters" data-form="business-orders">
      ${searchField('query',filters.query,'Order, location or product')}
      ${label('Status', `<select name="status" aria-label="Status">${option('','All statuses',filters.status)}${Object.entries(states).map(([key,name]) => option(key,name,filters.status)).join('')}</select>`)}
      ${label('Location', `<select name="site" aria-label="Location">${option('','All locations',filters.site)}${sites.map(site => option(site.id,site.name,filters.site)).join('')}</select>`)}
      ${label('Channel', `<select name="channel" aria-label="Channel">${option('','All channels',filters.channel)}${option('business','B2B portal',filters.channel)}${option('commerce','Storefront',filters.channel)}</select>`)}
    </form>
    <section class="panel" id="business-order-results" aria-live="polite">${businessOrderResults(state,filters)}</section>`;
}

function businessOrderDetail(order, justCreated) {
  return `<div class="work-back"><a href="#/business/orders">← Back to orders</a></div>
    ${heading(orderChannel(order), justCreated && order.status === 'new' ? `Order ${safe(order.id)} saved` : `Order ${safe(order.id)}`, safe(orderPlace(order)))}
    <section class="panel detail order-state-panel"><div class="panel-title"><h2>Order status</h2>${orderBadge(order)}</div>
      ${orderProgress(order)}
      ${order.status === 'cancelled' ? '<p class="muted">Order cancelled.</p>' : ''}</section>
    <div class="business-order-grid">
      <section class="panel"><div class="panel-title"><h2>Specification</h2>${btn(icon('export',17)+' Export CSV','csv-order',`data-id="${safe(order.id)}"`)}</div>
        ${table(['Product','Quantity','Price','Amount'], order.lines.map(line => {
          const product = productById(line.id);
          return row([safe(product.name),quantityUnit(line.qty,product.unit) + ' · ' + number(line.qty * product.kg,2) + ' kg',money(line.price),money(line.price * line.qty)]);
        }), 'Order specification')}
        <div class="order-document-total"><span>Demo product subtotal · delivery terms pending</span><strong>${money(order.cost + order.freight)}</strong></div>
      </section>
      <aside class="panel detail"><div class="panel-title"><h2>Fulfilment</h2></div>
        <dl class="facts-list"><div><dt>Supply channel</dt><dd>${methodLabel(order.method)}</dd></div>
        <div><dt>Date</dt><dd>${deliveryDate(order)}</dd></div><div><dt>Gross case weight</dt><dd>${number(order.kg,2)} kg</dd></div><div><dt>Indicative pallet fill</dt><dd>${number(order.pallets,2)}</dd></div><div><dt>PO reference</dt><dd>${safe(order.reference||"—")}</dd></div></dl>
        <p class="order-address">${safe(order.address)}, ${safe(order.postcode)}</p>${order.supplier ? `<p class="muted">Preferred wholesaler: ${safe(order.supplier)}</p>` : ""}<dl class="facts-list"><div><dt>Account</dt><dd>${safe(order.account)}</dd></div><div><dt>Contact</dt><dd>${safe(order.contactName)}</dd></div><div><dt>Phone</dt><dd>${safe(order.phone)}</dd></div><div><dt>Email</dt><dd>${safe(order.email)}</dd></div></dl>${order.notes ? `<p class="muted">Notes: ${safe(order.notes)}</p>` : ""}
        <h3>Status history</h3><ol class="history">${[...order.history].reverse().map(event => `<li>${safe(event.label)}<small>${date(event.at)} · ${new Date(event.at).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit',timeZone:'Europe/London'})}</small></li>`).join('')}</ol>
        <div class="actions">${btn('Repeat order','repeat',`data-id="${safe(order.id)}"`,inProgress(order) ? 'secondary' : 'primary')}</div>
      </aside>
    </div>`;
}

export function objectsView(state, site) {
  if (!site) return `${heading('Supply','Customer locations','')}${objectList(state)}`;
  const orders = organizationOrders(state).filter(order => order.site === site.id);
  return `<div class="work-back"><a href="#/business/objects">← Back to locations</a></div>
    ${heading('Customer location',safe(site.name),safe(site.stage + ' · ' + site.address))}
    <div class="business-overview-grid"><section class="panel"><div class="panel-title"><h2>Location orders</h2>${link('business/catalog?site='+site.id,'Choose baked goods','secondary')}</div>
      ${businessList(orders,'No orders for this location.')}</section>
      <section class="panel"><div class="panel-title"><h2>Upcoming deliveries</h2></div>${schedule(orders)}</section></div>`;
}

export function businessCatalogResults(state, filters) {
  const query = filters.query.trim().toLowerCase(), cart = state.carts.business;
  const matching = products.filter(product => (!filters.category || product.category === filters.category) &&
    (!query || (product.name + ' ' + product.id + ' ' + product.category).toLowerCase().includes(query)));
  return matching.length ? table(['Product','Illustrative price','Demo freezer stock','Add to order'], matching.map(product => {
    const available = stock(state,product.id).available;
    const remaining = available - (cart.find(line => line.id === product.id)?.qty ?? 0);
    return row([
      `<b>${product.name}</b><br><span class="muted mono">${product.id} · ${product.servings} portions/case · ${product.perLayer}/layer</span>`,
      `<strong>${money(priceFor(product.id,'business'))}</strong> / ${product.unit}`,
      `${quantityUnit(available,product.unit)}`,
      `<form class="product-add" data-form="add" data-id="${product.id}"><input type="number" inputmode="numeric" aria-label="Quantity ${safe(product.name)}" min="1" value="1" max="${Math.max(1,remaining)}" ${remaining <= 0 ? 'disabled' : ''} required><button class="btn secondary" ${remaining <= 0 ? 'disabled' : ''}>Add</button></form>`
    ]);
  }), 'Wholesale order sheet') : empty('No matching products.');
}
export function businessCatalog(state, siteId, filters) {
  const cart = state.carts.business;
  const site = sites.find(item => item.id === siteId);
  const categories = [...new Set(products.map(item => item.category))];
  return `${heading('Trade account · TT-DEMO-001','Products & prices',site ? safe(site.name) + ' · Illustrative trade prices · published case formats.' : 'Build a digital order sheet with published case quantities and illustrative pricing.')}
    <div class="business-catalog-grid">
      <section class="panel"><div class="panel-title"><h2>Order sheet</h2></div>
        <form class="filters work-filters" data-form="business-catalog">
          ${searchField('query',filters.query,'Product or SKU')}
          ${label('Category',`<select name="category">${option('','All categories',filters.category)}${categories.map(category => option(category,category,filters.category)).join('')}</select>`)}
        </form>
        <div id="business-catalog-results">${businessCatalogResults(state,filters)}</div>
      </section>
      <aside class="panel detail work-spec"><div class="panel-title"><h2>Order draft</h2></div>
        ${cart.length ? `<ul class="spec-lines">${cart.map(line => {
          const product = productById(line.id);
          return `<li><span>${product.name}<small>${quantityUnit(line.qty,product.unit)}</small></span><b>${money(line.qty * priceFor(line.id,'business'))}</b></li>`;
        }).join('')}</ul><div class="spec-total">Demo subtotal <strong>${money(cart.reduce((sum,line) => sum + line.qty * priceFor(line.id,'business'),0))}</strong></div>
        <div class="actions">${link('business/cart','Review order')}${btn(icon('export',17)+' Export CSV','csv-cart')}</div>`
        : empty('Add products to see quantities and totals.')}</aside>
    </div>`;
}

export function businessCalendar(state) {
  const active = organizationOrders(state).filter(order => order.method !== 'collection' && inProgress(order))
    .sort((a,b) => a.date.localeCompare(b.date));
  const dates = [...new Set(active.map(order => order.date))];
  return `${heading('Trade ordering','Delivery schedule','Active demo deliveries grouped by requested delivery date.')}
    ${dates.length ? dates.map(day => `<section class="panel calendar-group"><div class="panel-title"><h2>${date(day)}</h2></div>${businessList(active.filter(order => order.date === day))}</section>`).join('') : `<section class="panel">${empty('No active deliveries.')}</section>`}`;
}
