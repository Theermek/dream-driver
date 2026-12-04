import './ui.css';
import type { InputState } from '../logic/types';
import type { CreateUi, GarageView, HudState, ResultsView } from './contract';

type Outcome = ResultsView['outcome'];

const SVG_OPEN = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"';
const ICONS = {
  drop: `${SVG_OPEN} stroke-width="2.4"><path d="M12 3 C12 3 5 11 5 15 a7 7 0 0 0 14 0 C19 11 12 3 12 3 Z"/></svg>`,
  flag: `${SVG_OPEN} stroke-width="2.4"><path d="M5 21 V4"/><path d="M5 4 L19 8 L5 12"/></svg>`,
  noFuel: `${SVG_OPEN} stroke-width="2.4"><path d="M12 3 C12 3 5 11 5 15 a7 7 0 0 0 14 0 C19 11 12 3 12 3 Z"/><path d="M4 4 L20 20"/></svg>`,
  flip: `${SVG_OPEN} stroke-width="2.4"><path d="M20 12 a8 8 0 1 1 -3 -6.2"/><path d="M20 4 V8 H16"/></svg>`,
  tank: `${SVG_OPEN} stroke-width="2.2" width="28" height="28"><rect x="4" y="4" width="11" height="16" rx="2"/><path d="M4 10 H15"/><path d="M15 8 L19 11 V17 a1.5 1.5 0 0 0 3 0 V9"/></svg>`,
  arrow: `${SVG_OPEN} stroke-width="2.4"><path d="M5 12 H19"/><path d="M13 6 L19 12 L13 18"/></svg>`,
  left: `${SVG_OPEN} stroke-width="2.6" width="30" height="30"><path d="M15 6 L9 12 L15 18"/></svg>`,
  right: `${SVG_OPEN} stroke-width="2.6" width="30" height="30"><path d="M9 6 L15 12 L9 18"/></svg>`,
};

const OUTCOMES: Record<Outcome, { title: string; sub: string; icon: string }> = {
  finish: { title: 'Финиш!', sub: 'Ты доехал до флага', icon: ICONS.flag },
  fuel: { title: 'Топливо кончилось', sub: 'Машина заглохла посреди холмов', icon: ICONS.noFuel },
  flip: { title: 'Перевернулся', sub: 'Машина легла на крышу', icon: ICONS.flip },
};

