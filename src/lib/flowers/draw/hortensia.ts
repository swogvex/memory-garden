import { WHITE, soft, type DrawOptions, type HeadDrawer } from './common';
import { f, mix } from '../svg';
import { jitter } from '../rng';

/** Cuatro colores por tono: la mezcla de azules, rosas y lilas de una hortensia real. */
const COLORS: readonly (readonly string[])[] = [
  ['#7c9fe0', '#9cb4f2', '#a996dc', '#c3d3f8'],
  ['#e5809f', '#f2a8c0', '#cf93d0', '#f8cadb'],
  ['#a98bd6', '#c2a9ee', '#8ea6ea', '#ddcdf7'],
];

/** Pétalo ovalado de una florecilla, con la punta apenas marcada (cuatro forman una flor de cruz). */
const PETAL =
  'M0 0C-4-1-6.8-4.6-6-8.4C-5.2-11.4-2.2-12.6 0-13.2C2.2-12.6 5.2-11.4 6-8.4C6.8-4.6 4-1 0 0Z';

function floret(o: DrawOptions, variant: number): string {
  const color = soft((COLORS[o.tone % 3] as readonly string[])[variant] as string, 0.06);
  const key = `hortensia-${o.tone % 3}-${variant}`;
  o.defs.radial(`${key}-g`, [
    [0, mix(color, '#2f3470', 0.35)],
    [0.5, color],
    [1, mix(color, WHITE, 0.55)],
  ]);
  const edge = mix(color, '#2f3470', 0.5);
  let inner = '';
  for (let i = 0; i < 4; i++) {
    inner += `<use href="${o.defs.use('hortensia-petal')}" transform="rotate(${i * 90 + 45})" fill="${o.defs.ref(`${key}-g`)}" stroke="${edge}" stroke-opacity=".42" stroke-width=".6"/>`;
  }
  if (o.detail !== 'icon') {
    inner += `<path d="M0-2.5L0-10M-2.5 0L-10 0M0 2.5L0 10M2.5 0L10 0" transform="rotate(45)" stroke="#fff" stroke-opacity=".35" stroke-width=".6" stroke-linecap="round"/>`;
  }
  inner += `<circle r="1.6" fill="${mix(color, '#2f3470', 0.45)}"/><circle r=".75" fill="#fff8dc"/>`;
  o.defs.group(key, inner);
  return key;
}

export const drawHortensia: HeadDrawer = (o) => {
  o.defs.shape('hortensia-petal', PETAL);
  const t = o.tone % 3;
  const keys = [0, 1, 2, 3].map((v) => floret(o, v));
  // Cúpula: más clara arriba a la izquierda y en sombra abajo; da volumen a la bola.
  const dome = soft((['#8f9fe0', '#d98fb2', '#a996dc'] as const)[t] as string, 0.08);
  o.defs.radial(
    `hortensia-dome-${t}`,
    [
      [0, mix(dome, WHITE, 0.25)],
      [0.6, dome],
      [1, mix(dome, '#363e80', 0.6)],
    ],
    38,
    32,
    72,
  );
  let body = `<circle r="35" fill="${o.defs.ref(`hortensia-dome-${t}`)}"/>`;
  const N = o.detail === 'icon' ? 14 : o.detail === 'lite' ? 40 : 58;
  const R = 33.5;
  const GOLDEN = Math.PI * (3 - Math.sqrt(5));
  const spin = o.rng() * Math.PI * 2;
  const items: { x: number; y: number; k: number; a: number; v: string; d: number }[] = [];
  for (let i = 0; i < N; i++) {
    const d = R * Math.sqrt((i + 0.5) / N);
    const a = spin + i * GOLDEN;
    // Las del borde, algo menores (la bola se curva); en miniatura, más grandes para leerse.
    const k =
      (0.92 - 0.24 * (d / R)) * (o.detail === 'icon' ? 1.85 : o.detail === 'lite' ? 1.12 : 1);
    items.push({
      x: Math.cos(a) * d + jitter(o.rng, 0.6),
      y: Math.sin(a) * d + jitter(o.rng, 0.6),
      k,
      a: o.rng() * 90,
      v: keys[Math.floor(o.rng() * 4)] as string,
      d,
    });
  }
  // De fuera hacia dentro: las del centro quedan delante, como en una cúpula.
  items.sort((a, b) => b.d - a.d);
  for (const it of items) {
    body += `<use href="${o.defs.use(it.v)}" transform="translate(${f(it.x)} ${f(it.y)}) rotate(${f(it.a)}) scale(${f(it.k)})"/>`;
  }
  if (o.detail !== 'icon') {
    o.defs.radial(
      'hortensia-shade',
      [
        [0.55, '#2f3470', 0],
        [1, '#2f3470', 0.22],
      ],
      58,
      62,
      55,
    );
    body += `<circle r="37" fill="${o.defs.ref('hortensia-shade')}"/>`;
    body += `<ellipse cx="-12" cy="-15" rx="13" ry="7.5" transform="rotate(-32 -12 -15)" fill="#fff" fill-opacity=".16"/>`;
  }
  return { body, radius: 40, attach: { x: 0, y: 36 }, leaf: 'broad' };
};
