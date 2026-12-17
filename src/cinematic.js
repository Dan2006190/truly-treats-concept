import { link } from './ui.js';

export function cinematicHero() {
  return `<section class="cinematic bakery-hero" aria-labelledby="cinematic-title">
    <div class="cinematic-scene" aria-hidden="true">
      <img class="bakery-hero-photo" src="./assets/hero/bakery-hero.webp" alt="" fetchpriority="high" width="1600" height="900">
      <div class="bakery-hero-tone"></div>
    </div>
    <div class="wide bakery-hero-content" data-reveal>
      <p class="cinematic-eyebrow">TRULY TREATS · HANDMADE IN DEVON</p>
      <h1 id="cinematic-title">Handmade.<br>Ready to serve.</h1>
      <p class="bakery-hero-lead">Handmade cakes, traybakes and scones, frozen from fresh for cafés, coffee shops and foodservice. Plan your next wholesale order.</p>
      <div class="actions">
        ${link('business/catalog','Start a trade order','primary','arrow')}
        ${link('catalog','Explore our treats','secondary','arrow')}
      </div>
      <p class="bakery-hero-note">Independent commercial concept by WEST DIGITAL</p>
    </div>
  </section>`;
}
export function connectHero() {
  return () => {};
}
