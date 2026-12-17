import { cells, fleet, localDate, productById, products, sites, zoneCapacity, zones } from './data.ts';

export const states = {
  new: 'New', reserved: 'Reserved', picking: 'Packing', ready: 'Ready for dispatch',
  transit: 'In transit', complete: 'Completed', cancelled: 'Cancelled'
} as const;
export type Status = keyof typeof states;
export type Channel = 'commerce' | 'business';
export type Method = 'direct' | 'distributor' | 'collection';
export const methodLabel = (method: Method) => ({ direct: 'Direct pallet delivery', distributor: 'Distributor supply', collection: 'Collection from Devon' }[method]);
export type Line = { id: string; qty: number };
export type Position = Line & { cell: string };
export type Order = {
  id: string; created: string; date: string; address: string; method: Method; account: string; contactName: string; phone: string; email: string; postcode: string; reference: string; supplier: string; notes: string;
  site: string; channel: Channel; lines: (Line & { price: number })[]; allocations: Position[];
  cost: number; freight: number; pieces: number; kg: number; pallets: number; status: Status; truck: string;
  history: { label: string; at: string }[];
};
type Movement = Position & { at: string; reason: string; order?: string };
type Purchase = { id: string; item: string; qty: number; cell: string; received: boolean };
export type State = {
  version: 1; sequence: number; positions: Position[]; orders: Order[];
  movements: Movement[]; purchases: Purchase[]; carts: Record<Channel, Line[]>;
};
export type OrderInput = {
  channel: Channel; lines: Line[]; method: Method; date: string; address: string;
  site: string; account: string; contactName: string; phone: string; email: string; postcode: string; reference: string; supplier: string; notes: string;
};

const now = () => new Date().toISOString();
// Published standard direct lead time is ten days from receipt of the PO.
export function earliestDelivery(method: Method = 'distributor', at = new Date()): string {
  return localDate(method === 'direct' ? 10 : 0, at);
}
export function canOrder(date: string, method: Method, at = new Date()): boolean {
  const parsed = new Date(date + 'T00:00:00Z');
  return /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(+parsed) && parsed.toISOString().slice(0,10) === date &&
    date >= earliestDelivery(method,at);
}
const holding = (status: Status) => ['reserved', 'picking', 'ready'].includes(status);
const assert = (valid: unknown, message: string) => { if (!valid) throw new Error(message); };
const isQty = (qty: number) => Number.isSafeInteger(qty) && qty > 0 && qty <= 1_000_000;
const normalLines = (lines: Line[]) => {
  const groups = new Map<string, number>();
  for (const { id, qty } of lines) {
    productById(id);
    assert(isQty(qty), 'Enter a positive whole quantity.');
    groups.set(id, (groups.get(id) ?? 0) + qty);
  }
  return [...groups].map(([id, qty]) => {
    assert(isQty(qty), 'Quantity exceeds the demo limit.');
    return { id, qty };
  });
};

export function positionStock(state: State, id: string, cell: string) {
  const physical = state.positions.find(pos => pos.id === id && pos.cell === cell)?.qty ?? 0;
  const reserved = state.orders.filter(order => holding(order.status))
    .flatMap(order => order.allocations).filter(pos => pos.id === id && pos.cell === cell)
    .reduce((sum, pos) => sum + pos.qty, 0);
  return { physical, reserved, available: physical - reserved };
}
export function stock(state: State, id: string) {
  return cells.map(cell => positionStock(state, id, cell)).reduce((acc, item) => ({
    physical: acc.physical + item.physical, reserved: acc.reserved + item.reserved,
    available: acc.available + item.available
  }), { physical: 0, reserved: 0, available: 0 });
}
export function priceFor(id: string, channel: Channel) {
  return productById(id).price;
}
export function quote(lines: Line[], channel: Channel) {
  const cost = Math.round(lines.reduce((sum,line)=>sum+line.qty*priceFor(line.id,channel),0)*100)/100;
  const pieces = lines.reduce((sum,line)=>sum+line.qty*productById(line.id).pieces,0);
  const kg = Math.round(lines.reduce((sum,line)=>sum+line.qty*productById(line.id).kg,0)*100)/100;
  const cases = lines.reduce((sum,line)=>sum+line.qty,0);
  // Mixed loading is indicative based on published single-product pallet counts.
  const pallets = lines.reduce((sum,line)=>sum+line.qty/productById(line.id).perPallet,0);
  const fullLayers = lines.every(line=>line.qty % productById(line.id).perLayer === 0);
  // Actual half-pallet contribution and distributor pricing are confirmed separately.
  return { cost, pieces, kg, cases, pallets, fullLayers, freight: 0, total: cost };
}
function record(order: Order, label: string, at = now()) { order.history.push({ label, at }); }

