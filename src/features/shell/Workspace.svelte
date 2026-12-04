<script lang="ts">
  import FlowerSprite from '@/components/ui/FlowerSprite.svelte';
  import { DangerSection, SecuritySection, SignOut } from '@/features/access';
  import { AvatarBadge, SettingsView, loadPrefs, prefs, resetPrefs } from '@/features/settings';
  import { t, type Locale } from '@/lib/i18n';
  import BouquetsView from './BouquetsView.svelte';
  import ExploreView from './ExploreView.svelte';
  import {
    forgetMemories,
    openBackupSource,
    openGardenSource,
    openSettingsSource,
    openTrashSource,
  } from './garden-data';
  import GardenView from './GardenView.svelte';
  import { NAV_LABEL_KEY, PATHS, VIEWS, type View } from './router';
  import { viewState } from './view-state.svelte';

  /**
   * La aplicación con sesión (menú, cabecera y vistas). Se carga aparte (import dinámico desde AppShell):
   * la pantalla de acceso no descarga ni ejecuta el Jardín, los Ramos, las flores ni Configuración.
   * El estado de navegación (`view`) y el título del documento siguen en AppShell.
   */
  let {
    locale,
    view,
    title,
    bypassAccess,
    onNavClick,
    onNavigate,
    heading = $bindable(),
  }: {
    locale: Locale;
    view: View;
    title: string;
    bypassAccess: boolean;
    onNavClick: (event: MouseEvent, target: View) => void;
    onNavigate: (next: View) => void;
    heading?: HTMLHeadingElement;
  } = $props();

  const eyebrow = $derived(
    prefs.settings.displayName
      ? t(locale, 'shell.eyebrow.named', {
          name: prefs.settings.displayName,
          year: viewState.month.year,
        })
      : t(locale, 'shell.eyebrow', { year: viewState.month.year }),
  );
  const subtitle = $derived(prefs.settings.welcomeMessage || t(locale, 'app.tagline'));

  /** Con la sesión abierta (el contenido se monta) se cargan los ajustes; al bloquear (se desmonta), se olvidan. */
  function sessionPrefs() {
    void loadPrefs(openSettingsSource);
    // Al bloquear (se desmonta) se olvidan también los recuerdos descifrados que se guardaban para cambiar de sección.
    return {
      destroy: () => {
        resetPrefs();
        forgetMemories();
      },
    };
  }
</script>

