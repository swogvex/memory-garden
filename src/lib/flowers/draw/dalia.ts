import {
  WHITE,
  pastelSet,
  petalDef,
  petalGradient,
  shadeCircle,
  type HeadDrawer,
  type Palette,
} from './common';
import { f, mix } from '../svg';

const PALETTES = pastelSet([
  { dark: '#8e2f6e', mid: '#d0659f', light: '#f8cfe3', edge: '#621c4c' },
  { dark: '#5f3a96', mid: '#a17fd6', light: '#e8dcfa', edge: '#43246f' },
  { dark: '#b8343f', mid: '#ea7a6a', light: '#fdd8c8', edge: '#7d1f2a' },
]);

/** Pétalo en cuchara: largo, con la punta redondeada y un poco afilada. */
const PETAL = 'M0 0C-6-4-8-18-6.5-30C-5.5-36-2.5-39.5 0-40C2.5-39.5 5.5-36 6.5-30C8-18 6-4 0 0Z';
/** Hueco de la cuchara (en sombra) y el filo que lo rodea (con luz). */
const HOLLOW =
  'M0-7C-3.4-11-4.4-21-3.6-29C-3-33.5-1.4-35.6 0-35.8C1.4-35.6 3-33.5 3.6-29C4.4-21 3.4-11 0-7Z';
const RIM = 'M-4.6-31.5C-3.4-36.6 3.4-36.6 4.6-31.5';
/** Pétalo interior: corto y redondo, todavía cerrado. */
const BUD = 'M0 0C-7-3-9-15-7-24C-5.5-30-3-32 0-32C3-32 5.5-30 7-24C9-15 7-3 0 0Z';
const BUD_RIM = 'M-5.6-26C-4-31 4-31 5.6-26';

const GOLDEN = 137.508;

export const drawDalia: HeadDrawer = (o) => {
  const p = PALETTES[o.tone % 3] as Palette;
  const t = o.tone % 3;
  const icon = o.detail === 'icon';
  o.defs.shape('dalia-petal', PETAL);
  o.defs.shape('dalia-bud', BUD);
  const deep = mix(p.dark, '#2a0a24', 0.3);

  // Cuatro bandas de color, de fuera (clara) a dentro (intensa).
  const bands = [0, 1, 2, 3].map((k) => {
    const inner = k === 3;
    return petalDef(o, `dalia-${t}-b${k}`, {
      shape: inner ? 'dalia-bud' : 'dalia-petal',
      fill: petalGradient(
        o,
        `dalia-${t}-g${k}`,
        mix(p.dark, deep, k * 0.15),
        mix(p.mid, p.dark, k * 0.18),
        mix(p.light, WHITE, 0.3 - k * 0.07),
      ),
      edge: p.edge,
      edgeOpacity: 0.4,
      edgeWidth: 0.7,
      fold: inner ? undefined : HOLLOW,
      foldColor: deep,
      foldOpacity: 0.16,
      shine: inner ? BUD_RIM : RIM,
      shineOpacity: 0.8,
    });
  });

  // Espiral de Fibonacci: cada pétalo, girado el ángulo áureo y algo menor que el anterior.
  const n = icon ? 26 : o.detail === 'lite' ? 54 : 72;
  const spin = o.rng() * 360;
  let body = '';
  for (let i = n - 1; i >= 0; i--) {
    const u = Math.sqrt((i + 1) / n); // 1 = borde, ~0 = centro
    const band = u > 0.8 ? 0 : u > 0.6 ? 1 : u > 0.38 ? 2 : 3;
    const k = 0.16 + 0.84 * u + (o.rng() - 0.5) * 0.04;
    const a = spin + i * GOLDEN;
    body += `<use href="${o.defs.use(bands[band] as string)}" transform="rotate(${f(a)}) scale(${f(k)})"/>`;
    if (i === Math.round(n * 0.5)) body += shadeCircle(o, 'dalia', 30, deep, 0.25);
  }
  o.defs.radial(
    `dalia-${t}-eye`,
    [
      [0, mix(p.mid, '#fff3c8', 0.4)],
      [1, deep],
    ],
    45,
    40,
    70,
  );
  body += `<circle r="${icon ? 4 : 3.4}" fill="${o.defs.ref(`dalia-${t}-eye`)}"/>`;
  return { body, radius: 40, attach: { x: 0, y: 34 }, leaf: 'lance' };
};
