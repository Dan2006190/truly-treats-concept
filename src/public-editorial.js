import { products } from './data.js';
import { icon, link } from './ui.js';

const groups = ['Cakes','Traybakes','Scones','Cupcakes','Vegan bakes'];
const materials = groups.map(category => {
  const product = products.find(item => item.category === category);
  return { name: category, category, file: product.image, text: product.name + ' · Explore the frozen-from-fresh selection' };
});

export const masked = lines => `<span class="reveal-title" data-reveal><span class="public-sr-only">${lines.join(' ')}</span>${lines.map((line, row) =>
  `<span class="reveal-line" aria-hidden="true">${line.split(' ').map((word, col) =>
    `<span class="reveal-word" style="--delay:${row * 85 + col * 46}ms">${word}</span>`).join(' ')}</span>`).join('')}</span>`;

const materialImage = item => `./assets/categories/${item.file}.webp`;
const materialLink = item => link('catalog?category=' + encodeURIComponent(item.category),'Browse products','secondary','arrow');

export function assortment() {
  const first = materials[0];
  return `<section class="wide assortment" aria-label="Bakery assortment">
    <header class="editorial-head"><div><p class="eyebrow">The handmade range</p><h2>${masked(['Treats for every counter.'])}</h2></div>
      ${link('catalog','Browse the catalogue','secondary','arrow')}</header>
    <div class="assortment-grid">
      <div class="material-index" role="group" aria-label="Select bakery category">
        ${materials.map((item, i) => `<button type="button" data-material="${i}" aria-pressed="${i === 0}">${item.name}${icon('arrow',18)}</button>`).join('')}
      </div>
      <figure class="material-figure">
        <div class="material-stage bakery-product-stage">
          <img src="${materialImage(first)}" width="960" height="720" loading="lazy" alt="" class="is-current">
          <img width="960" height="720" alt="">
        </div>
        <figcaption class="material-caption"><div aria-live="polite"><h3>${first.name}</h3><p>${first.text}</p></div><div class="material-link">${materialLink(first)}</div></figcaption>
      </figure>
    </div>
  </section>`;
}

export function packingStory() {
  return `<section class="packing-story" aria-labelledby="packing-heading">
    <div class="wide packing-grid"><div>
      <p class="eyebrow">Your next order</p>
      <h2 id="packing-heading">${masked(['From Devon', 'to your counter.'])}</h2>
      <p>Build a trade request without uploading a spreadsheet. Choose direct pallet, wholesaler or collection, and follow the proposed cold-chain workflow.</p>
    </div><ol class="packing-steps" data-reveal>
      ${[['Select cases','Browse the catalogue with published outer-case and per-layer quantities.'],['Choose supply','Direct mixed pallets, a preferred wholesale partner or collection from Devon.'],['Frozen fulfilment','Follow confirmation, freezer staging, packing and dispatch in the demo.']].map(([title,text], i) =>
        `<li class="sequence-item" style="--delay:${i * 105}ms"><strong>${title}</strong><p>${text}</p></li>`).join('')}
    </ol></div>
  </section>`;
}

export function commercialStory() {
  return `<section class="commercial-story" aria-label="Plan and order">
    <div class="wide commercial-grid">
      <article class="commercial-calc" data-arrive><p class="eyebrow">Foodservice planning</p><h2>Plan your quantities.</h2><p>Calculate portions and full cases for your menu, with a separate direct pallet check.</p>${link('calculator','Open pack planner','primary','calc')}</article>
      <article class="commercial-business" data-arrive><p class="eyebrow">Wholesale accounts</p><h2>Order again in seconds.</h2><p>Build a repeat trade order for your next menu cycle and track supply requests across customer locations.</p>${link('business','Open B2B portal','secondary','arrow')}</article>
    </div>
  </section>`;
}

export function contactBlock() {
  return `<section class="contact-band" aria-label="Contact Truly Treats"><div class="wide contact-grid">
    <div><p class="eyebrow">Family-run Devon bakery</p><h2>${masked(['Let’s talk','trade supply.'])}</h2>
      <p>For an actual direct account, contact the bakery. For small orders, use the published list of stockists. Confirm product and delivery terms with the supplier.</p></div>
    <address><p>${icon('pin',20)} Units 1–3 Rocklands, Exeter Road, Kingsteignton, Devon, TQ12 3HX</p>
      <a href="tel:+441803416160">01803 416160</a>
      <a class="contact-email" href="mailto:orders@trulytreats.com">orders@trulytreats.com</a>
      <a class="inline-link" href="https://www.trulytreats.com/">Official website ↗</a>
    </address></div></section>`;
}

function connectMaterials(root, signal) {
  const index = root.querySelector('.material-index');
  if (!index) return;
  const gallery = index.closest('.assortment');
  const images = [...gallery.querySelectorAll('.material-stage img')];
  let selected = 0, active = 0, revision = 0;
  index.addEventListener('click', async event => {
    const button = event.target.closest('[data-material]');
    if (!button) return;
    const next = Number(button.dataset.material), requested = ++revision;
    if (selected === next) return;
    const item = materials[next], layer = 1-active, image = images[layer];
    image.src = materialImage(item);
    try { await image.decode(); } catch { return; }
    if (signal.aborted || requested !== revision) return;
    images[active].classList.remove('is-current'); image.classList.add('is-current'); active = layer;
    index.querySelector('[aria-pressed="true"]').setAttribute('aria-pressed','false');
    button.setAttribute('aria-pressed','true');
    gallery.querySelector('.material-caption h3').textContent = item.name;
    gallery.querySelector('.material-caption p').textContent = item.text;
    gallery.querySelector('.material-link').innerHTML = materialLink(item);
    selected = next;
  }, { signal });
}
export function connectPublic() {
  const root = document.querySelector('.public-shell');
  if (!root) return () => {};
  const events = new AbortController(), { signal } = events;
  const reveal = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add('is-revealed'); reveal.unobserve(entry.target);
    }
  }, { rootMargin: '0px 0px -8% 0px' });
  for (const target of root.querySelectorAll('[data-reveal], [data-arrive]')) {
    target.classList.add('motion-target'); reveal.observe(target);
  }
  const nav = root.querySelector('.site-nav');
  const updateHeader = () => nav.classList.toggle('is-scrolled', scrollY > 40);
  addEventListener('scroll', updateHeader, { passive: true, signal }); updateHeader();
  const menu = root.querySelector('#public-menu'), burger = root.querySelector('.public-burger');
  const setMenu = open => { menu.classList.toggle('open', open); burger.setAttribute('aria-expanded', String(open)); };
  burger.addEventListener('click', () => setMenu(!menu.classList.contains('open')), { signal });
  document.addEventListener('click', event => { if (!nav.contains(event.target)) setMenu(false); }, { signal });
  nav.addEventListener('keydown', event => { if (event.key === 'Escape' && menu.classList.contains('open')) { setMenu(false); burger.focus(); } }, { signal });
  connectMaterials(root, signal);
  return () => { events.abort(); reveal.disconnect(); };
}