export function setCart(state: State, channel: Channel, id: string, qty: number) {
  productById(id);
  assert(qty === 0 || isQty(qty), 'Enter a positive whole quantity.');
  assert(qty <= stock(state, id).available, 'Quantity exceeds available demo stock.');
  const cart = state.carts[channel].filter(item => item.id !== id);
  state.carts[channel] = qty ? [...cart, { id, qty }] : cart;
}
export function addCart(state: State, channel: Channel, id: string, qty: number) {
  assert(isQty(qty), 'Enter a positive whole quantity.');
  setCart(state, channel, id, (state.carts[channel].find(item => item.id === id)?.qty ?? 0) + qty);
}
export function repeatOrder(state: State, channel: Channel, order: Order) {
  const combined = normalLines([...state.carts[channel], ...order.lines]);
  combined.forEach(line => assert(line.qty <= stock(state, line.id).available, 'Not enough stock to repeat the order.'));
  state.carts[channel] = combined;
}
export function createOrder(state: State, input: OrderInput, created = now(), seed = false) {
  const lines = normalLines(input.lines);
  assert(lines.length && ['direct','distributor','collection'].includes(input.method), 'Select at least one product and supply method.');
  assert(seed || canOrder(input.date,input.method,new Date(created)), input.method === 'direct'
    ? 'Direct orders use the standard 10-day lead time. Choose a later requested date.' : 'Choose a valid requested date from today.');
  assert(input.method === 'collection' || (input.address.trim().length >= 5 &&
    /^[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}$/i.test(input.postcode.trim())), 'Enter a UK delivery address and postcode.');
  assert(input.account.trim().length >= 3 && input.contactName.trim().length >= 2 &&
    /^\+?[\d\s().-]{7,20}$/.test(input.phone) && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email),
    'Enter an account reference, contact name, phone and email.');
  assert(input.method !== 'direct' || input.reference.trim().length >= 2, 'Enter a purchase order reference for direct supply.');
  assert(input.method !== 'distributor' || input.supplier.trim().length >= 2, 'Choose or enter your preferred wholesaler.');
  assert(!input.site || sites.some(site => site.id === input.site), 'Choose a valid customer location.');
  for (const line of lines) assert(line.qty <= stock(state,line.id).available, 'Insufficient demo stock: ' + productById(line.id).name);
  const { cost, pieces, kg, pallets, fullLayers, freight } = quote(lines,input.channel);
  if (input.method === 'direct') {
    assert(fullLayers, 'Direct mixed pallets must contain full layers of each product. Adjust case quantities.');
    assert(pallets >= 0.5 - 1e-9, 'Direct delivery requires at least half a mixed pallet; try a wholesaler or collection.');
  }
  const id = 'TT-' + ++state.sequence;
  const order: Order = { id,created,date:input.date,method:input.method,
    address:input.method === 'collection' ? 'Units 1–3 Rocklands, Exeter Road, Kingsteignton, Devon' : input.address.trim(),
    postcode:input.method === 'collection' ? 'TQ12 3HX' : input.postcode.trim().toUpperCase(),
    site:input.site,channel:input.channel,account:input.account.trim(),contactName:input.contactName.trim(),
    phone:input.phone.trim(),email:input.email.trim(),reference:input.reference.trim(),
    supplier:input.method === 'distributor' ? input.supplier.trim() : '',notes:input.notes.trim(),
    lines:lines.map(line=>({...line,price:priceFor(line.id,input.channel)})),cost,pieces,kg,pallets,freight,
    status:'new',truck:'',allocations:[],history:[] };
  record(order, 'Order submitted', created);
  state.orders.unshift(order);
  return order;
}
export function checkout(state: State, input: Omit<OrderInput, 'lines'>) {
  const order = createOrder(state, { ...input, lines: state.carts[input.channel] });
  state.carts[input.channel] = [];
  return order;
}
function reserve(state: State, order: Order) {
  const allocations: Position[] = [];
  for (const line of order.lines) {
    let remaining = line.qty;
    for (const cell of cells) {
      const qty = Math.min(remaining, positionStock(state, line.id, cell).available);
      if (qty > 0) allocations.push({ id: line.id, cell, qty });
      remaining -= qty;
    }
    assert(!remaining, 'Insufficient available stock: ' + productById(line.id).name);
  }
  order.allocations = allocations;
  for (const line of allocations) state.movements.unshift({ ...line, at: now(), reason: 'Reserved', order: order.id });
}
function changePosition(state: State, id: string, cell: string, qty: number, reason: string, order?: string) {
  const position = state.positions.find(pos => pos.id === id && pos.cell === cell);
  if (position) position.qty += qty;
  else state.positions.push({ id, cell, qty });
  if (qty || reason === 'Count') state.movements.unshift({ id, cell, qty, at: now(), reason, order });
}
export function inventory(state: State, command: string, id: string, from: string, to: string, qty: number) {
  productById(id);
  assert(cells.includes(from) && (command !== 'move' || (cells.includes(to) && to !== from)), 'Check the inventory bins.');
  assert(isQty(qty) || (qty === 0 && ['adjust', 'count'].includes(command)), 'Enter a whole quantity.');
  const current = positionStock(state, id, from);
  switch (command) {
    case 'receive': changePosition(state, id, from, qty, 'Receive'); break;
    case 'move':
      assert(qty <= current.available, 'Only unreserved stock can be transferred.');
      changePosition(state, id, from, -qty, 'Transfer to ' + to);
      changePosition(state, id, to, qty, 'Transfer from ' + from);
      break;
    case 'adjust': case 'count':
      assert(qty >= current.reserved, 'On-hand quantity cannot be below reserved stock.');
      changePosition(state, id, from, qty - current.physical, command === 'count' ? 'Count' : 'Adjust');
      break;
    default: throw new Error('Unknown operation.');
  }
}
function findOrder(state: State, id: string): Order {
  const found = state.orders.find(order => order.id === id);
  if (!found) throw new Error('Order not found.');
  return found;
}
export function routeLoad(state: State, id: string, date: string, exclude?: string) {
  return state.orders.filter(order => order.id !== exclude && order.truck === id && order.date === date &&
    ['ready','transit','complete'].includes(order.status)).reduce((sum, order) => sum + order.kg, 0);
}
export function truckBusy(state: State, truckId: string, date: string, exclude?: string) {
  const route = fleet.find(item => item.id === truckId);
  return !!route && routeLoad(state, truckId, date, exclude) >= route.capacity;
}
export function assignTruck(state: State, id: string, truckId: string) {
  const order = findOrder(state, id);
  const route = fleet.find(item => item.id === truckId);
  assert(order.status === 'ready' && order.method !== 'collection', 'Route assignment requires a packed delivery order.');
  if (!route) throw new Error('Choose a route.');
  assert(routeLoad(state, truckId, order.date, order.id) + order.kg <= route.capacity,
    'Order exceeds remaining demo route capacity.');
  if (order.truck !== truckId) {
    order.truck = truckId;
    record(order, 'Assigned to route ' + route.name);
  }
}
export function advance(state: State, id: string, action: string) {
  const order = findOrder(state, id);
  const expected: Record<string, Status> = { reserve: 'new', picking: 'reserved', ready: 'picking', ship: 'ready', complete: 'transit' };
  const next: Record<string, Status> = { reserve: 'reserved', picking: 'picking', ready: 'ready', ship: 'transit', complete: 'complete' };
  if (action === 'cancel') {
    assert(['new', 'reserved', 'picking', 'ready'].includes(order.status), 'Cancellation is available before dispatch or collection.');
    for (const line of order.allocations) state.movements.unshift({ ...line, qty: -line.qty, at: now(), reason: 'Reservation released', order: order.id });
    order.status = 'cancelled'; order.truck = '';
    record(order, states.cancelled);
    return order;
  }
  assert(expected[action] === order.status, 'Action unavailable for current status.');
  if (action === 'reserve') reserve(state, order);
  if (action === 'ship') {
    if (order.method !== 'collection') {
      assert(order.truck, 'Assign a route before dispatch.');
      const route = fleet.find(item => item.id === order.truck);
      assert(route && routeLoad(state, order.truck, order.date) <= route.capacity, 'Assigned route capacity exceeded.');
    }
    for (const line of order.allocations) {
      assert(positionStock(state, line.id, line.cell).physical >= line.qty, 'Check on-hand inventory.');
    }
    for (const line of order.allocations) changePosition(state, line.id, line.cell, -line.qty, 'Dispatch', order.id);
  }
  order.status = action === 'ship' && order.method === 'collection' ? 'complete' : next[action];
  record(order, states[order.status]);
  return order;
}
export function purchase(state: State, id: string, qty: number) {
  const product = productById(id);
  assert(isQty(qty), 'Enter a whole production batch quantity.');
  state.purchases.unshift({ id: 'BA-' + ++state.sequence, item: id, qty, cell: product.cell, received: false });
}
export function receivePurchase(state: State, id: string) {
  const entry = state.purchases.find(item => item.id === id);
  if (!entry || entry.received) throw new Error('Batch already received or not found.');
  inventory(state, 'receive', entry.item, entry.cell, '', entry.qty);
  entry.received = true;
}

