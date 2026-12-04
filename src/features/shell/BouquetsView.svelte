<script lang="ts">
  import { onMount, tick, untrack } from 'svelte';
  import FlowerMark from '@/components/ui/FlowerMark.svelte';
  import type {
    CreateMemoryResult,
    GardenMemory,
    GardenSource,
    SaveMemoryInput,
  } from '@/features/calendar';
  import {
    exportBouquetPng,
    exportFileName,
    layoutForMonth,
    monthList,
    monthsOfYear,
    parseMonthKey,
    renderBouquet,
    renderBouquetThumb,
    saveBlob,
    yearsWithMemories,
  } from '@/features/bouquets';
  import { MemoryDialog, MemoryView } from '@/features/memories';
  import { effectiveTimeZone, prefs } from '@/features/settings';
  import {
    capitalize,
    formatCompactDate,
    formatMonthYear,
    monthShortLabels,
    parseIso,
    todayIn,
  } from '@/lib/dates';
  import { flowerKey } from '@/lib/flowers';
  import { t, type Locale, type MessageKey } from '@/lib/i18n';
  import { mountSvg } from '@/lib/svg-mount';
  import { cachedMemories, openGardenSource, rememberMemories } from './garden-data';
  import type { View } from './router';
  import { viewState } from './view-state.svelte';

  /** Texturas del ramo grande y del PNG (decisión A). Archivos propios en `public/textures/`. */
  const TEXTURES = { paper: '/textures/paper.webp', wash: '/textures/wash.webp' } as const;

  let { locale, onNavigate }: { locale: Locale; onNavigate: (view: View) => void } = $props();

  type LoadState =
    | { status: 'loading' }
    | { status: 'error' }
    | { status: 'ready'; memories: readonly GardenMemory[] };

  const thisYear = $derived(todayIn(effectiveTimeZone()).year);

  let load = $state<LoadState>({ status: 'loading' });
  let source: GardenSource | null = null;
  // D-262: «Abriendo tu jardín…» solo si la carga tarda; con recuerdos en memoria no llega a salir.
  let slowLoad = $state(false);
  // D-264: el ramo abierto se apunta en el historial; «Atrás» vuelve a la cuadrícula de meses.
  const HISTORY_KEY = 'mgBouquet';
  const historyMonth = (): string | null => {
    const value = (history.state as Record<string, unknown> | null)?.[HISTORY_KEY];
    return typeof value === 'string' && parseMonthKey(value) ? value : null;
  };
  let year = $state(viewState.month.year);
  let openKey = $state<string | null>(null);
  let images = $state<Record<string, string>>({});
  let viewing = $state<GardenMemory | null>(null);
  let editing = $state<GardenMemory | null>(null);
  let formOpen = $state(false);
  let notice = $state<{ key: MessageKey; count: number } | null>(null);
  let exportState = $state<'idle' | 'working' | 'done' | 'error'>('idle');
  let exportFile = $state('');
  let viewOpener: HTMLElement | null = null;
  let headingEl = $state<HTMLHeadingElement>();
  let listHeadingEl = $state<HTMLHeadingElement>();
  let gridEl = $state<HTMLUListElement>();
  let stageEl = $state<HTMLDivElement>();

  const memories = $derived(load.status === 'ready' ? load.memories : []);
  const years = $derived(yearsWithMemories(memories, thisYear));
  const minYear = $derived(years[years.length - 1] ?? thisYear);
  const maxYear = $derived(years[0] ?? thisYear);
  const months = $derived(monthsOfYear(memories, year));
  const labels = $derived(monthShortLabels(locale));
  const thumbs = $derived(months.map((m) => renderBouquetThumb(layoutForMonth(memories, m.ym))));

  const openYm = $derived(openKey ? parseMonthKey(openKey) : null);
  const list = $derived(openYm ? monthList(memories, openYm) : []);
  const layout = $derived(openYm ? layoutForMonth(memories, openYm) : null);
  const byId = $derived(new Map(list.map((m) => [m.id, m])));
  const monthName = $derived(openYm ? capitalize(formatMonthYear(openYm, locale)) : '');

  const shortDate = (iso: string) => {
    const d = parseIso(iso);
    return d ? formatCompactDate(d, locale, prefs.settings.dateFormat) : iso;
  };
  const flowerName = (id: GardenMemory['flower']) => t(locale, flowerKey(id, 'name') as MessageKey);

  const bouquetSvg = $derived.by(() => {
    if (!layout) return '';
    const more = layout.overflow
      ? { overflowText: t(locale, 'bouquets.art.moreText', { count: layout.overflow.count }) }
      : {};
    return renderBouquet(layout, {
      idPrefix: 'bq-',
      detail: 'full',
      interactive: true,
      polaroids: true,
      wash: true,
      // Mancha de acuarela (WebP propio, solo en el ramo grande; las miniaturas no la usan).
      washTexture: TEXTURES.wash,
      background: null,
      text: true,
      images,
      labels: {
        root: t(locale, 'bouquets.art.root', { month: monthName }),
        flower: (fl) => {
          const memory = byId.get(fl.id);
          return t(locale, 'bouquets.art.flower', {
            flower: flowerName(fl.flower),
            title: memory?.title ?? '',
            date: shortDate(fl.date),
          });
        },
        overflow: (count) => t(locale, 'bouquets.art.more', { count }),
        ...more,
      },
    });
  });

  const countText = $derived(
    list.length === 0
      ? t(locale, 'bouquets.detail.count.none')
      : list.length === 1
        ? t(locale, 'bouquets.detail.count.one')
        : t(locale, 'bouquets.detail.count.many', { count: list.length }),
  );

  const exportText = $derived(
    exportState === 'working'
      ? t(locale, 'bouquets.export.working')
      : exportState === 'done'
        ? t(locale, 'bouquets.export.done', { file: exportFile })
        : exportState === 'error'
          ? t(locale, 'bouquets.export.error')
          : '',
  );

  // Imagen PNG del ramo (método y límites: D-156).
  async function exportPng() {
    const l = layout;
    const key = openKey;
    if (!l || !key || exportState === 'working') return;
    exportState = 'working';
    try {
      const photos: Record<string, string> = {};
      for (const p of l.polaroids) {
        const memory = byId.get(p.id);
        const url = memory ? await loadImage(memory, 0, 'photo') : null;
        if (url) photos[p.id] = url;
      }
      const overflow = l.overflow
        ? { overflowText: t(locale, 'bouquets.art.moreText', { count: l.overflow.count }) }
        : {};
      const root = getComputedStyle(document.documentElement);
      const blob = await exportBouquetPng({
        layout: l,
        rootLabel: t(locale, 'bouquets.art.root', { month: monthName }),
        caption: t(
          locale,
          list.length === 1 ? 'bouquets.export.caption.one' : 'bouquets.export.caption.many',
          { month: monthName, count: list.length },
        ),
        photos,
        titleFont: root.getPropertyValue('--font-title').trim() || 'serif',
        textFont: getComputedStyle(document.body).fontFamily || 'system-ui, sans-serif',
        textures: TEXTURES,
        ...overflow,
      });
      exportFile = exportFileName(key);
      saveBlob(blob, exportFile);
      exportState = 'done';
    } catch {
      exportState = 'error';
    }
  }

  async function start() {
    if (load.status === 'error') load = { status: 'loading' };
    const timer = window.setTimeout(() => (slowLoad = true), 400);
    try {
      source = await openGardenSource();
      const cached = cachedMemories(source);
      if (cached) load = { status: 'ready', memories: cached };
      const shown = load.status === 'ready' ? load.memories : null;
      const fresh = await source.list();
      // Si mientras tanto se editó o borró algo aquí, lo de la pantalla ya es más nuevo: no se pisa.
      if (load.status !== 'ready' || load.memories === shown)
        load = { status: 'ready', memories: fresh };
    } catch {
      // Con recuerdos ya en pantalla se siguen viendo (el aviso de sin conexión explica el resto); sin ellos, error.
      if (load.status !== 'ready') load = { status: 'error' };
    } finally {
      window.clearTimeout(timer);
      slowLoad = false;
    }
  }

  $effect(() => {
    if (load.status === 'ready' && source) rememberMemories(source, load.memories);
  });

  async function openMonth(key: string, push = true) {
    const ym = parseMonthKey(key);
    if (!ym) return;
    if (push && openKey !== key)
      history.pushState({ [HISTORY_KEY]: key }, '', location.pathname + location.search);
    openKey = key;
    exportState = 'idle';
    year = ym.year;
    viewState.month = { year: ym.year, month: ym.month };
    notice = null;
    await tick();
    headingEl?.focus();
  }

  async function closeMonth() {
    // Si el ramo abierto está en el historial, se vuelve atrás (lo cierra `popstate`): así Atrás y el botón coinciden.
    if (openKey !== null && historyMonth() === openKey) {
      history.back();
      return;
    }
    await closeLocal();
  }

  async function closeLocal() {
    const key = openKey;
    openKey = null;
    await tick();
    gridEl?.querySelector<HTMLButtonElement>(`button[data-key="${key}"]`)?.focus();
  }

  function openMemory(memory: GardenMemory, trigger: HTMLElement | null) {
    viewOpener = trigger;
    notice = null;
    viewing = memory;
  }

  function focusMemory(id: string) {
    const el =
      stageEl?.querySelector<HTMLElement>(`[data-id="${CSS.escape(id)}"].mg-fl`) ??
      document.querySelector<HTMLElement>(`button[data-memory="${CSS.escape(id)}"]`);
    el?.focus();
  }

  function onStageActivate(event: Event) {
    const target = event.target as Element | null;
    const flower = target?.closest<SVGElement>('.mg-fl');
    if (flower?.dataset.id) {
      const memory = byId.get(flower.dataset.id);
      if (memory) openMemory(memory, flower as unknown as HTMLElement);
      return;
    }
    if (target?.closest('.mg-more')) listHeadingEl?.focus();
  }
  function onStageKeydown(event: KeyboardEvent) {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    if (!(event.target as Element).closest('.mg-fl, .mg-more')) return;
    event.preventDefault();
    onStageActivate(event);
  }

  const loadImage = (memory: GardenMemory, index: number, size: 'thumb' | 'photo') =>
    source ? source.imageUrl(memory, index, size) : Promise.resolve(null);

  function trashMemory(memory: GardenMemory): Promise<void> {
    return source ? source.trash(memory.id) : Promise.reject(new Error('garden:unavailable'));
  }

  async function onViewClosed(outcome: 'closed' | 'edit' | 'trashed') {
    const memory = viewing;
    viewing = null;
    if (!memory) return;
    if (outcome === 'edit') {
      editing = memory;
      formOpen = true;
      return;
    }
    if (outcome === 'trashed' && load.status === 'ready') {
      load = { status: 'ready', memories: load.memories.filter((m) => m.id !== memory.id) };
      delete images[memory.id];
      notice = { key: 'memory.trashed', count: 0 };
      await tick();
      headingEl?.focus();
      return;
    }
    await tick();
    const opener = viewOpener;
    viewOpener = null;
    if (opener?.isConnected) opener.focus();
    else focusMemory(memory.id);
  }

  function saveMemory(input: SaveMemoryInput): Promise<CreateMemoryResult> {
    if (!source || !editing) return Promise.reject(new Error('garden:unavailable'));
    return source.update(editing.id, input);
  }

  async function onFormClosed(result: CreateMemoryResult | null) {
    const was = editing;
    formOpen = false;
    editing = null;
    if (result && load.status === 'ready') {
      const failed = result.failedPhotos.length;
      delete images[result.memory.id];
      load = {
        status: 'ready',
        memories: load.memories.map((m) => (m.id === result.memory.id ? result.memory : m)),
      };
      notice = {
        key:
          failed === 0
            ? result.replacedRemote
              ? 'memory.replaced'
              : 'memory.updated'
            : failed === 1
              ? 'memory.saved.partial.one'
              : 'memory.saved.partial.many',
        count: failed,
      };
    }
    await tick();
    if (was) focusMemory(was.id);
  }

  // Fotos de las Polaroids: miniatura descifrada de la primera foto, una a una (como las portadas del Jardín).
  $effect(() => {
    const src = source;
    const l = layout;
    if (!src || !l) return;
    const todo = untrack(() =>
      l.polaroids.map((p) => p.id).filter((id) => images[id] === undefined),
    );
    if (todo.length === 0) return;
    let cancelled = false;
    void (async () => {
      for (const id of todo) {
        const memory = untrack(() => byId.get(id));
        if (cancelled) return;
        if (!memory) continue;
        const url = await src.imageUrl(memory, 0, 'thumb');
        if (cancelled) return;
        if (url) images[id] = url;
        else images[id] = '';
      }
    })();
    return () => {
      cancelled = true;
    };
  });

  onMount(() => {
    // Venir desde «Ver el ramo» del Jardín abre directamente el ramo de ese mes; volver con Atrás a un ramo que
    // estaba abierto (está en el historial) también.
    const pending = viewState.bouquetMonth ?? historyMonth();
    viewState.bouquetMonth = null;
    if (pending && parseMonthKey(pending)) {
      openKey = pending;
      year = parseMonthKey(pending)?.year ?? year;
    }
    void start();
    const onPopState = () => {
      const key = historyMonth();
      if (key) {
        if (key !== openKey) void openMonth(key, false);
      } else if (openKey !== null) void closeLocal();
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  });
</script>

{#if load.status === 'loading'}
  {#if slowLoad}<p role="status">{t(locale, 'garden.loading')}</p>{/if}
{:else if load.status === 'error'}
  <div class="state" role="alert">
    <h2>{t(locale, 'garden.error.title')}</h2>
    <button type="button" class="primary" onclick={start}>{t(locale, 'garden.error.retry')}</button>
  </div>
{:else}
  {#if notice}
    <p class="notice" role="status">{t(locale, notice.key, { count: notice.count })}</p>
  {/if}

  {#if openKey === null || !openYm}
    <p class="intro">{t(locale, 'bouquets.intro')}</p>
    <div class="years">
      <button
        type="button"
        class="step"
        disabled={year <= minYear}
        aria-label={t(locale, 'bouquets.year.prev')}
        onclick={() => (year -= 1)}>‹</button
      >
      <h2 class="year">{year}</h2>
      <button
        type="button"
        class="step"
        disabled={year >= maxYear}
        aria-label={t(locale, 'bouquets.year.next')}
        onclick={() => (year += 1)}>›</button
      >
    </div>
    <ul class="months" bind:this={gridEl}>
      {#each months as m, i (m.key)}
        <li>
          <button
            type="button"
            class="month"
            class:empty={m.count === 0}
            data-key={m.key}
            aria-label={t(locale, m.count === 1 ? 'bouquets.month.one' : 'bouquets.month.many', {
              month: capitalize(labels[i] ?? ''),
              count: m.count,
            })}
            onclick={() => void openMonth(m.key)}
          >
            <span class="thumb" aria-hidden="true" use:mountSvg={thumbs[i] ?? ''}></span>
            <span class="mname" aria-hidden="true">{capitalize(labels[i] ?? '')}</span>
            <span class="mcount" aria-hidden="true">{m.count}</span>
          </button>
        </li>
      {/each}
    </ul>
  {:else}
    <div class="topline">
      <button type="button" class="back" onclick={() => void closeMonth()}>
        ‹ {t(locale, 'bouquets.back')}
      </button>
    </div>
    <h2 class="mh" tabindex="-1" bind:this={headingEl}>{monthName}</h2>
    <p class="summary">{countText}</p>

    <div class="detail">
      <div class="stage">
        <!-- Delegación de eventos: cada flor es un role="button" con tabindex y nombre accesible. -->
        <!-- svelte-ignore a11y_no_static_element_interactions -->
        <div
          class="art"
          bind:this={stageEl}
          use:mountSvg={bouquetSvg}
          onclick={onStageActivate}
          onkeydown={onStageKeydown}
        ></div>
        {#if list.length > 0}
          <div class="export">
            <button
              type="button"
              class="primary"
              disabled={exportState === 'working'}
              onclick={() => void exportPng()}
            >
              {t(locale, 'bouquets.export.button')}
            </button>
            <p class="hint" role="status">{exportText}</p>
            <p class="hint">{t(locale, 'bouquets.export.note')}</p>
          </div>
        {:else}
          <p class="detail-empty">{t(locale, 'bouquets.detail.empty')}</p>
          <button type="button" class="primary" onclick={() => onNavigate('garden')}>
            {t(locale, 'bouquets.detail.garden')}
          </button>
        {/if}
      </div>

      <section class="side" aria-labelledby="bq-list">
        <h3 id="bq-list" tabindex="-1" bind:this={listHeadingEl}>
          {t(locale, 'bouquets.list.title')}
        </h3>
        {#if list.length > 0}
          <p class="hint">{t(locale, 'bouquets.list.hint')}</p>
          {#if layout?.overflow}
            <p class="hint">
              {t(locale, 'bouquets.detail.overflow', {
                shown: layout.flowers.length,
                count: layout.overflow.count,
              })}
            </p>
          {/if}
          <ul class="list">
            {#each list as memory (memory.id)}
              <li>
                <button
                  type="button"
                  class="row"
                  data-memory={memory.id}
                  onclick={(event) => openMemory(memory, event.currentTarget)}
                >
                  <span class="fm"><FlowerMark flower={memory.flower} /></span>
                  <span class="text">
                    <span class="title">{memory.title}</span>
                    <span class="when">{shortDate(memory.date)}</span>
                  </span>
                </button>
              </li>
            {/each}
          </ul>
        {/if}
      </section>
    </div>
  {/if}

  {#if viewing}
    {@const current = viewing}
    <MemoryView
      {locale}
      memory={current}
      loadImage={(index) => loadImage(current, index, 'photo')}
      onTrash={() => trashMemory(current)}
      onClose={(outcome) => void onViewClosed(outcome)}
    />
  {/if}
  {#if formOpen && editing}
    <MemoryDialog
      {locale}
      date={editing.date}
      categories={prefs.settings.categories}
      memory={editing}
      loadThumb={(m, index) => loadImage(m, index, 'thumb')}
      onSave={saveMemory}
      onClose={(result) => void onFormClosed(result)}
    />
  {/if}
{/if}

<style>
  .intro,
  .summary,
  .hint {
    margin: 0 0 var(--space-3);
    color: var(--color-text-muted);
  }
  .intro {
    max-width: 40rem;
    font-family: var(--font-title);
    font-size: 1.1rem;
    font-style: italic;
  }
  .state,
  .notice {
    max-width: 36rem;
    padding: var(--space-4) var(--space-5);
    border: 1px solid var(--color-border-decor);
    border-left: 4px solid var(--color-primary);
    border-radius: var(--radius-lg);
    background: var(--color-card);
    box-shadow: var(--shadow-card);
  }
  .years {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-4);
    width: fit-content;
    margin: var(--space-2) auto var(--space-5);
    padding: 4px;
    border-radius: var(--radius-control);
    background: var(--color-surface-soft);
    box-shadow: inset 0 1px 2px rgb(91 63 143 / 8%);
  }
  .year {
    margin: 0;
    min-width: 5rem;
    text-align: center;
    font-size: 1.5rem;
    color: var(--color-primary);
  }
  .step,
  .back,
  .primary {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-2);
    min-height: var(--tap-min);
    min-width: var(--tap-min);
    padding: 0 var(--space-4);
    border: 1px solid var(--color-border-control);
    border-radius: var(--radius-control);
    background: #fff;
    color: var(--color-primary);
    font: inherit;
    font-weight: 600;
    cursor: pointer;
    transition:
      background var(--motion-fast),
      color var(--motion-fast),
      box-shadow var(--motion-fast);
  }
  .step {
    padding: 0;
    border-color: transparent;
    font-size: 1.4rem;
    line-height: 1;
    box-shadow: var(--shadow-sm);
  }
  .step:hover:not(:disabled),
  .back:hover {
    background: var(--color-primary);
    border-color: transparent;
    color: var(--color-on-primary);
  }
  .step:disabled {
    opacity: 0.35;
    box-shadow: none;
    cursor: default;
  }
  .primary {
    border-color: transparent;
    background: var(--color-primary);
    color: var(--color-on-primary);
    box-shadow: var(--shadow-primary);
  }
  .primary:hover:not(:disabled) {
    background: var(--color-primary-hover);
  }
  .months {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(9.5rem, 1fr));
    gap: var(--space-4);
    margin: 0;
    padding: 0;
    list-style: none;
  }
  /* Todas las tarjetas a la misma altura y con el mismo esquema (antes, las de meses vacíos bajaban). */
  .months > li {
    display: grid;
  }
  .month {
    position: relative;
    display: grid;
    grid-template-rows: auto auto auto;
    justify-items: center;
    align-content: start;
    gap: 2px;
    width: 100%;
    height: 100%;
    padding: var(--space-3) var(--space-3) var(--space-4);
    border: 1px solid var(--color-border-decor);
    border-radius: var(--radius-lg);
    background: var(--color-card);
    box-shadow: var(--shadow-card);
    color: var(--color-text);
    font: inherit;
    cursor: pointer;
    transition:
      transform var(--motion-base) var(--motion-ease),
      box-shadow var(--motion-base) var(--motion-ease);
  }
  .month:hover {
    transform: translateY(-2px);
    box-shadow: var(--shadow-hover);
  }
  .month.empty {
    border-style: dashed;
    background: rgb(255 253 249 / 55%);
    box-shadow: none;
    color: var(--color-text-muted);
  }
  .month.empty .thumb {
    opacity: 0.55;
    filter: grayscale(0.4);
  }
  .thumb {
    display: block;
    width: 100%;
    aspect-ratio: 600 / 700;
    margin-bottom: var(--space-2);
    border-radius: var(--radius-md);
    background: var(--grad-bloom);
  }
  .month.empty .thumb {
    background: transparent;
  }
  .thumb :global(svg) {
    display: block;
    width: 100%;
    height: 100%;
    transition: transform var(--motion-slow) var(--motion-ease);
    transform-origin: 50% 80%;
  }
  .month:hover .thumb :global(svg) {
    transform: scale(1.03);
  }
  .mname {
    font-family: var(--font-title);
    font-size: 1.2rem;
    font-weight: 500;
  }
  .mcount {
    min-width: 2rem;
    padding: 0 var(--space-2);
    border-radius: var(--radius-sm);
    background: var(--color-surface-soft);
    color: var(--color-primary);
    font-size: var(--text-sm);
    font-weight: 600;
  }
  .month.empty .mcount {
    background: transparent;
    color: var(--color-text-muted);
  }
  .topline {
    margin-bottom: var(--space-4);
  }
  .mh {
    margin: 0 0 var(--space-1);
    font-size: clamp(1.6rem, 4vw, 2.1rem);
  }
  .summary {
    display: inline-block;
    padding: 2px var(--space-3);
    border-radius: var(--radius-control);
    background: var(--color-surface-soft);
    color: var(--color-primary);
    font-size: var(--text-sm);
    font-weight: 600;
  }
  .mh:focus,
  #bq-list:focus {
    outline: none;
  }
  .detail {
    display: grid;
    gap: var(--space-5);
    margin-top: var(--space-4);
  }
  .stage {
    padding: var(--space-4);
    border: 1px solid var(--color-border-decor);
    border-radius: var(--radius-xl);
    background: var(--color-card);
    box-shadow: var(--shadow-card);
  }
  .art {
    width: 100%;
    border-radius: var(--radius-lg);
    /* Papel (WebP propio de 2 KB, mismo origen: lo permite img-src 'self'). */
    background:
      radial-gradient(60% 50% at 50% 40%, rgb(255 255 255 / 70%), transparent 75%),
      var(--color-bg) url('/textures/paper.webp');
  }
  .art :global(svg) {
    display: block;
    width: 100%;
    height: auto;
    max-height: 75dvh;
    margin-inline: auto;
  }
  .art :global(.mg-fl),
  .art :global(.mg-more) {
    cursor: pointer;
  }
  .art :global(.mg-fl:focus),
  .art :global(.mg-more:focus) {
    outline: none;
  }
  .art :global(.mg-fl:focus-visible .mg-ring),
  .art :global(.mg-more:focus-visible .mg-ring) {
    opacity: 1;
  }
  .detail-empty {
    margin: var(--space-3) 0;
    font-family: var(--font-title);
    font-style: italic;
    color: var(--color-text-muted);
    text-align: center;
  }
  .stage > .primary {
    display: flex;
    margin-inline: auto;
  }
  .export {
    display: grid;
    justify-items: center;
    gap: var(--space-2);
    margin-top: var(--space-4);
    text-align: center;
  }
  .export .hint {
    margin: 0;
    max-width: 30rem;
    font-size: var(--text-sm);
  }
  .primary:disabled {
    opacity: 0.6;
    cursor: default;
  }
  .side {
    padding: var(--space-5);
    border: 1px solid var(--color-border-decor);
    border-radius: var(--radius-xl);
    background: var(--color-card);
    box-shadow: var(--shadow-card);
  }
  .side h3 {
    margin: 0 0 var(--space-2);
    font-size: 1.25rem;
  }
  .list {
    display: grid;
    gap: var(--space-2);
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .row {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    width: 100%;
    min-height: var(--tap-min);
    padding: var(--space-2) var(--space-3);
    border: 1px solid transparent;
    border-radius: var(--radius-md);
    background: rgb(255 255 255 / 60%);
    color: var(--color-text);
    font: inherit;
    text-align: left;
    cursor: pointer;
    transition:
      background var(--motion-fast),
      border-color var(--motion-fast),
      transform var(--motion-fast);
  }
  .row:hover {
    border-color: var(--color-border-decor);
    background: var(--color-surface-soft);
    transform: translateX(2px);
  }
  .fm {
    flex: none;
    width: 2.25rem;
    height: 2.25rem;
    padding: 3px;
    border-radius: 50%;
    background: var(--grad-bloom);
  }
  .text {
    display: grid;
    min-width: 0;
  }
  .title {
    font-weight: 600;
    overflow-wrap: anywhere;
  }
  .when {
    font-size: var(--text-sm);
    color: var(--color-text-muted);
  }
  @media (min-width: 64rem) {
    .detail {
      grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr);
      align-items: start;
    }
    .side {
      position: sticky;
      top: var(--space-4);
      max-height: calc(100dvh - 2 * var(--space-4));
      overflow-y: auto;
      scrollbar-width: thin;
    }
  }
  /* Las flores brotan en cascada; sin movimiento si la persona lo pide. */
  @media (prefers-reduced-motion: no-preference) {
    .art :global(.mg-in) {
      transform-box: fill-box;
      transform-origin: center;
      animation: bloom 0.5s ease-out both;
    }
    .art :global(.d1) {
      animation-delay: 60ms;
    }
    .art :global(.d2) {
      animation-delay: 120ms;
    }
    .art :global(.d3) {
      animation-delay: 180ms;
    }
    .art :global(.d4) {
      animation-delay: 240ms;
    }
    .art :global(.d5) {
      animation-delay: 300ms;
    }
    .art :global(.d6) {
      animation-delay: 360ms;
    }
    .art :global(.d7) {
      animation-delay: 420ms;
    }
    .months > li {
      animation: rise var(--motion-slow) var(--motion-ease) both;
    }
  }
  @keyframes bloom {
    from {
      opacity: 0;
      transform: scale(0.85);
    }
    to {
      opacity: 1;
      transform: none;
    }
  }
  /* Solo movimiento: con opacidad, axe mediría el texto a medio aparecer (contraste falso). */
  @keyframes rise {
    from {
      transform: translateY(10px);
    }
    to {
      transform: none;
    }
  }
</style>
