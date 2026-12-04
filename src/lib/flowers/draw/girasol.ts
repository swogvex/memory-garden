import {
  WHITE,
  pastelSet,
  petalDef,
  petalGradient,
  speckles,
  type DrawOptions,
  type HeadDrawer,
  type Palette,
} from './common';
import { f, mix } from '../svg';
import { jitter } from '../rng';

const PALETTES = pastelSet([
  { dark: '#d98a12', mid: '#f6c234', light: '#ffeb9a', edge: '#a0620e' },
  { dark: '#c96a10', mid: '#f0a42a', light: '#fdd98a', edge: '#8e4a0c' },
  { dark: '#e0a524', mid: '#fad65a', light: '#fff5c2', edge: '#a8801a' },
]);

/** Pétalo largo, algo asimétrico, con la punta afilada. */
const PETAL = 'M0-15C-5-19-8-28-6-38C-5-44-2-48 1-51C3-47 6-41 6-35C7-26 5-19 0-15Z';
/** Mitad en sombra a lo largo del pliegue central. */
const FOLD = 'M0-15C-5-19-8-28-6-38C-5-44-2-48 1-51C0-40-0.5-27 0-15Z';
const LIGHT = 'M1-18C4-24 5-31 4.5-38C4-43 2.5-46 1-49C1.5-38 1.5-27 1-18Z';
const VEIN = 'M0.3-18C0.2-28 0.4-39 0.8-48';

/** Anillo de `n` pétalos con longitudes y giros algo distintos: un girasol nunca es perfecto. */
function ring(o: DrawOptions, key: string, n: number, offset: number, scale: number): string {
  let out = '';
  for (let i = 0; i < n; i++) {
    const a = offset + (360 / n) * i + jitter(o.rng, 3.5);
    const k = scale * (1 + jitter(o.rng, 0.07));
    out += `<use href="${o.defs.use(key)}" transform="rotate(${f(a)}) scale(${f(k * (1 + jitter(o.rng, 0.06)))} ${f(k)})"/>`;
  }
  return out;
}

export const drawGirasol: HeadDrawer = (o) => {
  const p = PALETTES[o.tone % 3] as Palette;
  const t = o.tone % 3;
  const icon = o.detail === 'icon';
  o.defs.shape('girasol-petal', PETAL);
  const style = (k: number) =>
    petalDef(o, `girasol-${t}-${k}`, {
      shape: 'girasol-petal',
      fill: petalGradient(
        o,
        `girasol-${t}-g${k}`,
        mix(p.dark, p.edge, 0.25 - k * 0.2),
        mix(p.mid, p.dark, 0.3 - k * 0.25),
        mix(p.light, WHITE, 0.1 * k),
      ),
      edge: p.edge,
      edgeOpacity: 0.45,
      edgeWidth: 0.7,
      fold: FOLD,
      foldColor: p.edge,
      foldOpacity: 0.2,
      light: LIGHT,
      lightOpacity: 0.28,
      vein: VEIN,
      veinOpacity: 0.3,
    });
  const back = style(0);
  const front = style(1);
  const n = icon ? 15 : 22;
  const spin = o.rng() * (360 / n);
  let body = ring(o, back, n, spin + 180 / n, 0.9);
  body += ring(o, front, n, spin, 1);

  // Disco: anillo de florecillas, semillas en espiral de Fibonacci y un centro más oscuro.
  o.defs.radial(
    'girasol-disc',
    [
      [0, '#3c2a12'],
      [0.5, '#5a3716'],
      [0.82, '#7b4b1c'],
      [1, '#94602a'],
    ],
    46,
    44,
    58,
  );
  body += `<circle r="20" fill="#7a4a16"/>`;
  if (!icon) {
    o.defs.shape(
      'girasol-floret',
      'M0-20.6C-1.2-19.4-1.6-18-1.3-16.6L1.3-16.6C1.6-18 1.2-19.4 0-20.6Z',
    );
    let florets = '';
    const m = 36;
    for (let i = 0; i < m; i++) {
      florets += `<use href="${o.defs.use('girasol-floret')}" transform="rotate(${f((360 / m) * i + (i % 2) * 4)})"/>`;
    }
    body += `<g fill="#e8a93a" stroke="#8a5514" stroke-opacity=".45" stroke-width=".4">${florets}</g>`;
  }
  body += `<circle r="${icon ? 19 : 16.8}" fill="${o.defs.ref('girasol-disc')}" stroke="#3b2410" stroke-opacity=".5" stroke-width=".8"/>`;
  if (icon) {
    body += `<circle r="8" fill="#24170a" fill-opacity=".5"/>`;
  } else if (o.detail === 'lite') {
    body += `<circle r="12" fill="none" stroke="#b98444" stroke-opacity=".5" stroke-width="1.6" stroke-dasharray="1.2 1.8"/>`;
    body += `<circle r="7.5" fill="none" stroke="#b98444" stroke-opacity=".35" stroke-width="1.4" stroke-dasharray="1 1.8"/>`;
  } else {
    const GOLDEN = Math.PI * (3 - Math.sqrt(5));
    let seeds = '';
    const total = 96;
    for (let i = 6; i <= total; i++) {
      const u = i / total;
      const d = 15.2 * Math.sqrt(u);
      const a = i * GOLDEN;
      seeds += `<circle cx="${f(Math.cos(a) * d)}" cy="${f(Math.sin(a) * d)}" r="${f(0.45 + u * 0.55)}"/>`;
    }
    body += `<g fill="#d2a05a" fill-opacity=".6">${seeds}</g>`;
    body += `<circle r="4.2" fill="#2e2a14" fill-opacity=".55"/>`;
  }
  if (!icon) {
    body += `<path d="M-12-8C-8-14-1-15.5 4-14" fill="none" stroke="#fff" stroke-opacity=".2" stroke-width="2.4" stroke-linecap="round"/>`;
  }
  body += speckles(o, 10, 44, p.edge);
  return { body, radius: 48, attach: { x: 0, y: 40 }, leaf: 'broad' };
};