type Estimate = { guests: number; portions: number; margin: number; id: string };
export function estimate(input: Estimate) {
  const { guests, portions, margin, id } = input;
  assert(Number.isSafeInteger(guests) && guests > 0 && Number.isFinite(portions) && portions > 0 &&
    portions <= 20 && Number.isFinite(margin) && margin >= 0 && margin <= 50, 'Check guest count, portions and allowance.');
  const product = productById(id);
  const required = Math.ceil(guests * portions * (1 + margin / 100) - 1e-9);
  const qty = Math.ceil(required / product.servings);
  assert(isQty(qty), 'Estimate exceeds the demo limit.');
  return { qty, required, servings: qty * product.servings, pieces: qty * product.pieces,
    cost: Math.round(qty * priceFor(id, 'business') * 100) / 100 };
}

export function metrics(state: State) {
  const start = localDate(-29);
  const orders = state.orders.filter(order => order.created.slice(0, 10) >= start && order.status !== 'cancelled');
  const active = state.orders.filter(order => !['cancelled', 'complete'].includes(order.status));
  const shipped = orders.filter(order => ['transit', 'complete'].includes(order.status));
  const balances = products.map(product => ({ product, ...stock(state, product.id) }));
  const inventoryValue = balances.reduce((sum, item) => sum + item.physical * item.product.cost, 0);
  const shippedCost = shipped.flatMap(order => order.lines).reduce((sum, line) => sum + line.qty * productById(line.id).cost, 0);
  const low = balances.filter(item => item.available < item.product.min);
  const stagnant = balances.filter(item => item.physical > 0 && !shipped.some(order => order.lines.some(line => line.id === item.product.id)));
  const capacity = zones.reduce((sum, zone) => sum + zoneCapacity(zone), 0);
  const physicalKg = balances.reduce((sum,item)=>sum+item.physical*item.product.kg,0);
  return { orders, active, shipped, balances, low, stagnant, inventoryValue,
    orderValue: orders.reduce((sum, order) => sum + order.cost, 0),
    revenue: shipped.reduce((sum, order) => sum + order.cost + order.freight, 0),
    turnover: inventoryValue ? shippedCost / inventoryValue : 0, load: physicalKg / capacity,
    deliveries: active.filter(order => order.method !== 'collection' && order.status === 'transit').length };
}