/** Число с пробелом-разделителем тысяч (неразрывным). */
function fmt(n: number): string {
  return Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

function clampPct(v: number): number {
  return Math.max(0, Math.min(100, Number.isFinite(v) ? v : 0));
}

function html(tag: string, cls: string, inner = ''): HTMLElement {
  const el = document.createElement(tag);
  el.className = cls;
  el.innerHTML = inner;
  return el;
}

export const createUi: CreateUi = (root) => {
  const wrap = html('div', 'dd-ui');
  wrap.style.pointerEvents = 'none';
  wrap.addEventListener('contextmenu', (e) => e.preventDefault());
  root.appendChild(wrap);

  const mkScreen = (cls = ''): HTMLElement => {
    const el = html('div', `dd-screen ${cls}`.trim());
    el.hidden = true;
    wrap.appendChild(el);
    return el;
  };
  const menuEl = mkScreen();
  const hudEl = mkScreen();
  const resultsEl = mkScreen('dd-scrim');
  const garageEl = mkScreen('dd-scrim');
  const rotateEl = mkScreen('dd-rotate');
  rotateEl.innerHTML = `<svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="var(--c-accent)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="7" y="2" width="10" height="20" rx="2"/><path d="M11 18 H13"/></svg><p>Поверни телефон горизонтально</p>`;

  const screens = [menuEl, hudEl, resultsEl, garageEl];
  const isTouch = (): boolean => window.matchMedia('(pointer: coarse)').matches;

  // ---- ввод
  const listeners = new Set<(i: InputState) => void>();
  const pressed = { gas: new Set<number>(), brake: new Set<number>() };
  let lastSent: InputState = { gas: false, brake: false };
  const emit = (): void => {
    lastSent = { gas: pressed.gas.size > 0, brake: pressed.brake.size > 0 };
    for (const cb of [...listeners]) cb({ ...lastSent });
  };
  const bindPedal = (btn: HTMLElement, key: 'gas' | 'brake'): void => {
    const set = pressed[key];
    const release = (e: PointerEvent): void => {
      e.preventDefault();
      if (set.delete(e.pointerId)) {
        btn.classList.toggle('pressed', set.size > 0);
        emit();
      }
    };
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      try { btn.setPointerCapture(e.pointerId); } catch { /* ignore */ }
      set.add(e.pointerId);
      btn.classList.add('pressed');
      emit();
    });
    btn.addEventListener('pointerup', release);
    btn.addEventListener('pointercancel', release);
    btn.addEventListener('pointerleave', release);
    btn.addEventListener('lostpointercapture', release);
    btn.addEventListener('contextmenu', (e) => e.preventDefault());
    btn.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
  };

  // ---- HUD (DOM создаётся один раз)
  hudEl.innerHTML = `
    <div class="dd-hud-top">
      <div class="dd-panel dd-fuel" data-r="fuel">
        <div class="dd-fuel-row"><span class="dd-fuel-label">${ICONS.drop.replace('width="24" height="24"', 'width="14" height="14"')}Топливо</span><span class="dd-fuel-pct" data-r="pct"></span></div>
        <div class="dd-track"><div data-r="fuelBar"></div></div>
      </div>
      <div class="dd-panel dd-dist">
        <div class="dd-dist-num"><span class="dd-dist-val" data-r="dist"></span><span class="dd-dist-unit">м</span><span class="dd-dist-unit-phone">м · до финиша <span data-r="leftPhone"></span> м</span></div>
        <div class="dd-prog"><div class="dd-prog-fill" data-r="progFill"></div><div class="dd-prog-dot" data-r="progDot"></div><span class="dd-prog-flag">${ICONS.flag.replace('width="24" height="24"', 'width="14" height="14"')}</span></div>
        <div class="dd-dist-meta"><span>Старт</span><span>до финиша <span data-r="left"></span> м</span><span>${ICONS.flag.replace('width="24" height="24"', 'width="14" height="14"')}<span data-r="total"></span> м</span></div>
      </div>
      <div class="dd-coins-wrap"><div class="dd-pill dd-coins"><span class="dd-coin" aria-hidden="true"></span><span class="dd-coins-val" data-r="coins"></span></div></div>
    </div>
    <p class="dd-hud-hint" data-r="hint">→ или D — газ  ·  ← или A — тормоз  ·  R — заново</p>
    <button type="button" class="dd-btn dd-pedal dd-pedal-brake" data-r="brake" aria-label="Тормоз">${ICONS.left}Тормоз</button>
    <button type="button" class="dd-btn dd-pedal dd-pedal-gas" data-r="gas" aria-label="Газ">${ICONS.right}Газ</button>`;
  const h = (k: string): HTMLElement => hudEl.querySelector(`[data-r="${k}"]`) as HTMLElement;
  const hud = {
    fuel: h('fuel'), pct: h('pct'), fuelBar: h('fuelBar'), dist: h('dist'), left: h('left'), leftPhone: h('leftPhone'),
    total: h('total'), progFill: h('progFill'), progDot: h('progDot'), coins: h('coins'),
    hint: h('hint'), brake: h('brake'), gas: h('gas'),
  };
  bindPedal(hud.brake, 'brake');
  bindPedal(hud.gas, 'gas');

  const renderHud = (s: HudState): void => {
    const fuel = clampPct(s.fuelPercent);
    hud.fuel.classList.toggle('low', s.lowFuel);
    hud.pct.textContent = `${Math.round(fuel)}%`;
    hud.fuelBar.style.width = `${fuel}%`;
    const total = Math.max(0, s.trackLengthM);
    const pct = total > 0 ? clampPct((s.distanceM / total) * 100) : 0;
    const left = fmt(Math.max(0, total - s.distanceM));
    hud.dist.textContent = fmt(s.distanceM);
    hud.left.textContent = left;
    hud.leftPhone.textContent = left;
    hud.total.textContent = fmt(total);
    hud.progFill.style.width = `${pct}%`;
    hud.progDot.style.left = `${pct}%`;
    hud.coins.textContent = fmt(s.coins);
  };

  const releaseAll = (): void => {
    pressed.gas.clear();
    pressed.brake.clear();
    hud.gas.classList.remove('pressed');
    hud.brake.classList.remove('pressed');
    emit();
  };

  const hideScreens = (): void => {
    if (!hudEl.hidden) releaseAll();
    for (const s of screens) s.hidden = true;
  };
  const open = (el: HTMLElement): void => {
    hideScreens();
    el.hidden = false;
  };
  // Одиночный обработчик на кнопку: перерисовка заменяет DOM, утечек нет.
  const btn = (cls: string, text: string, onClick: () => void): HTMLButtonElement => {
    const b = html('button', cls, text) as HTMLButtonElement;
    b.type = 'button';
    b.addEventListener('click', onClick);
    return b;
  };

  return {
    showMenu(view, handlers) {
      open(menuEl);
      menuEl.replaceChildren();
      const center = html('div', 'dd-menu-center');
      center.append(
        html('p', 'dd-menu-sub', 'ночная гонка на выживание'),
        html('h1', 'dd-menu-title', 'Dream-driver'),
        html('div', 'dd-pill dd-menu-record', `<span>Рекорд дистанции</span><span>${fmt(view.bestDistanceM)} м</span>`),
        btn('dd-btn dd-btn-accent dd-menu-start', 'Старт', handlers.onStart),
      );
      if (!isTouch()) center.append(html('p', 'dd-menu-hint', 'Пробел или Enter — начать заезд'));
      menuEl.append(center, btn('dd-menu-reset', 'Сбросить прогресс', handlers.onReset));
    },

    showHud(state) {
      open(hudEl);
      const touch = isTouch();
      hud.brake.hidden = !touch;
      hud.gas.hidden = !touch;
      hud.hint.hidden = touch;
      renderHud(state);
    },

    updateHud(state) {
      if (hudEl.hidden) return;
      renderHud(state);
    },

    showResults(view: ResultsView, handlers) {
      open(resultsEl);
      resultsEl.replaceChildren();
      const o = OUTCOMES[view.outcome];
      const card = html('div', `dd-res-card ${view.outcome}`);
      const head = html('div', 'dd-res-head',
        `<div class="dd-res-icon">${o.icon}</div><div class="dd-res-head-text"><h1 class="dd-res-title">${o.title}</h1><p class="dd-res-sub">${o.sub}</p></div>`);
      const dist = html('div', 'dd-res-dist',
        `<span class="dd-cap">Дистанция</span><span class="dd-res-dist-val">${fmt(view.distanceM)} м</span>` +
        (view.isRecord
          ? '<span class="dd-badge">Новый рекорд!</span>'
          : `<span class="dd-res-best">Рекорд: ${fmt(view.bestDistanceM)} м</span>`));
      const r = view.reward;
      const reward = html('div', 'dd-res-reward',
        `<div class="dd-row"><span>За дистанцию · ${fmt(view.distanceM)} м</span><span>+${fmt(r.distance)}</span></div>` +
        (r.finishBonus > 0 ? `<div class="dd-row bonus"><span>Бонус за финиш</span><span>+${fmt(r.finishBonus)}</span></div>` : '') +
        `<div class="dd-hr"></div><div class="dd-total"><span>Награда</span><span><span class="dd-coin" aria-hidden="true"></span>+${fmt(r.total)}</span></div>`);
      const btns = html('div', 'dd-res-btns');
      btns.append(
        btn('dd-btn dd-btn-ghost', 'В гараж', handlers.onGarage),
        btn('dd-btn dd-btn-accent', 'Ещё раз', handlers.onRetry),
      );
      const left = html('div', 'dd-res-left');
      left.append(head, dist);
      const right = html('div', 'dd-res-right');
      right.append(reward, btns);
      card.append(left, right);
      resultsEl.append(card);
    },

    showGarage(view: GarageView, handlers) {
      open(garageEl);
      garageEl.replaceChildren();
      const top = html('div', 'dd-gar-top',
        `<h1 class="dd-gar-title">Гараж</h1><div class="dd-pill dd-gar-coins"><span class="dd-coin" aria-hidden="true"></span><span class="dd-coins-val">${fmt(view.coins)}</span></div>`);
      const race = btn('dd-btn dd-btn-accent dd-gar-race', `В заезд${ICONS.arrow}`, handlers.onRace);

      const card = html('section', 'dd-gar-card');
      const segs = Array.from({ length: view.maxLevel }, (_, i) => `<div class="${i < view.level ? 'on' : ''}"></div>`).join('');
      card.innerHTML =
        `<div class="dd-gar-head"><div class="dd-gar-icon">${ICONS.tank}</div><div class="dd-gar-name"><h2>Бак</h2><span>Больше топлива — дальше заезд</span></div><span class="dd-gar-level-phone">Уровень ${view.level} из ${view.maxLevel}</span></div>` +
        `<div class="dd-gar-level"><div class="dd-gar-level-row"><span>Уровень</span><span>${view.level} из ${view.maxLevel}</span></div><div class="dd-segs" style="grid-template-columns: repeat(${view.maxLevel}, minmax(0, 1fr))">${segs}</div></div>`;
      if (view.nextCapacityL === null) {
        card.append(html('div', 'dd-gar-max', 'Максимальный уровень'));
      } else {
        card.append(html('div', 'dd-gar-cmp',
          `<div><small>Сейчас</small><b>${fmt(view.currentCapacityL)} л</b></div>${ICONS.arrow}<div><small>Уровень ${view.level + 1}</small><b>${fmt(view.nextCapacityL)} л</b></div>`));
        const buy = html('div', 'dd-gar-buy');
        const b = btn(`dd-btn ${view.canBuy ? 'dd-btn-mint' : ''}`, `Купить<span class="dd-price"><i></i>${view.price === null ? '' : fmt(view.price)}</span>`, handlers.onBuy);
        b.disabled = !view.canBuy;
        buy.append(b);
        if (!view.canBuy) buy.append(html('span', 'dd-short', `Не хватает ${fmt(view.shortfall)} монет`));
        card.append(buy);
      }
      garageEl.append(top, card, race);
    },

    setRotateHint(visible) {
      rotateEl.hidden = !visible;
    },

    onInput(cb) {
      listeners.add(cb);
      return () => { listeners.delete(cb); };
    },

    hideAll() {
      hideScreens();
    },
  };
};