{#snippet icon(key: View)}
  <svg
    class="icon"
    viewBox="0 0 24 24"
    width="24"
    height="24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.8"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
    focusable="false"
  >
    {#if key === 'garden'}
      <rect x="3" y="5" width="18" height="16" rx="3" />
      <path d="M3 10h18M8 3v4M16 3v4" />
    {:else if key === 'bouquets'}
      <circle cx="12" cy="8" r="4" />
      <path d="M12 12v9M12 17c-3 0-5-1-6-3M12 17c3 0 5-1 6-3" />
    {:else if key === 'explore'}
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-4-4" />
    {:else}
      <path d="M4 7h10M18 7h2M4 17h2M10 17h10" />
      <circle cx="16" cy="7" r="2" />
      <circle cx="8" cy="17" r="2" />
    {/if}
  </svg>
{/snippet}

{#snippet signOut()}
  <SignOut {locale} />
{/snippet}

{#snippet security()}
  <SecuritySection {locale} />
{/snippet}

{#snippet danger()}
  <DangerSection {locale} />
{/snippet}

<FlowerSprite />
<div class="shell" use:sessionPrefs>
  <nav class="nav" aria-label={t(locale, 'nav.label')}>
    <a class="brand" href={PATHS.garden} onclick={(e) => onNavClick(e, 'garden')}>
      {t(locale, 'app.name')}
    </a>
    <ul>
      {#each VIEWS as key (key)}
        <li>
          <a
            href={PATHS[key]}
            aria-current={view === key ? 'page' : undefined}
            onclick={(e) => onNavClick(e, key)}
          >
            {@render icon(key)}
            <span class="label">{t(locale, NAV_LABEL_KEY[key])}</span>
          </a>
        </li>
      {/each}
    </ul>
  </nav>

  <div class="content">
    <header class="topbar">
      <div class="titles">
        {#if view === 'garden'}
          <p class="eyebrow">{eyebrow}</p>
        {/if}
        <h1 tabindex="-1" bind:this={heading}>{title}</h1>
        {#if view === 'garden'}
          <p class="subtitle">{subtitle}</p>
        {/if}
      </div>
      <a
        class="avatar"
        href={PATHS.settings}
        aria-label={t(locale, 'shell.avatar')}
        onclick={(e) => onNavClick(e, 'settings')}
      >
        <AvatarBadge />
      </a>
    </header>

    <main id="contenido" tabindex="-1">
      {#if view === 'garden'}
        <GardenView {locale} {onNavigate} />
      {:else if view === 'bouquets'}
        <BouquetsView {locale} {onNavigate} />
      {:else if view === 'explore'}
        <ExploreView {locale} {onNavigate} />
      {:else}
        <SettingsView
          {locale}
          openGarden={openGardenSource}
          openBackup={openBackupSource}
          openTrash={openTrashSource}
          session={bypassAccess ? undefined : signOut}
          security={bypassAccess ? undefined : security}
          danger={bypassAccess ? undefined : danger}
        />
      {/if}
    </main>
  </div>
</div>

<style>
  .shell {
    /* Alto del dock flotante y su separación del borde inferior. */
    --dock-h: 4rem;
    --dock-gap: 0.75rem;
    min-height: 100vh;
    min-height: 100dvh;
  }
  .content {
    min-width: 0;
    /* El dock flota sobre el contenido: el final de la página queda siempre por encima. */
    padding-bottom: calc(var(--dock-h) + var(--dock-gap) + env(safe-area-inset-bottom) + 1.5rem);
  }
  .topbar {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    /* La fila del antetítulo se reserva aunque esté vacía: el título y el avatar quedan a la misma
       altura en todas las secciones y no saltan al cambiar (el antetítulo solo lo tiene el Jardín). */
    grid-template-rows: minmax(calc(0.75rem * var(--leading-body)), auto) auto auto;
    grid-template-areas:
      'eyebrow .'
      'title avatar'
      'subtitle .';
    align-items: center;
    column-gap: var(--space-3);
    row-gap: 0.125rem;
    width: 100%;
    max-width: 80rem;
    margin-inline: auto;
    padding: var(--space-4) var(--gutter) var(--space-3);
  }
  .titles {
    display: contents;
  }
  .eyebrow {
    grid-area: eyebrow;
  }
  h1 {
    grid-area: title;
    min-width: 0;
    margin: 0;
    font-size: clamp(1.9rem, 5vw, 2.75rem);
    letter-spacing: -0.01em;
    overflow-wrap: anywhere;
  }
  .subtitle {
    grid-area: subtitle;
    margin: 0;
    overflow-wrap: anywhere;
    white-space: pre-line; /* el mensaje de bienvenida admite saltos de línea */
    font-family: var(--font-title);
    font-style: italic;
    color: var(--color-text-muted);
  }
  h1:focus {
    outline: none;
  }
  main {
    width: 100%;
    max-width: 80rem;
    margin-inline: auto;
    padding: var(--space-3) var(--gutter) var(--space-6);
  }
  main:focus {
    outline: none;
  }
  .avatar {
    grid-area: avatar;
    flex: none;
    display: grid;
    place-items: center;
    width: 3rem;
    height: 3rem;
    border: 3px solid #fff;
    border-radius: var(--radius-pill);
    background: var(--color-surface-soft);
    box-shadow:
      0 0 0 1px var(--color-border-decor),
      var(--shadow-card);
    color: var(--color-primary);
    overflow: hidden;
    transition:
      transform var(--motion-fast),
      box-shadow var(--motion-fast);
  }
  .avatar:hover {
    transform: translateY(-1px) scale(1.04);
    box-shadow:
      0 0 0 1px var(--mg-lila),
      var(--shadow-hover);
  }

  /* Dock flotante (móvil y escritorio): una cápsula centrada abajo que flota sobre el contenido. */
  .nav {
    position: fixed;
    left: 50%;
    bottom: calc(env(safe-area-inset-bottom, 0px) + var(--dock-gap));
    z-index: 20;
    translate: -50% 0;
    display: flex;
    align-items: center;
    gap: var(--space-1);
    width: calc(100% - 1rem);
    max-width: 30rem;
    padding: 0.375rem;
    border: 1px solid var(--color-border-decor);
    border-radius: var(--radius-xl);
    background: rgb(255 253 249 / 88%);
    box-shadow:
      0 1px 2px rgb(55 49 63 / 6%),
      0 18px 40px -16px rgb(55 33 99 / 35%);
    backdrop-filter: blur(14px) saturate(1.2);
  }
  .brand {
    display: none;
  }
  ul {
    display: flex;
    flex: 1 1 auto;
    gap: 2px;
    min-width: 0;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  li {
    flex: 1 1 0;
    min-width: 0;
  }
  li a {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 2px;
    min-height: 3.25rem;
    padding: var(--space-1) 0;
    border-radius: var(--radius-lg);
    color: var(--color-text-muted);
    text-align: center;
    text-decoration: none;
    transition:
      background var(--motion-fast),
      color var(--motion-fast);
  }
  li a:hover {
    background: rgb(239 232 248 / 70%);
    color: var(--color-primary);
  }
  li a[aria-current='page'] {
    background: var(--color-primary);
    color: var(--color-on-primary);
    box-shadow: var(--shadow-primary);
    font-weight: 600;
  }
  .label {
    display: block;
    font-size: 0.6875rem;
    letter-spacing: -0.01em;
  }
  .icon {
    flex: none;
    width: 1.375rem;
    height: 1.375rem;
  }
  @media (max-width: 23.75rem) {
    .label {
      font-size: 0.625rem;
    }
  }
  /* iOS, móvil (D-150): el documento no se desplaza; solo lo hace .content.
     Así Safari iOS 26 no dibuja contenido bajo su barra flotante. */
  @supports (-webkit-touch-callout: none) {
    @media (max-width: 47.99rem) {
      :global(html),
      :global(body) {
        height: 100%;
        overflow: hidden;
      }
      .shell {
        position: fixed;
        inset: 0;
        display: flex;
        flex-direction: column;
        min-height: 0;
      }
      .content {
        flex: 1 1 auto;
        overflow-y: auto;
        overscroll-behavior: contain;
      }
      /* El enlace de salto cae bajo el contenedor fijo: se fija para que se vea al enfocarlo. */
      :global(.skip-link:focus) {
        position: fixed;
        top: var(--space-2);
        z-index: 100;
        margin: 0;
      }
    }
  }
  /* Escritorio y tableta: marca, separador y secciones con texto, en una sola fila. */
  @media (min-width: 48rem) {
    .shell {
      --dock-h: 3.5rem;
      --dock-gap: 1.25rem;
    }
    .nav {
      width: auto;
      max-width: calc(100% - 2rem);
    }
    .brand {
      display: flex;
      align-items: center;
      gap: var(--space-2);
      min-height: 2.75rem;
      margin-right: var(--space-1);
      padding: 0 var(--space-4) 0 var(--space-2);
      border-right: 1px solid var(--color-border-decor);
      color: var(--color-text);
      font-family: var(--font-title);
      font-size: 1.05rem;
      font-weight: 600;
      text-decoration: none;
      white-space: nowrap;
    }
    .brand::before {
      content: '';
      flex: none;
      width: 1.75rem;
      height: 1.75rem;
      background: url('/decor/mark.svg') no-repeat center / contain;
    }
    li {
      flex: none;
    }
    li a {
      flex-direction: row;
      gap: var(--space-2);
      min-height: 2.75rem;
      padding: 0 var(--space-4);
      border-radius: var(--radius-md);
    }
    .label {
      font-size: var(--text-sm);
      letter-spacing: 0;
    }
    .icon {
      width: 1.25rem;
      height: 1.25rem;
    }
    .topbar,
    main {
      padding-inline: var(--space-6);
    }
  }
  /* Macizo de flores en la esquina inferior izquierda, detrás del contenido (solo con sitio de sobra). */
  @media (min-width: 80rem) and (min-height: 42rem) {
    .shell::before {
      content: '';
      position: fixed;
      left: 0;
      bottom: 0;
      z-index: -1;
      width: 13rem;
      height: 15rem;
      background: url('/decor/nav.svg') no-repeat left bottom / contain;
      transform-origin: 30% 100%;
      pointer-events: none;
    }
  }
  @media (min-width: 80rem) and (min-height: 42rem) and (prefers-reduced-motion: no-preference) {
    .shell::before {
      animation: mg-sway 8.5s ease-in-out infinite alternate;
    }
  }
</style>
