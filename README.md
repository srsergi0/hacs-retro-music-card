<div align="center">

# Retro Music Card

### Vinyl Turntable & Retro Cassette Media Player Custom Card for Home Assistant (HACS)

[![HACS](https://img.shields.io/badge/HACS-Custom-41BDF5.svg?style=for-the-badge)](https://hacs.xyz/)
[![GitHub Release](https://img.shields.io/github/v/release/srsergi0/hacs-retro-music-card?style=for-the-badge&color=f06543)](https://github.com/srsergi0/hacs-retro-music-card/releases)
[![Validate](https://img.shields.io/github/actions/workflow/status/srsergi0/hacs-retro-music-card/validate.yml?branch=main&style=for-the-badge&label=HACS%20Validation)](https://github.com/srsergi0/hacs-retro-music-card/actions/workflows/validate.yml)
[![License: MIT](https://img.shields.io/github/license/srsergi0/hacs-retro-music-card?style=for-the-badge)](./LICENSE)

**Pure SVG & CSS · Zero Dependencies · Real-Time Progress · Auto Light/Dark · Home Assistant Sections Ready**

[![Open your Home Assistant instance and open a repository inside the Home Assistant Community Store.](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=srsergi0&repository=hacs-retro-music-card&category=plugin)

[English](#features) · [Español](#documentación-en-español)

<br/>

![Retro Music Card — Vinyl Turntable and Retro Cassette Themes for Home Assistant](./assets/hero-showcase.png)

</div>

---

## Why Retro Music Card?

**Retro Music Card** is a lightweight, zero-dependency **Home Assistant Lovelace / Dashboard custom card** for any `media_player` entity (Spotify, Sonos, Apple TV, Chromecast, Music Assistant, Plex, Echo/Alexa, Volumio, Jellyfin, and more).

Crafted entirely in **pure SVG & CSS** — with **zero external bundles** and **zero emoji glyphs** — it stays razor-sharp on desktop monitors, phones, wall tablets, and compact Linux Chromium displays such as **3.5" 320×480 Raspberry Pi dashboards**.

---

## Features

- **Two Authentic Pure-SVG Retro Themes** (switchable directly from Home Assistant **Edit Mode**):
  - **Turntable (`turntable`):** realistic black vinyl LP with concentric micro-grooves, stationary overhead specular light sheen, centered album art (`entity_picture`) spinning smoothly during playback (`animation-play-state: paused` freezes cleanly without snapping), `33⅓ RPM` status LED, and an **animated tonearm** that tracks across the grooves with song progress and returns to its cradle when paused/idle.
  - **Retro Cassette (`cassette`):** classic cassette shell with Phillips corner screws, vintage Hi-Fi printed label (`SIDE A · C-90`) showing album art, track title, artist, and active speaker, smoked glass window with **two synchronized rotating reels**, **physically accurate magnetic tape packs** whose radii conserve tape area as the track progresses, taut magnetic tape ribbon across guide rollers, and a lower capstan/pressure-pad bridge.
- **Real-Time Playback Progress:** extrapolates smooth live playback position every second from `media_position`, `media_duration`, and `media_position_updated_at`, with interactive click-to-seek when supported.
- **Automatic Day / Night Theme Adaptation:** inherits native Home Assistant theme variables (`--ha-card-background`, `--primary-color`, `--primary-text-color`, etc.) and reacts instantly to `hass.themes.darkMode` (ideal for `sun.sun` auto day/night dashboards).
- **Two Layouts (`full` & `slim`):** use the full showcase deck (`layout: full`) for dedicated music views, or the ultra-compact **80px horizontal bar** (`layout: slim`) with miniature spinning vinyl/tonearm or miniature animated cassette reels + inline progress — ideal for dashboards, sidebars, and multi-card 3.5" layouts.
- **Native Visual Editor (`getConfigForm`):** switch between **Turntable / Cassette** and **Full / Slim** with one click right inside Home Assistant's **Edit Mode**, no YAML required.
- **Dynamic Theme Automation (`theme_entity`):** optionally bind an `input_select`, `select`, or `input_text` entity to switch themes from automations, physical buttons, or scripts.
- **Display-Only Mode (`display_only` / `hide_controls`):** designed for non-touch wall screens and Raspberry Pi 3.5" (`320×480` @ `0.75` scale) with zero scroll and zero clipping.
- **Home Assistant Sections View Ready:** implements `getGridOptions()` (`columns: 12`, `rows: "auto"`), `getCardSize()`, and `getStubConfig()`.

---

## Light & Dark Themes

![Retro Music Card — Turntable and Cassette in Light and Dark Home Assistant Themes](./assets/themes-light-dark.png)

## Slim Horizontal Layout (`layout: slim`)

Perfect for compact dashboard rows, sidebars, or pairing alongside 3D printer / smart-home status cards — keeping the spinning vinyl + animated tonearm and dual cassette reels alive in ~80px height:

![Retro Music Card — Slim Horizontal Layout for Turntable and Cassette](./assets/slim-showcase.png)

## Compact 3.5" Display (320×480) Ready

Built to fit cleanly alongside a compact header and alert banners in single-column Home Assistant `sections` views (`max_columns: 1`, `HA_SCALE=0.75` ≈ `426×640` CSS px) without scroll or clipping:

<div align="center">

![Retro Music Card on 320x480 Raspberry Pi Display in Day and Night Mode](./assets/raspi-320x480.png)

</div>

---

## Installation

### Option 1: HACS (Recommended)

1. Click the button below, or open **HACS → (⋮) Custom repositories**, paste `https://github.com/srsergi0/hacs-retro-music-card`, and select **Dashboard** (*Lovelace*):

[![Open in HACS](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=srsergi0&repository=hacs-retro-music-card&category=plugin)

2. Search for **Retro Music Card** in HACS and click **Download**.
3. Reload your browser.
4. Edit any dashboard → **Add Card** → search **Retro Music Card** and choose **Turntable** or **Cassette** right from the visual editor!

### Option 2: Manual Installation

1. Download [`retro-music-card.js`](./retro-music-card.js) and copy it to `config/www/retro-music-card.js`.
2. Go to **Settings → Dashboards → (⋮) Resources → Add Resource**:
   - **URL:** `/local/retro-music-card.js`
   - **Resource type:** `JavaScript Module`
3. Hard-reload your browser.

---

## Configuration Options

All options can be configured directly from Home Assistant's **Visual Card Editor (Edit Mode)** or via YAML:

| Option | Type | Default | Description |
|---|---|---|---|
| `entity` | `string` | **Required** | Any `media_player` entity (e.g. `media_player.spotify_sr_sergio`). |
| `theme` | `string` | `turntable` | Visual theme: `turntable` (vinyl) or `cassette` (retro tape). Selectable in Edit Mode. |
| `layout` | `string` | `full` | Card layout: `full` (full retro deck) or `slim` (compact horizontal bar with miniature animated turntable/cassette). Selectable in Edit Mode. |
| `theme_entity` | `string` | — | Optional `input_select`, `select`, or `input_text` entity to switch themes dynamically via HA/automations (supports `turntable`, `cassette`, `tocadiscos`, `vinilo`, `casete`, `tape`). |
| `display_only` | `boolean` | `false` | Read-only display mode for non-touch screens (hides playback controls and disables seek). |
| `hide_controls` | `boolean` | `false` | Hides previous / play-pause / next buttons and disables progress bar seek. |
| `show_theme_selector` | `boolean` | `false` | Optional on-card theme toggle bar (keep `false` to change theme cleanly from Edit Mode). |
| `show_album` | `boolean` | `true` | Show album name next to artist. |
| `show_source` | `boolean` | `true` | Show active speaker / playback source badge (`source`). |
| `show_progress` | `boolean` | `true` | Show real-time progress bar and elapsed / total timestamps. |
| `compact` | `boolean` | `false` | Slightly tighter padding for ultra-compact dashboards. |
| `accent_color` | `string` | `--primary-color` | Custom CSS accent color (e.g. `#1db954` or `#f06543`). Leave empty to follow your HA theme. |
| `idle_text` | `string` | Localized | Custom label when the player is idle / nothing is playing. |

---

## YAML Examples

### Standard Interactive Card (Turntable)

```yaml
type: custom:retro-music-card
entity: media_player.spotify_sr_sergio
theme: turntable
```

### Retro Cassette Theme

```yaml
type: custom:retro-music-card
entity: media_player.spotify_sr_sergio
theme: cassette
```

### Slim Horizontal Bar (`layout: slim`)

```yaml
type: custom:retro-music-card
entity: media_player.spotify_sr_sergio
theme: turntable
layout: slim
theme_entity: input_select.raspi_music_theme
display_only: true
grid_options:
  columns: 12
```

### Compact 3.5" Non-Touch Display (`320×480`, `sections` view)

```yaml
type: custom:retro-music-card
entity: media_player.spotify_sr_sergio
theme: turntable
display_only: true
grid_options:
  columns: 12
```

### Dynamic Theme Switching with `input_select`

```yaml
type: custom:retro-music-card
entity: media_player.spotify_sr_sergio
theme: turntable
theme_entity: input_select.raspi_music_theme
display_only: true
grid_options:
  columns: 12
```

---

## Documentación en Español

**Retro Music Card** es una tarjeta personalizada para **Home Assistant (HACS)** compatible con cualquier reproductor `media_player` (Spotify, Sonos, Alexa, Chromecast, Music Assistant, Plex, etc.), creada en **SVG y CSS puro** sin dependencias pesadas y sin emojis borrosos.

### Características clave
- **Dos temas retro vectoriales:** **Tocadiscos (`turntable`)** con vinilo giratorio, microsurcos, brillo especular, carátula centrada y brazo animado; y **Cassette retro (`cassette`)** con carretes sincronizados, cinta magnética cuyo grosor refleja el progreso real y etiqueta Hi-Fi.
- **Dos diseños (`full` y `slim`):** vista completa de tocadiscos/cassette o barra horizontal compacta **Slim** (~80 px) con vinilo y brazo en miniatura o mini cassette con carretes y progreso en línea.
- **Cambio de modo desde el modo edición:** elige entre **Tocadiscos / Cassette** y **Full / Slim** en un clic desde el editor visual nativo de Home Assistant (o de forma dinámica mediante `theme_entity`).
- **Progreso en tiempo real:** calculado con `media_position`, `media_duration` y `media_position_updated_at`.
- **Tema claro y oscuro automático:** se adapta al instante a `hass.themes.darkMode` (ideal para cambios automáticos día/noche con `sun.sun`).
- **Lista para pantallas 3.5" (`320×480`):** usa `display_only: true` y `grid_options: { columns: 12 }` para encajar sin scroll ni recortes junto a la cabecera y alertas en vistas `sections`.

### Instalación rápida por HACS
1. Abre **HACS → (⋮) Repositorios personalizados**.
2. Añade `https://github.com/srsergi0/hacs-retro-music-card` en la categoría **Panel / Dashboard** (*Lovelace*).
3. Busca **Retro Music Card**, pulsa **Descargar** y recarga el navegador.
4. En tu panel entra en **Modo edición → Añadir tarjeta → Retro Music Card** y selecciona el tema que prefieras.

---

## Development & Testing

No build step or external runtime dependencies are required — [`retro-music-card.js`](./retro-music-card.js) is a standalone ES module.

```bash
npm test
```

## License

MIT © [srsergi0](https://github.com/srsergi0)
