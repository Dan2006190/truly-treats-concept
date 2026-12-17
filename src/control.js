import { cells, fleet, localDate, productById, products, sites, zoneCapacity, zones } from './data.ts';
import { methodLabel, metrics, positionStock, states, routeLoad } from './domain.ts';
import { deliveryDate, orderProgress, workspace } from './workspace.js';
import { badge, btn, date, empty, heading, icon, label, link, money, number, quantityUnit, option, row, safe, searchField, table } from './ui.js';

export const orderBadge = order => badge(states[order.status], {
  new: 'info', reserved: 'warn', picking: 'warn', ready: 'good', transit: 'info', complete: 'good', cancelled: 'bad'
}[order.status]);
const orderSite = order => sites.find(site => site.id === order.site)?.name ?? (order.channel === 'commerce' ? 'Storefront' : 'B2B portal');
export const controlPages = [
  ['','Overview','layout'], ['orders','Orders','list'], ['stock','Products & inventory','box'],
  ['warehouse','Freezer staging','layers'], ['purchases','Production','cart'], ['logistics','Dispatch','truck'], ['analytics','Analytics','chart']
];
const hrefControl = slug => 'control' + (slug ? '/' + slug : '');
export function controlShell(view, page) {
  return workspace(view, {
    mode: 'control', title: 'Control', page, links: controlPages,
    secondary: `<a href="#/business">B2B portal</a><a href="#/">Storefront</a>${btn('Reset demo','reset','','subtle')}`
  });
}
const kpi = (title, value, note, glyph) => `<article class="kpi"><div>${title}${icon(glyph,18)}</div><strong>${value}</strong><span>${note}</span></article>`;
function chart(m) {
  const values = Array.from({ length: 10 }, (_, index) => {
    const start = localDate(-29 + index * 3);
    const end = localDate(-26 + index * 3);
    return { day: start, sum: m.orders.filter(order => order.created.slice(0, 10) >= start && order.created.slice(0, 10) < end)
      .reduce((acc, order) => acc + order.cost, 0) };
  });
  const max = Math.max(1000, ...values.map(value => value.sum));
  const top = Math.ceil(max / 1000) * 1000;
  return `<div class="chart" role="img" aria-label="Order value in three-day intervals, last 30 days. ${values.map(v => date(v.day) + ' — ' + money(v.sum)).join('; ')}">
    <div class="chart-y"><span>${number(top / 1000, 0)} k</span><span>${number(top / 2000, 1)} k</span><span>0</span></div>
    <div class="chart-data"><div class="bars">${values.map(v => `<div class="bar-item"><div class="bar" title="${date(v.day)} · ${money(v.sum)}" style="--level:${Math.max(v.sum ? 3 : 1, v.sum / top * 100)}%"></div></div>`).join('')}</div>
    <div class="chart-x">${[0, 3, 6, 9].map(index => `<span>${date(values[index].day)}</span>`).join('')}</div></div></div>`;
}
const openOrder = order => `<a class="table-link mono" href="#/control/orders?id=${encodeURIComponent(order.id)}">${safe(order.id)}</a>`;
function orderTable(orders) {
  return orders.length ? table(['Order','Location / source','Delivery date','Status','Amount'], orders.map(order => row([
    openOrder(order), safe(orderSite(order)), date(order.date), orderBadge(order), `<span class="mono">${money(order.cost + order.freight)}</span>`
  ])), 'Order list') : empty('No matching orders.');
}
export function overview(state) {
  const m = metrics(state);
  const attention = [m.low.length, m.active.filter(order => order.status === 'new').length, m.active.filter(order => order.status === 'ready' && order.method !== 'collection' && !order.truck).length];
  return `${heading('Operations', 'Operations overview', 'Demo orders, inventory and dispatches over the last 30 days.', link('control/orders','View orders','secondary'))}
    <div class="kpis">${kpi('Order value', money(m.orderValue), number(m.orders.length, 0) + ' orders in 30 days', 'chart')}
    ${kpi('Fulfilled revenue', money(m.revenue), number(m.shipped.length, 0) + ' dispatched orders', 'truck')}
    ${kpi('Active orders',number(m.active.length, 0),'In progress / pending','list')}
    ${kpi('Inventory value',money(m.inventoryValue),'At illustrative cost','box')}</div>
    <div class="dashboard-grid control-overview-grid">
      <section class="panel"><div class="panel-title"><div><h2>Order activity</h2><p>Product value, GBP · 3 days per bar</p></div><b class="chart-key"><i></i> Orders</b></div>${chart(m)}</section>
      <section class="panel attention-panel"><div class="panel-title"><div><h2>Needs attention</h2><p>Current demo snapshot</p></div></div>
      <div class="attention">${[['Below stock threshold','View inventory','stock'],['Awaiting confirmation','View orders','orders?status=new'],['Ready without route','View dispatch','logistics?status=ready']].map(([title, detail, path], index) => `<a href="#/control/${path}"><b class="attention-num">${attention[index]}</b><span><b>${title}</b><small>${detail}</small></span>${icon('arrow',17)}</a>`).join('')}</div></section>
    </div>
    <div class="micro-kpis"><span>Freezer staging utilization <b>${number(m.load * 100)}%</b></span><span>Inventory turnover <b>${number(m.turnover, 2)}×</b></span><span>No dispatch <b>${m.stagnant.length}</b></span><span>Deliveries in transit <b>${m.deliveries}</b></span></div>
    <section class="panel"><div class="panel-title"><h2>Recent orders</h2>${link('control/orders','All orders','secondary')}</div>${orderTable(state.orders.slice(0, 5))}</section>`;
}

