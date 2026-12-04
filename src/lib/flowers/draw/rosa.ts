import {
  WHITE,
  pastelSet,
  petalDef,
  petalGradient,
  petalRing,
  polar,
  shadeCircle,
  speckles,
  type HeadDrawer,
  type Palette,
} from './common';
import { f, mix } from '../svg';

const PALETTES = pastelSet([
  { dark: '#a8324f', mid: '#dd6f8c', light: '#fcd7e0', edge: '#74203a' },
  { dark: '#b8434a', mid: '#e88a85', light: '#fde0d6', edge: '#7e2a30' },
  { dark: '#c0587a', mid: '#efa0b6', light: '#fff1f4', edge: '#8c3a56' },
]);

/** Pétalo exterior: ancho, con el borde vuelto hacia fuera que forma una punta suave en el centro. */
const PETAL =
  'M0 0C-14-2-25-12-26-25C-27-34-21-40-13-41C-8-42-3-42 0-45C3-42 8-42 13-41C21-40 27-34 26-25C25-12 14-2 0 0Z';
/** Filo enrollado (luz) y la sombra que deja debajo. */
const ROLL = 'M-24-30C-21-37-15-39-9-40C-5-40-2-41 0-43C2-41 5-40 9-40C15-39 21-37 24-30';
const UNDER = 'M-25-27C-17-35-6-37 0-41C6-37 17-35 25-27C17-31 7-32 0-35.5C-7-32-17-31-25-27Z';
const VEINS = 'M0-4C-1-15-1-26 0-35M-4-5C-10-14-14-22-17-29M4-5C10-14 14-22 17-29';
/** Pétalo interior en copa: más ancho que alto, abraza el centro. */
const CUP =
  'M0 0C-13-1-21-9-21-18C-21-25-14-29-7-29C-4-30-1-30 0-31C1-30 4-30 7-29C14-29 21-25 21-18C21-9 13-1 0 0Z';
const CUP_ROLL = 'M-19-22C-16-27-10-28-5-28C-2-29 2-29 5-28C10-28 16-27 19-22';

/** Media luna de un pétalo enrollado del corazón: arco exterior y curva interior más cerrada. */
function wrap(r: number, from: number, span: number): string {
  const to = from + span;
  return `M${polar(r, from)}A${f(r)} ${f(r)} 0 1 1 ${polar(r, to)}A${f(r * 0.8)} ${f(r * 0.8)} 0 1 0 ${polar(r, from)}Z`;
}

export const drawRosa: HeadDrawer = (o) => {
  const p = PALETTES[o.tone % 3] as Palette;
  const t = o.tone % 3;
  const icon = o.detail === 'icon';
  o.defs.shape('rosa-petal', PETAL);
  o.defs.shape('rosa-cup', CUP);
  const deep = mix(p.dark, '#4a1426', 0.3);

  const ring = (k: number, shape: string) =>
    petalDef(o, `rosa-${t}-p${k}`, {
      shape,
      fill: petalGradient(
        o,
        `rosa-${t}-g${k}`,
        mix(p.dark, deep, k * 0.12),
        mix(p.mid, p.dark, k * 0.14),
        mix(p.light, WHITE, 0.35 - k * 0.1),
      ),
      edge: p.edge,
      edgeOpacity: 0.42,
      edgeWidth: 0.8,
      ...(shape === 'rosa-petal' ? { fold: UNDER, vein: VEINS } : {}),
      foldColor: deep,
      foldOpacity: 0.2,
      veinColor: p.dark,
      shine: shape === 'rosa-petal' ? ROLL : CUP_ROLL,
      shineOpacity: 0.75,
    });
  const outer = ring(0, 'rosa-petal');
  const second = ring(1, 'rosa-petal');
  const cup = ring(2, 'rosa-cup');

  const spin = o.rng() * 72;
  let body = petalRing(o, outer, 5, spin, 1, 4);
  body += shadeCircle(o, 'rosa', 31, deep, 0.4);
  body += petalRing(o, second, 5, spin + 36, 0.8, 5);
  body += shadeCircle(o, 'rosa', 24, deep, 0.42);
  body += petalRing(o, cup, 5, spin + 14, 0.68, 6);

  // Corazón: pétalos enrollados en espiral, cada uno más pequeño y más intenso que el anterior.
  o.defs.radial(
    `rosa-${t}-wrap`,
    [
      [0, deep],
      [0.62, mix(p.dark, p.mid, 0.35)],
      [1, mix(p.mid, p.light, 0.55)],
    ],
    50,
    50,
    62,
  );
  body += `<circle r="15.5" fill="${deep}" fill-opacity=".85"/>`;
  const turns = icon ? 3 : o.detail === 'lite' ? 6 : 7;
  let lips = '';
  for (let i = 0; i < turns; i++) {
    const r = 15 * Math.pow(0.82, i);
    const from = spin + i * 131;
    const shift = polar(r * 0.14, from + 305);
    body += `<path d="${wrap(r, from, 250)}" transform="translate(${shift})" fill="${o.defs.ref(`rosa-${t}-wrap`)}" stroke="${p.edge}" stroke-opacity=".45" stroke-width="${icon ? 1.2 : 0.6}" stroke-linejoin="round"/>`;
    if (!icon) {
      lips += `<path d="M${polar(r, from + 30)}A${f(r)} ${f(r)} 0 0 1 ${polar(r, from + 200)}" transform="translate(${shift})"/>`;
    }
  }
  if (lips) {
    body += `<g fill="none" stroke="#fff" stroke-opacity=".5" stroke-width=".8" stroke-linecap="round">${lips}</g>`;
  }
  body += `<circle r="${f(15 * Math.pow(0.82, turns) * 0.7)}" fill="${deep}"/>`;
  body += speckles(o, 18, 34, p.edge);
  return { body, radius: 38, attach: { x: 0, y: 32 }, leaf: 'lance' };
};
