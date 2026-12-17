import assert from 'node:assert/strict';
import test from 'node:test';
import { localDate, productById } from '../src/data.ts';
import { addCart, advance, assignTruck, canOrder, checkout, createOrder, earliestDelivery, estimate, inventory, metrics, positionStock, purchase, quote, receivePurchase, repeatOrder, routeLoad, seed, stock, type State, type Method } from '../src/domain.ts';
import { localRepository, mutate } from '../src/store.ts';

const info = { address:'Exeter, Devon demo premises', postcode:'EX4 3AA', site:'object-1', account:'TT-DEMO-001',
  contactName:'Demo Buyer', phone:'01632 960100', email:'buyer@example.invalid', supplier:'Demo Regional Wholesaler', reference:'DEMO-PO-10', notes:'' };
function order(state: State, id='T014', qty=4, method: Method='distributor', date=earliestDelivery(method)) {
  return createOrder(state,{channel:'business',lines:[{id,qty}],...info,method,date});
}
function prepare(state: State, id:string) {
  for(const action of ['reserve','picking','ready']) advance(state,id,action);
}

test('UK direct lead time uses ten calendar days in the concept, with no inherited cut-off',()=>{
  const at=new Date('2026-12-17T23:30:00Z');
  assert.equal(earliestDelivery('direct',at),'2026-12-27');
  assert.equal(canOrder('2026-12-26','direct',at),false);
  assert.equal(canOrder('2026-12-27','direct',at),true);
  assert.equal(canOrder('2026-12-17','distributor',at),true);
  assert.equal(canOrder('2026-12-17','collection',at),true);
  assert.equal(canOrder('2026-02-30','direct',at),false);
  const summer=new Date('2026-07-01T23:30:00Z');
  assert.equal(localDate(0,summer),'2026-07-02');
  assert.equal(earliestDelivery('direct',summer),'2026-07-12');
});

test('direct requests require PO reference, full layers and at least a half pallet',()=>{
  const state=seed(), date=earliestDelivery('direct');
  const base={...info,channel:'business' as const,method:'direct' as const,date};
  assert.equal(productById('CA005').perLayer,12);
  assert.throws(()=>createOrder(state,{...base,date:localDate(1),lines:[{id:'CA005',qty:72}]}),/10-day/);
  assert.throws(()=>createOrder(state,{...base,reference:'',lines:[{id:'CA005',qty:72}]}),/purchase order/);
  assert.throws(()=>createOrder(state,{...base,lines:[{id:'CA005',qty:71}]}),/full layers/);
  assert.throws(()=>createOrder(state,{...base,lines:[{id:'CA005',qty:60}]}),/half/);
  const direct=createOrder(state,{...base,lines:[{id:'CA005',qty:36},{id:'T014',qty:48}]});
  assert.equal(direct.pallets,.5);
  assert.equal(direct.method,'direct');
  assert.equal(direct.kg,178.92);
});

test('distributors have their own terms and collection does not need a delivery address or route',()=>{
  const state=seed();
  assert.throws(()=>createOrder(state,{...info,channel:'business',method:'distributor',date:localDate(),supplier:'',lines:[{id:'T014',qty:1}]}),/wholesaler/);
  const partner=order(state,'T014',1,'distributor');
  assert.equal(partner.supplier,info.supplier);
  const collect=createOrder(state,{...info,channel:'business',method:'collection',date:localDate(),address:'',postcode:'',lines:[{id:'T014',qty:1}]});
  assert.equal(collect.postcode,'TQ12 3HX');
  assert.equal(collect.supplier,'');
  prepare(state,collect.id);
  assert.throws(()=>assignTruck(state,collect.id,'R-01'),/delivery order/);
  advance(state,collect.id,'ship'); assert.equal(collect.status,'complete');
});

test('order reserves case units, dispatches exactly once and updates metrics',()=>{
  const state=seed(), id='T014', initial=stock(state,id), previous=metrics(state);
  addCart(state,'business',id,4);
  const next=checkout(state,{...info,channel:'business',method:'distributor',date:earliestDelivery('distributor')});
  assert.equal(state.carts.business.length,0); assert.equal(next.kg,7.44);
  prepare(state,next.id);
  assert.deepEqual(next.allocations,[{id,cell:'B-01',qty:4}]);
  assert.equal(stock(state,id).reserved,initial.reserved+4);
  assert.throws(()=>advance(state,next.id,'ship'),/Assign a route/);
  assignTruck(state,next.id,'R-01'); advance(state,next.id,'ship');
  assert.equal(stock(state,id).physical,initial.physical-4);
  assert.equal(stock(state,id).reserved,initial.reserved);
  assert.throws(()=>advance(state,next.id,'ship'),/unavailable/);
  assert.equal(metrics(state).revenue,previous.revenue+next.cost);
  advance(state,next.id,'complete'); assert.equal(next.status,'complete');
});