export function ordersView(state, filters, selected) {
  return `${heading('Sales & dispatch','Orders','From confirmation and reservation to delivery.')}
   <form class="filters" data-form="orders">${searchField('query',filters.query,'Order ID, location or address')}
   ${label('Status', `<select name="status">${option('','All statuses',filters.status)}${Object.entries(states).map(([id,name]) => option(id,name,filters.status)).join('')}</select>`)}
   ${label('Sort', `<select name="sort">${option('recent','Newest first',filters.sort)}${option('old','Oldest first',filters.sort)}${option('sum','By amount',filters.sort)}${option('date','By delivery date',filters.sort)}</select>`)}</form>
   <div class="${selected ? 'context-grid control-selected' : ''}"><section class="panel" id="order-results">${orderResults(state, filters)}</section>${selected ? orderDetail(state, selected) : ''}</div>`;
}
export function orderResults(state, filters) {
  const query = filters.query.trim().toLowerCase();
  const orders = state.orders.filter(order => (!filters.status || filters.status === order.status) &&
    (!query || `${order.id} ${orderSite(order)} ${order.address}`.toLowerCase().includes(query)));
  if (filters.sort === 'old') orders.reverse();
  if (filters.sort === 'sum') orders.sort((a,b) => b.cost + b.freight - a.cost - a.freight);
  if (filters.sort === 'date') orders.sort((a,b) => a.date.localeCompare(b.date));
  return orderTable(orders);
}
export function orderDetail(state, order) {
  const actions = {
    new: ['reserve','Confirm & reserve'],
    reserved: ['picking','Start packing'],
    picking: ['ready','Mark packed'],
    ready: ['ship', order.method === 'collection' ? 'Complete collection' : 'Dispatch order'],
    transit: ['complete','Confirm delivery']
  };
  const action = actions[order.status];
  const canCancel = ['new','reserved','picking','ready'].includes(order.status);
  const truck = fleet.find(item => item.id === order.truck);
  return `<aside class="panel detail"><div class="panel-title"><div><p class="eyebrow">${safe(orderSite(order))}</p><h2>${safe(order.id)}</h2></div><a href="#/control/orders" aria-label="Close order detail">${icon('close')}</a></div>
    ${orderBadge(order)}${orderProgress(order)}<dl class="facts-list"><div><dt>Fulfilment</dt><dd>${methodLabel(order.method)}</dd></div><div><dt>Date</dt><dd>${date(order.date)}</dd></div>
    <div><dt>Address</dt><dd>${safe(order.address)}, ${safe(order.postcode)}</dd></div><div><dt>PO reference</dt><dd>${safe(order.reference||'—')}</dd></div><div><dt>Account</dt><dd>${safe(order.account)}</dd></div><div><dt>Contact</dt><dd>${safe(order.contactName)}</dd></div><div><dt>Phone</dt><dd>${safe(order.phone)}</dd></div><div><dt>Gross case weight</dt><dd>${number(order.kg,2)} kg</dd></div><div><dt>Indicative pallet fill</dt><dd>${number(order.pallets,2)}</dd></div><div><dt>Total</dt><dd>${money(order.cost + order.freight)}</dd></div></dl>
    ${order.notes ? `<p class="muted">Packing / delivery notes: ${safe(order.notes)}</p>` : ""}${order.supplier ? `<p class="muted">Preferred wholesaler: ${safe(order.supplier)}</p>` : ""}<h3>Frozen cases</h3>${order.lines.map(line => `<div class="detail-line"><span>${productById(line.id).name}</span><b>${quantityUnit(line.qty,productById(line.id).unit)}</b></div>`).join('')}
    ${order.allocations.length ? `<h3>Packing list</h3>${order.allocations.map(item => `<div class="detail-line"><a class="inline-link mono" href="#/control/warehouse?cell=${item.cell}&q=${item.id}">${item.cell} · ${item.id}</a><b>${quantityUnit(item.qty,productById(item.id).unit)}</b></div>`).join('')}` : ''}
    ${order.status === 'ready' && order.method !== 'collection' ? truckForm(state, order) : truck ? `<p class="muted">Route: ${safe(truck.name)}</p>` : ''}
    <div class="actions">${action ? btn(action[1], 'advance', `data-id="${safe(order.id)}" data-step="${action[0]}" ${order.status === 'ready' && order.method !== 'collection' && !truck ? 'disabled' : ''}`, 'primary') : ''}
    ${canCancel ? btn('Cancel order','cancel',`data-id="${safe(order.id)}"`,'danger') : ''}</div>
    <h3>Status history</h3><ol class="history">${[...order.history].reverse().map(event => `<li>${safe(event.label)}<small>${date(event.at)} · ${new Date(event.at).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit',timeZone:'Europe/London'})}</small></li>`).join('')}</ol>
    </aside>`;
}
function truckForm(state, order) {
  return `<form class="assignment" data-form="truck" data-id="${safe(order.id)}">${label('Route', `<select name="truck" required>${option('','Choose route',order.truck)}${fleet.map(truck => {
    const remaining = truck.capacity - routeLoad(state,truck.id,order.date,order.id);
    return option(truck.id, `${truck.name} · ${number(remaining,1)} kg available${order.kg > remaining ? ' · insufficient capacity' : ''}`, order.truck);
  }).join('')}</select>`)}<button class="btn secondary">Assign</button></form>`;
}

export function inventoryView(state, filters) {
  return `${heading('Inventory control','Products & inventory','Physical inventory, reservations and available quantity for each product.')}
    <form class="filters" data-form="stock">${searchField('query',filters.query,'Product name or SKU')}
    ${label('Filter', `<select name="mode">${option('','All products',filters.mode)}${option('low','Below threshold',filters.mode)}${option('stagnant','No dispatch in 30 days',filters.mode)}</select>`)}</form>
    <section class="panel" id="stock-results">${inventoryResults(state, filters)}</section>
    <section class="panel section-gap"><div class="panel-title"><h2>Movement log</h2></div>${movementTable(state.movements.slice(0, 14))}</section>`;
}
export function inventoryResults(state, filters) {
  const m = metrics(state);
  const q = filters.query.trim().toLowerCase();
  const balances = m.balances.filter(item => (!q || `${item.product.name} ${item.product.id} ${item.product.category}`.toLowerCase().includes(q)) &&
    (filters.mode === 'low' ? item.available < item.product.min : filters.mode === 'stagnant' ? m.stagnant.some(candidate => candidate.product.id === item.product.id) : true));
  return balances.length ? table(['SKU / product','Category','Bins','On hand','Reserved','Available','Threshold'], balances.map(item => {
    const p = item.product;
    return row([`<b>${p.name}</b><br><span class="mono muted">${p.id}</span>`,p.category,
      cells.filter(cell => positionStock(state,p.id,cell).physical).map(cell => `<a href="#/control/warehouse?cell=${cell}&q=${p.id}" class="inline-link mono">${cell}</a>`).join(' · ') || '—',
      `${quantityUnit(item.physical,p.unit)}`,`${quantityUnit(item.reserved,p.unit)}`,
      badge(quantityUnit(item.available,p.unit),item.available < p.min ? 'warn' : 'good'),`${quantityUnit(p.min,p.unit)}`]);
  }), 'Product inventory') : empty('No matching products.');
}
function movementTable(movements) {
  return movements.length ? table(['Date','Operation','SKU','Bin','Qty','Order'],movements.map(item => row([
    date(item.at),safe(item.reason),`<span class="mono">${item.id}</span>`,item.cell,
    `<span class="mono">${item.qty > 0 ? '+' : ''}${quantityUnit(item.qty,productById(item.id).unit)}</span>`,safe(item.order || '—')
  ])), 'Freezer movement log') : empty('No inventory movements yet.');
}

export function warehouse(state, selection) {
  return `${heading('Freezer staging operations','Freezer staging map','Illustrative layout. Select a zone or bin, or search by SKU.')}
    <div class="warehouse-grid"><section class="panel map-panel"><div class="panel-title"><div><h2>Illustrative freezer staging</h2><p>${cells.length} bins · ${zones.length} zones</p></div></div>
      <form class="map-filters filters" data-form="warehouse">${searchField('query',selection.query,'Search product or SKU')}
      ${label('Zone',`<select name="zone">${option('','All zones',selection.zone)}${zones.map(zone => option(zone.id,zone.id + ' · ' + zone.name,selection.zone)).join('')}</select>`)}</form>
      <div id="map-results">${warehouseMap(state,selection)}</div></section>
      <section class="panel detail" id="cell-detail">${warehouseCell(state,selection)}</section></div>
    <section class="panel section-gap"><div class="panel-title"><div><h2>Inventory operations</h2><p>Reserve, prepare and dispatch from the order detail.</p></div></div>
    <form class="filters operation" data-form="inventory">
      ${label('Operation','<select name="command"><option value="receive">Receive</option><option value="move">Transfer</option><option value="adjust">Adjust</option><option value="count">Count</option></select>')}
      ${label('Product',`<select name="product">${products.map(p => option(p.id,p.id + ' · ' + p.name,selection.query.toUpperCase())).join('')}</select>`)}
      ${label('Bin',`<select name="from">${cells.map(cell => option(cell,cell,selection.cell)).join('')}</select>`)}
      <div id="move-to" hidden>${label('To bin',`<select name="to">${cells.map(cell => option(cell,cell,'C-03')).join('')}</select>`)}</div>
      ${label('<span id="op-qty">Quantity</span>','<input name="qty" type="number" min="0" max="1000000" value="10" required>')}
      <button class="btn primary">Apply operation</button>
    </form></section>
    <section class="panel section-gap"><div class="panel-title"><h2>Recent operations</h2></div>${movementTable(state.movements.slice(0,8))}</section>`;
}
export function warehouseMap(state, selection) {
  const query = selection.query.trim().toLowerCase();
  return `<div class="stock-map">${zones.map(zone => `<section class="stock-zone" aria-label="${zone.name}">
    <h3><span class="mono">${zone.id}</span> ${zone.name}</h3>
    <div class="stock-cells">${zone.cells.map((cell, index) => {
      const items = state.positions.filter(pos => pos.cell === cell && pos.qty > 0);
      const visible = (!selection.zone || selection.zone === zone.id) &&
        (!query || cell.toLowerCase().includes(query) || items.some(pos => `${pos.id} ${productById(pos.id).name}`.toLowerCase().includes(query)));
      const kg = items.reduce((sum,pos) => sum + pos.qty * productById(pos.id).kg,0);
      const fill = Math.round(kg / zone.capacitiesKg[index] * 100);
      return `<button type="button" class="iso-cell ${visible ? '' : 'dimmed'} ${cell === selection.cell ? 'selected' : ''} ${fill > 100 ? 'overload' : ''}"
        data-action="cell" data-id="${cell}" aria-pressed="${cell === selection.cell}" aria-label="Bin ${cell}, utilization ${fill}%${fill > 100 ? ', over capacity' : ''}">
        <span class="stock-cell-head"><b class="mono">${cell}</b><span>${fill}%</span></span>
        <span class="stock-fill" aria-hidden="true"><i style="--fill:${Math.min(fill,100)}%"></i></span>
        <span class="stock-cell-meta">${items.length ? number(kg,1) + ' kg' : 'Empty'}</span>
      </button>`;
    }).join('')}</div></section>`).join('')}
    <p class="muted">Gross frozen case weight as a share of demo staging capacity</p></div>`;
}
export function warehouseCell(state, selection) {
  const cell = selection.cell;
  const zone = zones.find(item => item.cells.includes(cell));
  const items = state.positions.filter(pos => pos.cell === cell && pos.qty > 0);
  return `<div class="panel-title"><div><p class="eyebrow">Bin</p><h2 class="mono">${cell}</h2><p>${zone?.name ?? ''}</p></div>${icon('box', 26)}</div>
  ${items.length ? items.map(pos => {
    const p = productById(pos.id);
    const balance = positionStock(state,p.id,cell);
    return `<div class="cell-product"><h3>${p.name}</h3><span class="muted mono">${p.id}</span><dl class="facts-list"><div><dt>On hand</dt><dd>${quantityUnit(balance.physical,p.unit)}</dd></div><div><dt>Reserved</dt><dd>${quantityUnit(balance.reserved,p.unit)}</dd></div><div><dt>Available</dt><dd>${quantityUnit(balance.available,p.unit)}</dd></div></dl></div>`;
  }).join('') : empty('Bin is empty.')}
  <h3>Reserved orders</h3>
  ${state.orders.filter(order => ['reserved','picking','ready'].includes(order.status) && order.allocations.some(pos => pos.cell === cell)).map(order => `<div class="detail-line">${openOrder(order)}${orderBadge(order)}</div>`).join('') || '<p class="muted">No reservations.</p>'}`;
}

export function purchases(state) {
  const m = metrics(state);
  return `${heading('Production planning','Production','Illustrative freezer replenishment and production suggestions.')}
    <section class="panel"><div class="panel-title"><div><h2>Production suggestions</h2><p>Below threshold, suggested replenishment targets twice the minimum.</p></div></div>
    ${m.low.length ? table(['Product','Available','Threshold','Suggested','Action'],m.low.map(item => {
      const p = item.product;
      const pending = state.purchases.filter(entry => entry.item === p.id && !entry.received).reduce((sum,entry) => sum + entry.qty,0);
      const quantity = Math.max(0,p.min * 2 - item.available - pending);
      return row([p.name,`${quantityUnit(item.available,p.unit)}`,`${quantityUnit(p.min,p.unit)}`,`${quantityUnit(quantity,p.unit)}`,quantity ? btn('Create production batch','purchase',`data-id="${p.id}" data-qty="${quantity}"`,'secondary') : 'In production']);
    }), 'Suggestions') : empty('All products are above threshold.')}</section>
    <section class="panel section-gap"><div class="panel-title"><h2>Open production batches</h2></div>
    ${state.purchases.length ? table(['ID','Product','Quantity','Status','Receipt'],state.purchases.map(entry => row([
      `<span class="mono">${entry.id}</span>`,productById(entry.item).name,`${quantityUnit(entry.qty,productById(entry.item).unit)}`,
      badge(entry.received ? 'Received' : 'Pending', entry.received ? 'good' : 'warn'),
      entry.received ? '—' : btn('Receive inventory','receive-purchase',`data-id="${entry.id}"`,'secondary')
    ])), 'Production log') : empty('No demo production batches yet.')}</section>`;
}
export function analytics(state) {
  const m = metrics(state);
  return `${heading('Operations metrics','Analytics','Inventory valuation and movement based on local demo data.')}
    <div class="kpis">${kpi('Inventory value',money(m.inventoryValue),'At illustrative cost','box')}
    ${kpi('30-day turnover',number(m.turnover,2)+'×','Dispatch cost / current inventory','chart')}
    ${kpi('Low stock',number(m.low.length,0),'Products below threshold','layers')}
    ${kpi('No dispatch',number(m.stagnant.length,0),'Products in 30 days','list')}</div>
    <div class="dashboard-grid"><section class="panel"><div class="panel-title"><h2>Order value · 30 days</h2></div>${chart(m)}</section>
    <section class="panel"><div class="panel-title"><h2>Zone utilization</h2></div><div class="zone-meters">${zones.map(zone => {
      const kg = state.positions.filter(pos => zone.cells.includes(pos.cell)).reduce((sum,pos) => sum+pos.qty*productById(pos.id).kg,0);
      const pct = Math.round(kg / zoneCapacity(zone) * 100);
      return `<div><span>${zone.id} · ${zone.name}</span><b>${pct}%</b><meter min="0" max="100" value="${pct}" aria-label="Utilization ${zone.name}">${pct}%</meter></div>`;
    }).join('')}</div></section></div>
    <section class="panel"><div class="panel-title"><div><h2>No dispatch in 30 days</h2><p>Review candidates for inventory planning.</p></div>${link('control/stock','Inventory','secondary')}</div>
    ${m.stagnant.length ? table(['Product','On-hand inventory','Inventory cost'],m.stagnant.map(item => row([item.product.name,`${number(item.physical)} ${item.product.unit}`,money(item.physical * item.product.cost)])),'Inactive products') : empty('All products have dispatch activity.')}</section>`;
}

function routeMap(order) {
  if (!order) return empty('Choose a delivery from the queue.');
  const truck = fleet.find(item => item.id === order.truck);
  return `<dl class="dispatch-route">
    <div><dt>Origin</dt><dd>Illustrative freezer staging</dd></div>
    <div><dt>Route</dt><dd>${truck ? safe(truck.name) : 'Unassigned'} · ${number(order.kg,2)} kg</dd></div>
    <div><dt>Destination</dt><dd>${safe(order.address)}</dd></div>
  </dl><p class="muted dispatch-distance">${deliveryDate(order)} · ${methodLabel(order.method)}</p>`;
}
export function logistics(state, selected, status) {
  const delivery = state.orders.filter(order => order.method !== 'collection' && !['cancelled','complete'].includes(order.status));
  const queue = delivery.filter(order => !status || order.status === status).sort((a,b) => a.date.localeCompare(b.date));
  const current = selected ?? queue[0];
  return `${heading('Dispatch desk','Dispatch','Illustrative frozen dispatch lanes, daily gross case capacity and requested supply dates.')}
    <div class="fleet-grid">${fleet.map(truck => {
      const load = routeLoad(state,truck.id,current?.date ?? localDate());
      return `<article class="kpi"><div>${truck.id}${icon('truck',22)}</div><strong>${number(load,0)} / ${number(truck.capacity,0)}</strong><span>${truck.name} · kg allocated</span></article>`;
    }).join('')}</div>
    <div class="logistics-grid"><section class="panel"><div class="panel-title"><h2>Delivery queue</h2></div><form class="filters" data-form="logistics">
    ${label('Status',`<select name="status">${option('','All active',status)}${Object.entries(states).filter(([id]) => !['cancelled','complete'].includes(id)).map(([id,name]) => option(id,name,status)).join('')}</select>`)}</form>
    ${queue.length ? table(['Order','Date','Pieces','Status'],queue.map(order => row([
      `<a class="table-link mono" href="#/control/logistics?id=${encodeURIComponent(order.id)}&status=${encodeURIComponent(status)}">${safe(order.id)}</a><br><span class="muted">${safe(orderSite(order))}</span>`,date(order.date),number(order.kg,2)+' kg',orderBadge(order)
    ])),'Delivery queue') : empty('No deliveries match this status.')}
    </section><section class="panel detail"><div class="panel-title"><div><p class="eyebrow">Delivery detail</p><h2>${current ? safe(current.id) : 'No delivery selected'}</h2></div></div>
    ${routeMap(current)}${current ? `${orderBadge(current)}
    ${current.status === 'ready' ? truckForm(state,current) : '<p class="muted">Assign a delivery route after packing is complete.</p>'}
    ${link('control/orders?id='+encodeURIComponent(current.id),'Open order','secondary')}` : ''}</section></div>
    <section class="panel section-gap"><div class="panel-title"><h2>Delivery schedule</h2></div>
    ${delivery.length ? `<div class="timeline">${[...new Set(delivery.map(order => order.date))].sort().map(day => `<div><strong>${date(day)}</strong>${delivery.filter(order => order.date === day).map(order => `<a href="#/control/logistics?id=${encodeURIComponent(order.id)}"><span class="mono">${safe(order.id)}</span> ${safe(orderSite(order))}</a>`).join('')}</div>`).join('')}</div>` : empty('No scheduled demo deliveries.')}</section>`;
}
