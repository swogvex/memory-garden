import { expect, test, type Page } from '@playwright/test';
import { es } from '../../src/lib/i18n/es';
import { expectNoA11yViolations } from '../a11y/axe';

/**
 * Navegación de la aplicación con sesión. En desarrollo el acceso se omite con datos de prueba,
 * así que aquí se ven el menú, la cabecera y las vistas. Antes estaba en `tests/e2e/shell.spec.ts`,
 * pero la compilación sin sesión solo muestra la pantalla de acceso.
 * Ejecuta también axe sobre Ramos (D-205), el Jardín, Explorar y Configuración.
 */

const ROUTES = [
  { slug: 'jardin', label: es['nav.garden'] },
  { slug: 'ramos', label: es['nav.bouquets'] },
  { slug: 'explorar', label: es['nav.explore'] },
  { slug: 'configuracion', label: es['nav.settings'] },
] as const;

const nav = (page: Page) => page.getByRole('navigation', { name: es['nav.label'] });
const navLink = (page: Page, name: string) => nav(page).getByRole('link', { name, exact: true });
/**
 * Centro horizontal de la zona donde se colocan los elementos fijos. No vale `clientWidth`: en Chromium
 * sin interfaz las barras están ocultas, pero `scrollbar-gutter: stable` sigue reservando su hueco.
 */
const fixedCenter = (page: Page) =>
  page.evaluate(() => {
    const probe = document.createElement('div');
    probe.style.cssText = 'position:fixed;left:0;right:0;height:0';
    document.body.appendChild(probe);
    const { x, width } = probe.getBoundingClientRect();
    probe.remove();
    return x + width / 2;
  });
const spaFlag = (page: Page) =>
  page.evaluate(() => (window as unknown as Record<string, unknown>).__mgSpa);

for (const { slug, label } of ROUTES) {
  test(`/${slug}: carga directa con título, enlace activo, sin errores ni dominios externos`, async ({
    page,
    baseURL,
  }) => {
    const origin = new URL(baseURL!).origin;
    const external: string[] = [];
    const errors: string[] = [];
    page.on('request', (request) => {
      const url = new URL(request.url());
      if (url.protocol === 'data:' || url.protocol === 'blob:') return;
      if (url.origin !== origin) external.push(request.url());
    });
    page.on('pageerror', (error) => errors.push(error.message));

    await page.goto(`/${slug}`);
    await expect(navLink(page, label)).toHaveAttribute('aria-current', 'page');
    await expect(page).toHaveTitle(new RegExp(`^${label} · Memory Garden$`));
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await page.waitForLoadState('networkidle');
    await expectNoA11yViolations(page);

    expect(errors).toEqual([]);
    expect(external).toEqual([]);
  });
}

test('navegar entre secciones no recarga la página y actualiza URL, título y foco', async ({
  page,
}) => {
  await page.goto('/jardin');
  await expect(navLink(page, es['nav.garden'])).toHaveAttribute('aria-current', 'page');
  await page.evaluate(() => {
    (window as unknown as Record<string, unknown>).__mgSpa = true;
  });

  for (const { slug, label } of ROUTES.slice(1)) {
    await navLink(page, label).click();
    await expect(page).toHaveURL(new RegExp(`/${slug}/?$`));
    await expect(navLink(page, label)).toHaveAttribute('aria-current', 'page');
    await expect(page).toHaveTitle(new RegExp(`^${label} ·`));
    await expect(page.getByRole('heading', { level: 1, name: label })).toBeFocused();
  }
  expect(await spaFlag(page)).toBe(true);

  await page.goBack();
  await expect(page).toHaveURL(/\/explorar\/?$/);
  await expect(navLink(page, es['nav.explore'])).toHaveAttribute('aria-current', 'page');
  await page.goBack();
  await expect(page).toHaveURL(/\/ramos\/?$/);
  await page.goForward();
  await expect(page).toHaveURL(/\/explorar\/?$/);
  expect(await spaFlag(page)).toBe(true);
});

test('el avatar abre Configuración', async ({ page }) => {
  await page.goto('/jardin');
  await page.getByRole('link', { name: es['shell.avatar'] }).click();
  await expect(page).toHaveURL(/\/configuracion\/?$/);
  await expect(page.getByRole('heading', { level: 1, name: es['nav.settings'] })).toBeFocused();
});

