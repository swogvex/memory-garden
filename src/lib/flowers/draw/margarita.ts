import {
  pastelSet,
  petalDef,
  petalGradient,
  type DrawOptions,
  type HeadDrawer,
  type Palette,
} from './common';
import { f, mix } from '../svg';
import { jitter } from '../rng';

const PALETTES = pastelSet([
  { dark: '#dcd2b4', mid: '#fdfaf0', light: '#ffffff', edge: '#9c8e6a' },
  { dark: '#e8c4d0', mid: '#fdf0f4', light: '#ffffff', edge: '#a57786' },
  { dark: '#d3c8ec', mid: '#f6f2fd', light: '#ffffff', edge: '#857598' },
]);

/** Pétalo fino y largo, con la punta roma y dos dientecillos. */
const PETAL =
  'M0-8C-3.8-11-5.4-23-5.1-33C-5-38-3.8-41.6-2.4-42.2L-1.2-41.5L0-42.5L1.2-41.5L2.4-42.2C3.8-41.6 5-38 5.1-33C5.4-23 3.8-11 0-8Z';
/** Dos surcos y la mitad izquierda en leve sombra. */
const GROOVES = 'M-1.3-12C-1.6-21-1.6-30-1.3-39M1.3-12C1.6-21 1.6-30 1.3-39';
const FOLD = 'M0-8C-3.8-11-5.4-23-5.1-33C-5-38-3.8-41.6-2.4-42.2L-1.2-41.5C-1.4-30-1-18 0-8Z';

function ring(o: DrawOptions, key: string, n: number, offset: number, scale: number): string {
  let out = '';
  for (let i = 0; i < n; i++) {
    const a = offset + (360 / n) * i + jitter(o.rng, 2.5);
    const k = scale * (1 + jitter(o.rng, 0.06));
    out += `<use href="${o.defs.use(key)}" transform="rotate(${f(a)}) scale(${f(k)})"/>`;
  }
  return out;
}

export const drawMargarita: HeadDrawer = (o) => {
  const p = PALETTES[o.tone % 3] as Palette;
  const t = o.tone % 3;
  const icon = o.detail === 'icon';
  o.defs.shape('margarita-petal', PETAL);
  const back = petalDef(o, `margarita-${t}-back`, {
    shape: 'margarita-petal',
    fill: petalGradient(o, `margarita-${t}-gb`, p.dark, mix(p.mid, p.dark, 0.4), p.mid),
    edge: p.edge,
    edgeOpacity: 0.4,
    edgeWidth: 0.6,
  });
  const front = petalDef(o, `margarita-${t}-front`, {
    shape: 'margarita-petal',
    fill: petalGradient(o, `margarita-${t}-gf`, mix(p.dark, p.mid, 0.2), p.mid, p.light),
    edge: p.edge,
    edgeOpacity: 0.42,
    edgeWidth: 0.6,
    fold: FOLD,
    foldColor: p.dark,
    foldOpacity: 0.35,
    vein: GROOVES,
    veinOpacity: 0.28,
  });
  const n = icon ? 13 : 17 + Math.floor(o.rng() * 3);
  const spin = o.rng() * (360 / n);
  let body = ring(o, back, n, spin + 180 / n, 0.92);
  body += ring(o, front, n, spin, 1);

  // Botón central en cúpula: florecillas tubulares, más oscuras abajo a la derecha.
  o.defs.radial(
    'margarita-core',
    [
      [0, '#fdeb8c'],
      [0.45, '#f4c63c'],
      [0.85, '#de9a1e'],
      [1, '#c07a16'],
    ],
    40,
    36,
    68,
  );
  const r = icon ? 13 : 10.5;
  body += `<circle r="${f(r + 0.8)}" fill="#9c6a1a" fill-opacity=".25"/>`;
  body += `<circle r="${r}" fill="${o.defs.ref('margarita-core')}" stroke="#a46a18" stroke-opacity=".5" stroke-width=".8"/>`;
  if (!icon) {
    let rim = '';
    const m = 26;
    for (let i = 0; i < m; i++) {
      const a = (Math.PI * 2 * i) / m;
      rim += `<circle cx="${f(Math.cos(a) * 9)}" cy="${f(Math.sin(a) * 9)}" r=".9"/>`;
    }
    body += `<g fill="#fbe48a" stroke="#b37a1c" stroke-opacity=".5" stroke-width=".35">${rim}</g>`;
    body += `<path d="M-6-3.5C-4.5-7 0-8 3.8-6.6" fill="none" stroke="#fffbe6" stroke-opacity=".85" stroke-width="1.3" stroke-linecap="round"/>`;
  }
  if (o.detail === 'full') {
    const GOLDEN = Math.PI * (3 - Math.sqrt(5));
    let dots = '';
    for (let i = 1; i <= 34; i++) {
      const d = 7.4 * Math.sqrt(i / 34);
      const a = i * GOLDEN;
      dots += `<circle cx="${f(Math.cos(a) * d)}" cy="${f(Math.sin(a) * d)}" r=".5"/>`;
    }
    body += `<g fill="#8a5414" fill-opacity=".4">${dots}</g>`;
  }
  return { body, radius: 42, attach: { x: 0, y: 30 }, leaf: 'lance' };
};