export function seed(): State {
  const state: State = { version: 1, sequence: 1040, positions: products.map(product => ({ id: product.id, cell: product.cell, qty: product.initial })),
    orders: [], movements: [], purchases: [], carts: { commerce: [], business: [] } };
  const samples = [
    { delta: -24, item: 'T014', qty: 96, phase: 'complete', method: 'direct' },
    { delta: -19, item: 'S007', qty: 90, phase: 'complete', method: 'direct' },
    { delta: -16, item: 'CA014', qty: 72, phase: 'complete', method: 'direct' },
    { delta: -12, item: 'T006R', qty: 16, phase: 'complete', method: 'distributor' },
    { delta: -8, item: 'CA005', qty: 12, phase: 'complete', method: 'distributor' },
    { delta: -3, item: 'T014', qty: 24, phase: 'transit', method: 'distributor' },
    { delta: -2, item: 'S006', qty: 15, phase: 'ready', method: 'distributor' },
    { delta: -1, item: 'CA005', qty: 72, phase: 'picking', method: 'direct' },
    { delta: 0, item: 'CC009', qty: 8, phase: 'reserved', method: 'distributor' },
    { delta: 0, item: 'T053', qty: 10, phase: 'new', method: 'collection' }
  ] as const;
  samples.forEach((entry,index)=>{
    const site=sites[index%sites.length];
    const day=localDate(entry.delta);
    const order=createOrder(state,{ channel:'business',lines:[{id:entry.item,qty:entry.qty}],method:entry.method,
      date:localDate(entry.delta+10),address:site.address,postcode:site.postcode,site:site.id,account:site.account,
      contactName:'Demo Buyer',phone:'01632 960100',email:'buyer@example.invalid',reference:'DEMO-PO-'+(index+1),
      supplier:'Demo Regional Wholesaler',notes:'' },day+'T09:00:00.000Z',true);
    for (const action of ['reserve', 'picking', 'ready', 'ship', 'complete']) {
      if (order.status === entry.phase) break;
      if (action === 'ship' && order.method !== 'collection') assignTruck(state,order.id,fleet[index%fleet.length].id);
      advance(state, order.id, action);
    }
    order.history.forEach((event, step) => { event.at = day + `T${String(9 + step).padStart(2, '0')}:00:00.000Z`; });
    state.movements.filter(event => event.order === order.id).forEach(event => { event.at = day + 'T10:00:00.000Z'; });
  });
  return state;
}