test('repeat creates a new draft, preserving the original request',()=>{
  const state=seed(), next=order(state);
  repeatOrder(state,'business',next);
  assert.deepEqual(state.carts.business,[{id:'T014',qty:4}]);
  const another=checkout(state,{...info,channel:'business',method:'distributor',date:earliestDelivery('distributor')});
  assert.notEqual(next.id,another.id); assert.deepEqual(another.lines,next.lines);
});

test('cancellation releases case reservations and dispatch allocation',()=>{
  const state=seed(), initial=stock(state,'T014'), next=order(state);
  prepare(state,next.id); assignTruck(state,next.id,'R-02'); advance(state,next.id,'cancel');
  assert.equal(next.status,'cancelled'); assert.equal(next.truck,''); assert.deepEqual(stock(state,'T014'),initial);
  assert.throws(()=>advance(state,next.id,'cancel'),/Cancellation/);
});

test('late stock shortage blocks reservation atomically',()=>{
  const state=seed(), id='T061', qty=stock(state,id).available;
  const next=order(state,id,qty); advance(state,order(state,id,qty).id,'reserve');
  assert.throws(()=>advance(state,next.id,'reserve'),/Insufficient/);
  assert.equal(next.status,'new'); assert.equal(next.allocations.length,0);
});

test('frozen dispatch lanes share daily kg capacity across orders',()=>{
  const state=seed(), date=earliestDelivery('distributor');
  const a=order(state,'CA005',160,'distributor',date); prepare(state,a.id); assignTruck(state,a.id,'R-04');
  const b=order(state,'T014',200,'distributor',date); prepare(state,b.id); assignTruck(state,b.id,'R-04');
  assert.equal(routeLoad(state,'R-04',date),770.4);
  const c=order(state,'S007',170,'distributor',date); prepare(state,c.id);
  assert.throws(()=>assignTruck(state,c.id,'R-04'),/capacity/);
  assignTruck(state,c.id,'R-03');
  advance(state,a.id,'ship'); advance(state,a.id,'complete');
  assert.equal(routeLoad(state,'R-04',date),770.4);
  advance(state,b.id,'cancel'); assert.equal(routeLoad(state,'R-04',date),398.4);
  assignTruck(state,c.id,'R-04'); assert.ok(routeLoad(state,'R-04',date)<1200);
});

test('freezer receipts, transfers and inventory counts respect reservations',()=>{
  const state=seed(), id='CC009', qty=stock(state,id).physical;
  inventory(state,'receive',id,'C-02','',20);
  inventory(state,'move',id,'C-02','C-03',20);
  assert.equal(positionStock(state,id,'C-03').physical,20);
  assert.equal(stock(state,id).physical,qty+20);
  assert.throws(()=>inventory(state,'count',id,'C-02','',0),/below reserved/);
  inventory(state,'count',id,'C-03','',12);
  purchase(state,'T061',30); const batch=state.purchases[0].id;
  receivePurchase(state,batch); assert.throws(()=>receivePurchase(state,batch),/already received/);
});

test('case planner uses published portions, kg and GBP illustrative prices',()=>{
  const r=estimate({id:'T014',guests:60,portions:1.5,margin:10});
  assert.equal(r.required,99); assert.equal(r.qty,6); assert.equal(r.servings,108); assert.equal(r.cost,144);
  assert.equal(estimate({id:'CA005',guests:28,portions:1,margin:0}).qty,2);
  assert.throws(()=>estimate({id:'T014',guests:0,portions:1,margin:0}),/guest count/);
  const q=quote([{id:'CA005',qty:72}],'business');
  assert.equal(q.pallets,.5); assert.equal(q.kg,179.28); assert.equal(q.fullLayers,true);
});

test('local persistence, reset and rollback are isolated from existing projects',()=>{
  const storage=new Map<string,string>();
  const adapter:Storage={
    get length(){return storage.size;},clear:()=>storage.clear(),key:index=>[...storage.keys()][index]??null,
    getItem:key=>storage.get(key)??null,setItem:(key,val)=>void storage.set(key,val),removeItem:key=>void storage.delete(key)
  };
  storage.set('bakers-pride-demo.v1','untouched'); storage.set('adkins-materials-demo.v1','untouched');
  const repo=localRepository(adapter);
  const id=mutate(repo,state=>order(state).id);
  assert.equal(localRepository(adapter).read().orders[0].id,id);
  assert.throws(()=>mutate(repo,state=>{state.orders.splice(0,1);throw new Error('test');}),/test/);
  assert.equal(repo.read().orders[0].id,id); repo.reset();
  assert.equal(storage.get('bakers-pride-demo.v1'),'untouched'); assert.equal(storage.get('adkins-materials-demo.v1'),'untouched');
});

