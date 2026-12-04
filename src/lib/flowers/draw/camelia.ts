import {
  WHITE,
  pastelSet,
  petalDef,
  petalGradient,
  petalRing,
  shadeCircle,
  type HeadDrawer,
  type Palette,
} from './common';
import { f, mix } from '../svg';

const PALETTES = pastelSet([
  { dark: '#d9718f', mid: '#f3aabd', light: '#fff0f4', edge: '#a24866' },
  { dark: '#e6b3c1', mid: '#fbe4ea', light: '#ffffff', edge: '#b5788b' },
  { dark: '#b8283f', mid: '#e0566b', light: '#fbc6cc', edge: '#7c1428' },
]);

/** Pétalo casi redondo, ancho y plano, con una muesca muy suave en el borde. */
const PETAL =
  'M0 0C-17 0-29-12-28-26C-27-36-18-42-8-41C-4-41-2-39 0-38C2-39 4-41 8-41C18-42 27-36 28-26C29-12 17 0 0 0Z';
/** Vetas finas que irradian desde la base. */
const VEINS =
  'M0-3C0-15 0-26 0-35M-3-4C-8-14-11-24-14-32M3-4C8-14 11-24 14-32M-6-4C-13-12-18-20-22-27M6-4C13-12 18-20 22-27';
/** Borde superior iluminado y zona interior en sombra (el pétalo hace cuenco). */
const SHINE = 'M-24-31C-19-38-12-40-6-39';
const CUP = 'M0 0C-12-1-20-9-20-18C-14-12-6-10 0-10C6-10 14-12 20-18C20-9 12-1 0 0Z';

export const drawCamelia: HeadDrawer = (o) => {
  const p = PALETTES[o.tone % 3] as Palette;
  const t = o.tone % 3;
  const icon = o.detail === 'icon';
  o.defs.shape('camelia-petal', PETAL);
  const keys = [0, 1, 2].map((k) =>
    petalDef(o, `camelia-${t}-p${k}`, {
      shape: 'camelia-petal',
      fill: petalGradient(
        o,
        `camelia-${t}-g${k}`,
        mix(p.dark, p.edge, 0.1 + k * 0.1),
        mix(p.mid, p.dark, 0.1 + k * 0.15),
        mix(p.light, WHITE, 0.3),
      ),
      edge: p.edge,
      edgeOpacity: 0.4,
      edgeWidth: 0.8,
      fold: CUP,
      foldColor: p.edge,
      foldOpacity: 0.14,
      vein: VEINS,
      veinColor: p.edge,
      veinOpacity: 0.2,
      shine: SHINE,
      shineOpacity: 0.85,
    }),
  );

  const spin = o.rng() * 51;
  const deep = mix(p.edge, '#4a1020', 0.35);
  let body = petalRing(o, keys[0] as string, 7, spin, 1, 2);
  body += shadeCircle(o, 'camelia', 28, deep, 0.3);
  body += petalRing(o, keys[1] as string, 7, spin + 25.7, 0.74, 2.5);
  body += shadeCircle(o, 'camelia', 20, deep, 0.32);
  body += petalRing(o, keys[2] as string, 6, spin + 12, 0.5, 3);

  // Ramillete de estambres: base crema, filamentos y anteras doradas en corona.
  o.defs.radial(
    'camelia-boss',
    [
      [0, '#fff7da'],
      [0.6, '#f7dc8c'],
      [1, '#e2b04a'],
    ],
    42,
    38,
    70,
  );
  body += `<circle r="${icon ? 8.5 : 9.5}" fill="${o.defs.ref('camelia-boss')}" stroke="#b9862e" stroke-opacity=".45" stroke-width=".7"/>`;
  const n = icon ? 8 : o.detail === 'lite' ? 16 : 26;
  let filaments = '';
  let anthers = '';
  for (let i = 0; i < n; i++) {
    const a = (Math.PI * 2 * i) / n + o.rng() * 0.2;
    const d = (icon ? 6.5 : 6.2) + o.rng() * 3.4;
    const x = Math.sin(a) * d;
    const y = -Math.cos(a) * d;
    if (!icon) filaments += `M${f(x * 0.25)} ${f(y * 0.25)}L${f(x)} ${f(y)}`;
    const r = icon ? 1.9 : 1.1 + o.rng() * 0.6;
    anthers += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${i % 3 ? '#e9a92f' : '#f7d266'}"/>`;
  }
  if (filaments) {
    body += `<path d="${filaments}" stroke="#fbeec0" stroke-width=".7" stroke-linecap="round"/>`;
  }
  body += `<g stroke="#a46d1c" stroke-opacity=".4" stroke-width=".4">${anthers}</g>`;
  if (!icon) {
    body += `<circle cx="-1.6" cy="-1.8" r="2.2" fill="#fffbe9" fill-opacity=".8"/>`;
  }
  return { body, radius: 37, attach: { x: 0, y: 30 }, leaf: 'lance' };
};
