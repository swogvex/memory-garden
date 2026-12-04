import { WHITE, pastelSet, type DrawOptions, type HeadDrawer, type Palette } from './common';
import { f, mix } from '../svg';

const PALETTES = pastelSet([
  { dark: '#c8363a', mid: '#ef6f5e', light: '#fdc9a8', edge: '#8c2426' },
  { dark: '#c93d6a', mid: '#ee86a6', light: '#fde0ea', edge: '#8e2448' },
  { dark: '#e08a2a', mid: '#f7c25c', light: '#fff0c4', edge: '#a8641a' },
]);

/** Pétalo de atrás: asoma entre los de delante con la punta más alta. */
const BACK = 'M0 18C-9 10-11-12-7-30C-5-36-2-40 0-43C3-40 5-35 6-29C9-12 7 8 0 18Z';
/** Interior de la copa: la sombra que se ve entre las puntas. */
const INSIDE = 'M-13-28C-8-35 8-35 13-28C8-24-8-24-13-28Z';
/** Pétalo lateral (izquierdo): abraza la copa y abre la punta hacia fuera. */
const SIDE =
  'M1 31C-12 30-23 20-24 3C-25-12-22-25-18-35C-17-37-15-37-14-35C-10-25-6-16-3-6C0 6 2 20 1 31Z';
/** Pétalo delantero: el más grande, con la punta afilada. */
const FRONT =
  'M0 32C-11 31-17 20-17 4C-17-12-12-26-3-38C-1-40 1-40 3-38C12-26 17-12 17 4C17 20 11 31 0 32Z';

/** Degradado vertical: punta clara, cuerpo intenso y base dorada (como el corazón de un tulipán). */
function vertical(o: DrawOptions, key: string, tip: string, body: string, base: string): string {
  o.defs.linear(
    key,
    [
      [0, tip],
      [0.42, body],
      [0.86, base],
      [1, mix(base, '#b39a3a', 0.4)],
    ],
    35,
    0,
    65,
    100,
  );
  return o.defs.ref(key);
}

export const drawTulipan: HeadDrawer = (o) => {
  const p = PALETTES[o.tone % 3] as Palette;
  const t = o.tone % 3;
  const d = o.defs;
  const icon = o.detail === 'icon';
  d.shape('tulipan-back', BACK);
  d.shape('tulipan-side', SIDE);
  d.shape('tulipan-front', FRONT);
  const deep = mix(p.dark, '#3a0d12', 0.3);
  const stroke = `stroke="${p.edge}" stroke-opacity=".42" stroke-width="${icon ? 1.6 : 0.9}" stroke-linejoin="round"`;
  const back = vertical(o, `tulipan-${t}-b`, p.mid, p.dark, deep);
  const side = vertical(o, `tulipan-${t}-s`, mix(p.light, p.mid, 0.25), p.mid, p.dark);
  const front = vertical(
    o,
    `tulipan-${t}-f`,
    mix(p.light, WHITE, 0.2),
    mix(p.mid, p.light, 0.2),
    p.dark,
  );
  const lean = (o.rng() - 0.5) * 8;
  const open = 0.96 + o.rng() * 0.1;

  let body = `<g transform="rotate(${f(lean)})">`;
  body += `<use href="${d.use('tulipan-back')}" transform="translate(-8 0) scale(${f(open)} 1)" fill="${back}" ${stroke}/>`;
  body += `<use href="${d.use('tulipan-back')}" transform="translate(8 0) scale(${f(-open)} 1)" fill="${back}" ${stroke}/>`;
  body += `<path d="${INSIDE}" fill="${deep}" fill-opacity=".55"/>`;
  body += `<use href="${d.use('tulipan-side')}" transform="scale(${f(open)} 1)" fill="${side}" ${stroke}/>`;
  body += `<use href="${d.use('tulipan-side')}" transform="scale(${f(-open)} 1)" fill="${side}" ${stroke}/>`;
  body += `<use href="${d.use('tulipan-front')}" fill="${front}" ${stroke}/>`;
  if (!icon) {
    // Sombra junto al borde del delantero: lo separa de los laterales.
    body += `<path d="M-13 24C-16 12-16-2-14-12M13 24C16 12 16-2 14-12" fill="none" stroke="${deep}" stroke-opacity=".2" stroke-width="2" stroke-linecap="round"/>`;
    // Brillos verticales: el pétalo es satinado.
    body += `<path d="M-7-6C-7-18-4-27-1-33" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="2.2" stroke-linecap="round"/>`;
    body += `<path d="M-10 8C-11 0-11-6-10-10" fill="none" stroke="#fff" stroke-opacity=".4" stroke-width="1.6" stroke-linecap="round"/>`;
    body += `<path d="M-21 4C-22-8-21-19-18-28" fill="none" stroke="#fff" stroke-opacity=".38" stroke-width="1.4" stroke-linecap="round"/>`;
  }
  if (o.detail === 'full') {
    // Vetas finas del pétalo delantero.
    body += `<path d="M0 29C-1 8-1-16 0-35M-5 28C-8 8-8-14-4-30M5 28C8 8 8-14 4-30M-9 25C-12 10-12-6-9-20M9 25C12 10 12-6 9-20" fill="none" stroke="${p.edge}" stroke-opacity=".16" stroke-width=".6" stroke-linecap="round"/>`;
  }
  body += '</g>';
  return { body, radius: 36, attach: { x: 0, y: 30 }, leaf: 'strap' };
};
