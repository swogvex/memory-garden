import { f } from '@/lib/flowers';
import type { BouquetLayout } from './model';

/** Contornos del papel de floristería que envuelve el ramo (atributos `d`). Función pura. */
export interface WrapPaths {
  /** Abanico trasero: asoma por detrás de la copa. */
  readonly back: string;
  /** Cara interior del abanico (más clara), junto a su borde superior. */
  readonly backInner: string;
  /** Solapas delanteras: tapan los tallos bajo la copa y se recogen en el lazo. */
  readonly frontLeft: string;
  readonly frontRight: string;
  /** Pliegue de cada solapa (línea fina). */
  readonly folds: string;
}

const p = (x: number, y: number) => `${f(x)} ${f(y)}`;

export function wrapPaths(layout: BouquetLayout): WrapPaths {
  const { x: bx, y: by } = layout.base;
  const { y: dy, rx, ry } = layout.dome;
  // Ancho y altura del abanico según la copa: ramos pequeños, papel discreto.
  const w = Math.max(rx * 1.02, 72) + 46;
  const top = Math.min(dy + ry * 0.05 + 18, by - 160);
  const neck = 15;
  const tailY = by + 58;

  const back =
    `M${p(bx - neck, by + 4)}` +
    `L${p(bx - w, top + 26)}` +
    `Q${p(bx - w * 0.82, top - 22)} ${p(bx - w * 0.52, top - 26)}` +
    `Q${p(bx - w * 0.3, top - 2)} ${p(bx - w * 0.06, top - 8)}` +
    `Q${p(bx + w * 0.22, top - 40)} ${p(bx + w * 0.5, top - 30)}` +
    `Q${p(bx + w * 0.84, top - 14)} ${p(bx + w, top + 20)}` +
    `L${p(bx + neck, by + 4)}` +
    `L${p(bx + neck - 3, tailY)}L${p(bx - neck + 2, tailY + 6)}Z`;

  // Franja interior: sigue el borde superior y baja un poco hacia dentro.
  const backInner =
    `M${p(bx - w, top + 26)}` +
    `Q${p(bx - w * 0.82, top - 22)} ${p(bx - w * 0.52, top - 26)}` +
    `Q${p(bx - w * 0.3, top - 2)} ${p(bx - w * 0.06, top - 8)}` +
    `Q${p(bx + w * 0.22, top - 40)} ${p(bx + w * 0.5, top - 30)}` +
    `Q${p(bx + w * 0.84, top - 14)} ${p(bx + w, top + 20)}` +
    `L${p(bx + w * 0.86, top + 34)}` +
    `Q${p(bx + w * 0.5, top - 6)} ${p(bx + w * 0.1, top + 22)}` +
    `Q${p(bx - w * 0.4, top + 14)} ${p(bx - w * 0.86, top + 42)}Z`;

  // Solapas: suben desde el lazo hasta algo más de la mitad del tramo lazo → copa.
  const reach = Math.max(70, Math.min(150, (by - (dy + ry)) * 0.6 + 40));
  const fy = by - reach;
  const fw = Math.max(rx * 0.55, 46) + 18;
  const frontLeft =
    `M${p(bx - neck + 2, by + 6)}` +
    `L${p(bx - fw, fy + 6)}` +
    `Q${p(bx - fw * 0.45, fy - 14)} ${p(bx + fw * 0.28, fy + 26)}` +
    `L${p(bx + neck - 4, by + 4)}` +
    `L${p(bx + neck - 5, tailY - 2)}L${p(bx - neck + 3, tailY + 4)}Z`;
  const frontRight =
    `M${p(bx + neck - 1, by + 6)}` +
    `L${p(bx + fw * 0.95, fy + 18)}` +
    `Q${p(bx + fw * 0.4, fy + 2)} ${p(bx - fw * 0.12, fy + 40)}` +
    `L${p(bx - 2, by + 4)}Z`;
  const folds =
    `M${p(bx - fw * 0.55, fy + 14)}Q${p(bx - neck * 0.6, by - reach * 0.45)} ${p(bx - 4, by)}` +
    `M${p(bx + fw * 0.55, fy + 22)}Q${p(bx + neck * 0.5, by - reach * 0.4)} ${p(bx + 5, by)}`;

  return { back, backInner, frontLeft, frontRight, folds };
}