test('móvil: dock flotante, objetivos de 44 px, etiquetas completas y sin desbordamiento desde 320 px', async ({
  page,
}) => {
  for (const width of [320, 360, 390]) {
    await page.setViewportSize({ width, height: 700 });
    await page.goto('/jardin');
    await expect(navLink(page, es['nav.garden'])).toBeVisible();

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, `desbordamiento a ${width}px`).toBeLessThanOrEqual(0);

    // Dock flotante: dentro de la pantalla, cerca del borde inferior y centrado.
    const bar = (await nav(page).boundingBox())!;
    const bottom = bar.y + bar.height;
    expect(bottom, `dock dentro de la pantalla a ${width}px`).toBeLessThanOrEqual(700);
    expect(bottom, `dock cerca del borde inferior a ${width}px`).toBeGreaterThanOrEqual(670);
    const center = await fixedCenter(page);
    expect(
      Math.abs(bar.x + bar.width / 2 - center),
      `dock centrado a ${width}px`,
    ).toBeLessThanOrEqual(1);
    await expect(nav(page).getByRole('link', { name: 'Memory Garden' })).toHaveCount(0);

    for (const { label } of ROUTES) {
      const link = navLink(page, label);
      const box = await link.boundingBox();
      expect(box!.height, `${label} a ${width}px`).toBeGreaterThanOrEqual(44);
      const clipped = await link
        .locator('.label')
        .evaluate((el) => el.scrollWidth > el.clientWidth);
      expect(clipped, `etiqueta «${label}» cortada a ${width}px`).toBe(false);
    }
    await expectNoA11yViolations(page);
  }
});

test('escritorio: dock flotante centrado abajo con la marca visible', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/jardin');
  const box = (await nav(page).boundingBox())!;
  expect(Math.abs(box.x + box.width / 2 - (await fixedCenter(page)))).toBeLessThanOrEqual(1);
  expect(box.y + box.height).toBeLessThanOrEqual(800);
  expect(box.y + box.height).toBeGreaterThanOrEqual(760);
  await expect(nav(page).getByRole('link', { name: 'Memory Garden' })).toBeVisible();
  await expectNoA11yViolations(page);
});

test('se puede navegar solo con teclado (Enter en un enlace del menú)', async ({ page }) => {
  await page.goto('/jardin');
  await navLink(page, es['nav.explore']).focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/explorar\/?$/);
  await expect(page.getByRole('heading', { level: 1, name: es['nav.explore'] })).toBeFocused();
});

test('orden de tabulación: enlace de salto, menú y perfil', async ({ page, browserName }) => {
  test.skip(browserName === 'webkit', 'El WebKit de Playwright no incluye enlaces en Tab (D-121).');
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/jardin');
  await expect(navLink(page, es['nav.garden'])).toBeVisible();

  const order: string[] = [];
  for (let i = 0; i < 7; i++) {
    await page.keyboard.press('Tab');
    order.push(
      await page.evaluate(() =>
        (
          document.activeElement?.getAttribute('aria-label') ??
          document.activeElement?.textContent ??
          ''
        ).trim(),
      ),
    );
  }
  expect(order).toEqual([
    es['a11y.skipToContent'],
    'Memory Garden',
    es['nav.garden'],
    es['nav.bouquets'],
    es['nav.explore'],
    es['nav.settings'],
    es['shell.avatar'],
  ]);
});

test('el avatar y el título no se mueven al cambiar de sección (móvil y escritorio)', async ({
  page,
}) => {
  const avatar = page.getByRole('link', { name: es['shell.avatar'] });
  const title = page.getByRole('heading', { level: 1 });
  for (const width of [390, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/jardin');
    await expect(avatar).toBeVisible();
    const refAvatar = (await avatar.boundingBox())!;
    const refTitle = (await title.boundingBox())!;
    for (const { slug, label } of ROUTES.slice(1)) {
      // Con teclado: a 390 px la barra de herramientas de Astro (solo en `dev`) tapa la barra inferior.
      await navLink(page, label).press('Enter');
      await expect(page).toHaveURL(new RegExp(`/${slug}/?$`));
      await expect(title).toHaveText(label);
      const a = (await avatar.boundingBox())!;
      const h = (await title.boundingBox())!;
      expect(Math.abs(a.y - refAvatar.y), `avatar en /${slug} a ${width}px`).toBeLessThanOrEqual(1);
      expect(Math.abs(h.y - refTitle.y), `título en /${slug} a ${width}px`).toBeLessThanOrEqual(1);
    }
  }
});
