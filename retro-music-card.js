/**
 * Retro Music Card — HACS Frontend Custom Card for Home Assistant
 *
 * Self-contained ES module Web Component featuring two pure SVG/CSS retro themes
 * ("turntable" and "cassette"), real-time playback progress, automatic light/dark
 * Home Assistant theme adaptation, HA 2026 Sections grid support, and a native
 * visual configuration editor (getConfigForm).
 *
 * Designed to fit cleanly on compact displays (such as 320x480 @ 0.75 scale)
 * as well as desktop and mobile dashboards, with zero external dependencies and
 * zero emoji glyphs.
 */

export const CARD_VERSION = "1.1.0";
export const CARD_TAG = "retro-music-card";

const VALID_THEMES = ["turntable", "cassette"];
const VALID_LAYOUTS = ["full", "slim"];

const THEME_ALIASES = {
  turntable: "turntable",
  tocadiscos: "turntable",
  vinyl: "turntable",
  vinilo: "turntable",
  record: "turntable",
  disco: "turntable",
  cassette: "cassette",
  casete: "cassette",
  tape: "cassette",
  cinta: "cassette",
  walkman: "cassette",
};

// Home Assistant MediaPlayerEntityFeature bitmask flags
export const FEATURE_PAUSE = 1;
export const FEATURE_SEEK = 2;
export const FEATURE_PREVIOUS_TRACK = 16;
export const FEATURE_NEXT_TRACK = 32;
export const FEATURE_PLAY = 16384;

// Cassette reel physical radii inside the SVG viewBox (full: 360x236, slim: 108x76)
export const REEL_MIN_RADIUS = 18.5;
export const REEL_MAX_RADIUS = 43.5;
export const SLIM_REEL_MIN_RADIUS = 7.4;
export const SLIM_REEL_MAX_RADIUS = 15.6;

/**
 * Normalize a layout string to "full" | "slim".
 */
export function normalizeLayout(value) {
  if (typeof value !== "string") return "full";
  const key = value.trim().toLowerCase();
  if (VALID_LAYOUTS.includes(key)) return key;
  if (key === "compact" || key === "mini" || key === "bar") return "slim";
  return "full";
}

/**
 * Normalize a theme string or alias to "turntable" | "cassette" | null.
 */
export function normalizeTheme(value) {
  if (typeof value !== "string") return null;
  const key = value.trim().toLowerCase();
  if (key in THEME_ALIASES) return THEME_ALIASES[key];
  if (key.includes("turntable") || key.includes("tocadisco") || key.includes("vinil") || key.includes("vinyl")) {
    return "turntable";
  }
  if (key.includes("cassette") || key.includes("caset") || key.includes("tape") || key.includes("cinta")) {
    return "cassette";
  }
  return null;
}

/**
 * Resolve the active theme given config, hass states, and optional local override.
 */
export function resolveTheme(config, hass, localOverride = null) {
  if (config?.theme_entity && hass?.states?.[config.theme_entity]) {
    const raw = hass.states[config.theme_entity].state;
    const mapped = normalizeTheme(raw);
    if (mapped) return mapped;
  }
  if (localOverride && VALID_THEMES.includes(localOverride)) {
    return localOverride;
  }
  return normalizeTheme(config?.theme) || "turntable";
}

/**
 * Compute real-time playback progress from HA media_player state object.
 */
export function computePlaybackProgress(stateObj, nowMs = Date.now()) {
  if (!stateObj) {
    return { position: 0, duration: 0, progress: 0, hasDuration: false };
  }
  const attrs = stateObj.attributes || {};
  const duration = Number(attrs.media_duration);
  const basePos = Number(attrs.media_position);
  const hasDuration = Number.isFinite(duration) && duration > 0;
  let position = Number.isFinite(basePos) && basePos >= 0 ? basePos : 0;

  if (stateObj.state === "playing" && attrs.media_position_updated_at) {
    const updatedMs = Date.parse(attrs.media_position_updated_at);
    if (Number.isFinite(updatedMs)) {
      const elapsedSec = (nowMs - updatedMs) / 1000;
      if (elapsedSec > 0) {
        position += elapsedSec;
      }
    }
  }

  if (hasDuration) {
    position = Math.max(0, Math.min(duration, position));
  } else {
    position = Math.max(0, position);
  }

  const progress = hasDuration ? Math.max(0, Math.min(1, position / duration)) : 0;
  return { position, duration: hasDuration ? duration : 0, progress, hasDuration };
}

/**
 * Format seconds as M:SS or H:MM:SS.
 */
export function formatDuration(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const total = Math.floor(seconds);
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  const pad = (n) => String(n).padStart(2, "0");
  return hrs > 0 ? `${hrs}:${pad(mins)}:${pad(secs)}` : `${mins}:${pad(secs)}`;
}

/**
 * Calculate physically accurate supply (left) and take-up (right) cassette tape pack
 * radii preserving total tape cross-sectional area as progress goes from 0 to 1.
 */
export function computeCassetteRadii(progress, minR = REEL_MIN_RADIUS, maxR = REEL_MAX_RADIUS) {
  const p = Number.isFinite(progress) ? Math.max(0, Math.min(1, progress)) : 0;
  const spanSq = maxR * maxR - minR * minR;
  const left = Math.sqrt(minR * minR + (1 - p) * spanSq);
  const right = Math.sqrt(minR * minR + p * spanSq);
  return {
    left: Number(left.toFixed(2)),
    right: Number(right.toFixed(2)),
  };
}

/**
 * Compute tonearm rotation angle in degrees.
 * Rest position: 0deg (parked on armrest cradle).
 * Playing position: sweeps smoothly from 29deg (outer groove) to 43deg (inner groove).
 */
export function computeTonearmAngle(state, progress, layout = "full") {
  if (state !== "playing") return 0;
  const p = Number.isFinite(progress) ? Math.max(0, Math.min(1, progress)) : 0;
  if (layout === "slim") {
    return Number((23 + p * 11).toFixed(2));
  }
  return Number((29 + p * 14).toFixed(2));
}

function escapeHtml(text) {
  return String(text ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function getLocaleStrings(hass) {
  const lang = (hass?.language || hass?.locale?.language || "es").toLowerCase();
  if (lang.startsWith("es")) {
    return {
      playing: "Reproduciendo",
      paused: "Pausado",
      idle: "Sin reproducción",
      unavailable: "No disponible",
      unknown: "Desconocido",
      turntable: "Tocadiscos",
      cassette: "Cassette",
      switchTheme: "Cambiar tema visual",
      previous: "Anterior",
      playPause: "Reproducir o pausar",
      next: "Siguiente",
      seek: "Progreso de reproducción",
      noEntity: "Configura una entidad media_player",
    };
  }
  return {
    playing: "Playing",
    paused: "Paused",
    idle: "Not playing",
    unavailable: "Unavailable",
    unknown: "Unknown",
    turntable: "Turntable",
    cassette: "Cassette",
    switchTheme: "Switch visual theme",
    previous: "Previous",
    playPause: "Play or pause",
    next: "Next",
    seek: "Playback progress",
    noEntity: "Configure a media_player entity",
  };
}

const STYLES = `
:host {
  display: block;
  box-sizing: border-box;
  --rmc-accent: var(--primary-color, #e06b3c);
}

*, *::before, *::after {
  box-sizing: border-box;
}

ha-card {
  display: block;
  position: relative;
  overflow: hidden;
  border-radius: var(--ha-card-border-radius, 16px);
  background: var(--ha-card-background, var(--card-background-color, #ffffff));
  border: 1px solid var(--ha-card-border-color, var(--divider-color, rgba(127, 127, 127, 0.18)));
  color: var(--primary-text-color, #1c1e21);
  transition: background-color 0.3s ease, border-color 0.3s ease, color 0.3s ease;
}

.rmc-shell {
  display: flex;
  flex-direction: column;
  padding: 12px 14px 13px;
  gap: 10px;
}

.rmc-shell.compact {
  padding: 9px 12px 10px;
  gap: 7px;
}

/* Theme palette tokens: Light Mode */
.rmc-shell[data-mode="light"] {
  --rmc-stage-bg-1: #edf0f5;
  --rmc-stage-bg-2: #dfe4ec;
  --rmc-stage-border: rgba(15, 23, 42, 0.09);
  --rmc-stage-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.85), inset 0 -1px 3px rgba(15, 23, 42, 0.07);
  --rmc-metal-1: #eef1f5;
  --rmc-metal-2: #bfc6d1;
  --rmc-metal-3: #8a94a4;
  --rmc-metal-dark: #4b5563;
  --rmc-plinth-ink: rgba(30, 41, 59, 0.56);
  --rmc-cassette-shell-1: #f1ede4;
  --rmc-cassette-shell-2: #ded7c9;
  --rmc-cassette-edge: rgba(45, 38, 28, 0.18);
  --rmc-cassette-bevel: rgba(255, 255, 255, 0.72);
  --rmc-cassette-bridge-1: #d5cebf;
  --rmc-cassette-bridge-2: #c5bdb0;
  --rmc-cassette-label-bg: #fbf9f4;
  --rmc-cassette-label-ink: #1e2024;
  --rmc-cassette-label-sub: #5c606a;
  --rmc-cassette-label-rule: rgba(30, 32, 36, 0.12);
  --rmc-cassette-screw-1: #c8ccd4;
  --rmc-cassette-screw-2: #7e8591;
  --rmc-window-bg: #17191f;
  --rmc-reel-hub: #f3f1ec;
  --rmc-reel-hub-stroke: #a5a198;
  --rmc-progress-track: rgba(15, 23, 42, 0.11);
  --rmc-pill-bg: rgba(15, 23, 42, 0.06);
  --rmc-pill-border: rgba(15, 23, 42, 0.09);
  --rmc-btn-bg: rgba(15, 23, 42, 0.06);
  --rmc-btn-hover: rgba(15, 23, 42, 0.12);
  --rmc-selector-bg: rgba(255, 255, 255, 0.78);
  --rmc-selector-border: rgba(15, 23, 42, 0.12);
  --rmc-selector-active-bg: var(--rmc-accent);
  --rmc-selector-active-fg: #ffffff;
}

/* Theme palette tokens: Dark Mode */
.rmc-shell[data-mode="dark"] {
  --rmc-stage-bg-1: #1c2028;
  --rmc-stage-bg-2: #12151b;
  --rmc-stage-border: rgba(255, 255, 255, 0.08);
  --rmc-stage-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.07), inset 0 -2px 6px rgba(0, 0, 0, 0.45);
  --rmc-metal-1: #d4dbe6;
  --rmc-metal-2: #8f99a8;
  --rmc-metal-3: #4d5563;
  --rmc-metal-dark: #252a34;
  --rmc-plinth-ink: rgba(226, 232, 240, 0.46);
  --rmc-cassette-shell-1: #2a2e38;
  --rmc-cassette-shell-2: #1c1f27;
  --rmc-cassette-edge: rgba(255, 255, 255, 0.11);
  --rmc-cassette-bevel: rgba(255, 255, 255, 0.08);
  --rmc-cassette-bridge-1: #232730;
  --rmc-cassette-bridge-2: #181b22;
  --rmc-cassette-label-bg: #f4efe4;
  --rmc-cassette-label-ink: #1a1c20;
  --rmc-cassette-label-sub: #545963;
  --rmc-cassette-label-rule: rgba(26, 28, 32, 0.13);
  --rmc-cassette-screw-1: #6b7280;
  --rmc-cassette-screw-2: #2f343f;
  --rmc-window-bg: #0c0e13;
  --rmc-reel-hub: #e7e4dc;
  --rmc-reel-hub-stroke: #8d8980;
  --rmc-progress-track: rgba(255, 255, 255, 0.14);
  --rmc-pill-bg: rgba(255, 255, 255, 0.07);
  --rmc-pill-border: rgba(255, 255, 255, 0.10);
  --rmc-btn-bg: rgba(255, 255, 255, 0.08);
  --rmc-btn-hover: rgba(255, 255, 255, 0.15);
  --rmc-selector-bg: rgba(18, 21, 27, 0.80);
  --rmc-selector-border: rgba(255, 255, 255, 0.12);
  --rmc-selector-active-bg: var(--rmc-accent);
  --rmc-selector-active-fg: #ffffff;
}

/* Visual stage */
.rmc-stage {
  position: relative;
  width: 100%;
  border-radius: 13px;
  background: linear-gradient(155deg, var(--rmc-stage-bg-1) 0%, var(--rmc-stage-bg-2) 100%);
  border: 1px solid var(--rmc-stage-border);
  box-shadow: var(--rmc-stage-shadow);
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
  aspect-ratio: 360 / 236;
}

.rmc-shell.compact .rmc-stage {
  aspect-ratio: 360 / 218;
}

.rmc-stage svg.rmc-deck {
  width: 100%;
  height: 100%;
  display: block;
}

/* Theme selector header bar (only shown when show_theme_selector is true) */
.rmc-topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 0 2px;
}

.rmc-topbar-label {
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--secondary-text-color);
  opacity: 0.82;
}

.rmc-theme-switcher {
  display: inline-flex;
  gap: 2px;
  padding: 2px;
  border-radius: 999px;
  background: var(--rmc-pill-bg);
  border: 1px solid var(--rmc-pill-border);
}

.rmc-theme-btn {
  appearance: none;
  border: none;
  margin: 0;
  padding: 4px 9px;
  border-radius: 999px;
  background: transparent;
  color: var(--secondary-text-color, #6b7280);
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  transition: background-color 0.2s ease, color 0.2s ease;
}

.rmc-theme-btn:hover {
  color: var(--primary-text-color, #111827);
}

.rmc-theme-btn.active {
  background: var(--rmc-selector-active-bg);
  color: var(--rmc-selector-active-fg);
}

.rmc-theme-btn svg {
  width: 15px;
  height: 15px;
  display: block;
}

/* Smooth GPU-friendly rotations that freeze seamlessly on pause */
@keyframes rmc-spin {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}

.rmc-vinyl-spin {
  transform-box: view-box;
  transform-origin: 146px 118px;
  animation: rmc-spin 9.5s linear infinite;
  animation-play-state: paused;
}

.rmc-shell[data-state="playing"] .rmc-vinyl-spin {
  animation-play-state: running;
}

.rmc-tonearm-pivot {
  transform-box: view-box;
  transform-origin: 304px 48px;
  transition: transform 0.85s cubic-bezier(0.34, 1.12, 0.64, 1);
}

.rmc-reel-left {
  transform-box: view-box;
  transform-origin: 106px 134px;
  animation: rmc-spin 3.8s linear infinite;
  animation-play-state: paused;
}

.rmc-reel-right {
  transform-box: view-box;
  transform-origin: 254px 134px;
  animation: rmc-spin 3.8s linear infinite;
  animation-play-state: paused;
}

.rmc-shell[data-state="playing"] .rmc-reel-left,
.rmc-shell[data-state="playing"] .rmc-reel-right {
  animation-play-state: running;
}

/* Slim layout animations & structure */
.rmc-slim-vinyl-spin {
  transform-box: view-box;
  transform-origin: 36px 38px;
  animation: rmc-spin 9.5s linear infinite;
  animation-play-state: paused;
}

.rmc-shell[data-state="playing"] .rmc-slim-vinyl-spin {
  animation-play-state: running;
}

.rmc-slim-tonearm-pivot {
  transform-box: view-box;
  transform-origin: 74px 16px;
  transition: transform 0.8s cubic-bezier(0.34, 1.12, 0.64, 1);
}

.rmc-slim-reel-left {
  transform-box: view-box;
  transform-origin: 34px 46px;
  animation: rmc-spin 3.8s linear infinite;
  animation-play-state: paused;
}

.rmc-slim-reel-right {
  transform-box: view-box;
  transform-origin: 74px 46px;
  animation: rmc-spin 3.8s linear infinite;
  animation-play-state: paused;
}

.rmc-shell[data-state="playing"] .rmc-slim-reel-left,
.rmc-shell[data-state="playing"] .rmc-slim-reel-right {
  animation-play-state: running;
}

.rmc-shell.slim {
  padding: 9px 12px;
  gap: 7px;
}

.rmc-shell.slim.compact {
  padding: 7px 10px;
  gap: 5px;
}

.rmc-slim-row {
  display: flex;
  align-items: center;
  gap: 11px;
  min-width: 0;
}

.rmc-slim-deck {
  flex-shrink: 0;
  border-radius: 10px;
  background: linear-gradient(155deg, var(--rmc-stage-bg-1) 0%, var(--rmc-stage-bg-2) 100%);
  border: 1px solid var(--rmc-stage-border);
  box-shadow: var(--rmc-stage-shadow);
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
}

.rmc-slim-deck.turntable {
  width: 72px;
  height: 62px;
}

.rmc-slim-deck.cassette {
  width: 86px;
  height: 62px;
}

.rmc-slim-deck svg {
  width: 100%;
  height: 100%;
  display: block;
}

.rmc-slim-body {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.rmc-slim-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  min-width: 0;
}

.rmc-slim-title {
  font-size: 14.5px;
  font-weight: 700;
  line-height: 1.22;
  letter-spacing: -0.01em;
  color: var(--primary-text-color);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  min-width: 0;
}

.rmc-slim-status {
  display: inline-flex;
  align-items: center;
  flex-shrink: 0;
  opacity: 0.9;
}

.rmc-slim-sub {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  line-height: 1.25;
  color: var(--secondary-text-color);
  min-width: 0;
}

.rmc-slim-sub-text {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  min-width: 0;
}

.rmc-slim-source {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  flex-shrink: 0;
  color: var(--secondary-text-color);
  max-width: 45%;
}

.rmc-slim-source ha-icon {
  --mdc-icon-size: 13px;
  color: var(--rmc-accent);
  flex-shrink: 0;
}

.rmc-slim-progress {
  display: flex;
  align-items: center;
  gap: 7px;
  margin-top: 2px;
}

.rmc-slim-progress .rmc-progress-track {
  flex: 1;
  height: 4px;
}

.rmc-slim-progress .rmc-progress-fill::after {
  width: 8px;
  height: 8px;
  right: -3.5px;
}

.rmc-slim-time {
  font-size: 10.5px;
  font-weight: 500;
  font-variant-numeric: tabular-nums;
  color: var(--secondary-text-color);
  line-height: 1;
  flex-shrink: 0;
}

.rmc-slim-controls {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  flex-shrink: 0;
}

.rmc-slim-controls .rmc-ctrl-btn {
  width: 28px;
  height: 28px;
}

.rmc-slim-controls .rmc-ctrl-btn ha-icon {
  --mdc-icon-size: 16px;
}

.rmc-slim-controls .rmc-ctrl-btn.primary {
  width: 34px;
  height: 34px;
}

.rmc-slim-controls .rmc-ctrl-btn.primary ha-icon {
  --mdc-icon-size: 19px;
}

/* Status LED on turntable deck */
.rmc-led {
  transition: fill 0.35s ease, opacity 0.35s ease;
}

/* Metadata section */
.rmc-meta {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 2px;
  min-height: 44px;
  justify-content: center;
  padding: 0 4px;
}

.rmc-title {
  font-size: 18px;
  font-weight: 700;
  line-height: 1.24;
  letter-spacing: -0.015em;
  color: var(--primary-text-color);
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.rmc-shell.compact .rmc-title {
  font-size: 16.5px;
}

.rmc-subtitle {
  font-size: 13.5px;
  line-height: 1.3;
  color: var(--secondary-text-color);
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.rmc-artist {
  font-weight: 600;
  color: var(--primary-text-color);
  opacity: 0.84;
}

.rmc-album {
  font-style: italic;
  opacity: 0.82;
}

.rmc-dot {
  margin: 0 5px;
  opacity: 0.5;
}

/* Progress bar */
.rmc-progress-wrap {
  display: flex;
  flex-direction: column;
  gap: 5px;
  padding: 0 2px;
}

.rmc-progress-track {
  position: relative;
  width: 100%;
  height: 6px;
  border-radius: 999px;
  background: var(--rmc-progress-track);
  overflow: visible;
}

.rmc-progress-track.seekable {
  cursor: pointer;
}

.rmc-progress-fill {
  position: relative;
  height: 100%;
  width: 0%;
  border-radius: 999px;
  background: var(--rmc-accent);
  transition: width 0.25s linear;
}

.rmc-progress-fill::after {
  content: "";
  position: absolute;
  right: -4px;
  top: 50%;
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: var(--rmc-accent);
  box-shadow: 0 0 0 2px var(--ha-card-background, var(--card-background-color, #ffffff));
  transform: translateY(-50%) scale(0);
  transition: transform 0.2s ease;
}

.rmc-shell[data-state="playing"] .rmc-progress-fill::after,
.rmc-progress-track.seekable:hover .rmc-progress-fill::after {
  transform: translateY(-50%) scale(1);
}

.rmc-times {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 11.5px;
  font-weight: 500;
  font-variant-numeric: tabular-nums;
  color: var(--secondary-text-color);
  line-height: 1;
}

/* Footer row: speaker source & state pill */
.rmc-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-height: 26px;
}

.rmc-footer.centered {
  justify-content: center;
}

.rmc-source-badge,
.rmc-state-badge {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 10px;
  border-radius: 999px;
  background: var(--rmc-pill-bg);
  border: 1px solid var(--rmc-pill-border);
  font-size: 12px;
  font-weight: 500;
  color: var(--secondary-text-color);
  max-width: 62%;
  line-height: 1.1;
}

.rmc-source-text {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.rmc-source-badge ha-icon {
  --mdc-icon-size: 14px;
  flex-shrink: 0;
  color: var(--rmc-accent);
}

.rmc-state-badge {
  max-width: none;
  flex-shrink: 0;
}

.rmc-eq {
  width: 12px;
  height: 12px;
  display: inline-flex;
  align-items: flex-end;
  gap: 1.5px;
  flex-shrink: 0;
}

.rmc-eq span {
  display: block;
  width: 2.5px;
  border-radius: 1px;
  background: var(--rmc-accent);
  height: 4px;
}

@keyframes rmc-eq-bar {
  0%, 100% { height: 3px; }
  50% { height: 11px; }
}

.rmc-shell[data-state="playing"] .rmc-eq span:nth-child(1) {
  animation: rmc-eq-bar 0.72s ease-in-out infinite;
}
.rmc-shell[data-state="playing"] .rmc-eq span:nth-child(2) {
  animation: rmc-eq-bar 0.56s ease-in-out 0.15s infinite;
}
.rmc-shell[data-state="playing"] .rmc-eq span:nth-child(3) {
  animation: rmc-eq-bar 0.84s ease-in-out 0.3s infinite;
}

.rmc-state-icon {
  width: 12px;
  height: 12px;
  display: block;
  flex-shrink: 0;
  color: var(--secondary-text-color);
}

/* Playback controls (hidden when display_only or hide_controls) */
.rmc-controls {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 16px;
  padding-top: 2px;
}

.rmc-ctrl-btn {
  appearance: none;
  border: 1px solid var(--rmc-pill-border);
  margin: 0;
  width: 38px;
  height: 38px;
  border-radius: 50%;
  background: var(--rmc-btn-bg);
  color: var(--primary-text-color);
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  transition: transform 0.14s ease, background-color 0.2s ease, opacity 0.2s ease;
}

.rmc-ctrl-btn:hover {
  background: var(--rmc-btn-hover);
}

.rmc-ctrl-btn:active {
  transform: scale(0.93);
}

.rmc-ctrl-btn.primary {
  width: 44px;
  height: 44px;
  border-color: transparent;
  background: var(--rmc-accent);
  color: #ffffff;
  box-shadow: 0 3px 10px rgba(0, 0, 0, 0.18);
}

.rmc-ctrl-btn.primary:hover {
  filter: brightness(1.06);
}

.rmc-ctrl-btn:disabled {
  opacity: 0.35;
  cursor: default;
}

.rmc-ctrl-btn ha-icon {
  --mdc-icon-size: 20px;
}

.rmc-ctrl-btn.primary ha-icon {
  --mdc-icon-size: 24px;
}

.rmc-hidden {
  display: none !important;
}

.rmc-empty {
  padding: 20px;
  text-align: center;
  color: var(--secondary-text-color);
  font-size: 14px;
}
`;

function renderTurntableSvg(uid) {
  // Concentric realistic vinyl micro-grooves
  const grooveRadii = [96, 92, 88, 84, 80, 76, 72, 68, 64, 60, 56, 52, 48];
  const grooves = grooveRadii
    .map((r, idx) => {
      const opacity = idx % 3 === 0 ? 0.22 : 0.11;
      const stroke = idx % 2 === 0 ? "#ffffff" : "#9ca3af";
      return `<circle cx="146" cy="118" r="${r}" fill="none" stroke="${stroke}" stroke-width="0.6" stroke-opacity="${opacity}"/>`;
    })
    .join("");

  // Platter stroboscope dots around the outer aluminum rim
  const strobeDots = [];
  for (let i = 0; i < 48; i++) {
    const rad = (i * Math.PI * 2) / 48;
    const x = (146 + Math.cos(rad) * 105.5).toFixed(1);
    const y = (118 + Math.sin(rad) * 105.5).toFixed(1);
    strobeDots.push(`<circle cx="${x}" cy="${y}" r="0.9" fill="var(--rmc-metal-1)" opacity="0.65"/>`);
  }

  return `
  <svg class="rmc-deck" viewBox="0 0 360 236" role="img" aria-label="Turntable">
    <defs>
      <radialGradient id="${uid}-platter" cx="42%" cy="35%" r="65%">
        <stop offset="0%" stop-color="var(--rmc-metal-1)"/>
        <stop offset="70%" stop-color="var(--rmc-metal-2)"/>
        <stop offset="100%" stop-color="var(--rmc-metal-3)"/>
      </radialGradient>

      <radialGradient id="${uid}-vinyl" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="#191b20"/>
        <stop offset="55%" stop-color="#0f1115"/>
        <stop offset="88%" stop-color="#16181e"/>
        <stop offset="100%" stop-color="#090a0d"/>
      </radialGradient>

      <linearGradient id="${uid}-sheen" x1="15%" y1="10%" x2="85%" y2="90%">
        <stop offset="0%" stop-color="#ffffff" stop-opacity="0"/>
        <stop offset="36%" stop-color="#ffffff" stop-opacity="0"/>
        <stop offset="47%" stop-color="#ffffff" stop-opacity="0.16"/>
        <stop offset="50%" stop-color="#ffffff" stop-opacity="0.24"/>
        <stop offset="53%" stop-color="#ffffff" stop-opacity="0.14"/>
        <stop offset="64%" stop-color="#ffffff" stop-opacity="0"/>
        <stop offset="100%" stop-color="#ffffff" stop-opacity="0"/>
      </linearGradient>

      <linearGradient id="${uid}-sheen-2" x1="85%" y1="12%" x2="15%" y2="88%">
        <stop offset="0%" stop-color="#ffffff" stop-opacity="0"/>
        <stop offset="44%" stop-color="#ffffff" stop-opacity="0"/>
        <stop offset="50%" stop-color="#ffffff" stop-opacity="0.09"/>
        <stop offset="56%" stop-color="#ffffff" stop-opacity="0"/>
        <stop offset="100%" stop-color="#ffffff" stop-opacity="0"/>
      </linearGradient>

      <linearGradient id="${uid}-arm-metal" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stop-color="#8b94a3"/>
        <stop offset="45%" stop-color="#f3f5f8"/>
        <stop offset="100%" stop-color="#6c7585"/>
      </linearGradient>

      <radialGradient id="${uid}-gimbal" cx="38%" cy="32%" r="68%">
        <stop offset="0%" stop-color="var(--rmc-metal-1)"/>
        <stop offset="62%" stop-color="var(--rmc-metal-2)"/>
        <stop offset="100%" stop-color="var(--rmc-metal-3)"/>
      </radialGradient>

      <radialGradient id="${uid}-label-fallback" cx="35%" cy="30%" r="72%">
        <stop offset="0%" stop-color="var(--rmc-accent)"/>
        <stop offset="100%" stop-color="#2b2f3a"/>
      </radialGradient>

      <filter id="${uid}-drop" x="-15%" y="-15%" width="130%" height="130%">
        <feDropShadow dx="0" dy="4" stdDeviation="4.5" flood-color="#000000" flood-opacity="0.34"/>
      </filter>

      <filter id="${uid}-arm-shadow" x="-30%" y="-20%" width="160%" height="150%">
        <feDropShadow dx="2" dy="4" stdDeviation="2.6" flood-color="#000000" flood-opacity="0.38"/>
      </filter>

      <clipPath id="${uid}-label-clip">
        <circle cx="146" cy="118" r="41"/>
      </clipPath>
    </defs>

    <!-- Subtle plinth corner bolts -->
    <g opacity="0.45">
      <circle cx="15" cy="15" r="2.5" fill="var(--rmc-metal-3)"/>
      <circle cx="15" cy="222" r="2.5" fill="var(--rmc-metal-3)"/>
      <circle cx="345" cy="222" r="2.5" fill="var(--rmc-metal-3)"/>
    </g>

    <!-- Pitch / speed markings at bottom-left, clear of platter rim -->
    <g>
      <circle class="rmc-led" data-ref="led" cx="18" cy="209" r="3.4" fill="#6b7280"/>
      <circle data-ref="led-halo" cx="18" cy="209" r="7" fill="var(--rmc-accent)" opacity="0"/>
      <text x="27" y="212" font-size="8" font-weight="700" letter-spacing="0.7"
            fill="var(--rmc-plinth-ink)" font-family="ui-monospace, SFMono-Regular, Menlo, monospace">33⅓ RPM</text>
    </g>

    <!-- Platter base & stroboscope bevel -->
    <g filter="url(#${uid}-drop)">
      <circle cx="146" cy="118" r="108" fill="url(#${uid}-platter)" stroke="var(--rmc-metal-3)" stroke-width="1"/>
      <circle cx="146" cy="118" r="103" fill="#0d0e12"/>
      ${strobeDots.join("")}
    </g>

    <!-- Rotating vinyl disc + album artwork label -->
    <g class="rmc-vinyl-spin">
      <circle cx="146" cy="118" r="100" fill="url(#${uid}-vinyl)"/>
      <circle cx="146" cy="118" r="99.2" fill="none" stroke="rgba(255,255,255,0.14)" stroke-width="0.9"/>
      ${grooves}
      <!-- Subtle groove marker dot so rotation is perceptible even without artwork -->
      <path d="M 146 22 A 96 96 0 0 1 214 50" fill="none" stroke="rgba(255,255,255,0.08)" stroke-width="1.2"/>
      <path d="M 146 214 A 96 96 0 0 1 78 186" fill="none" stroke="rgba(255,255,255,0.08)" stroke-width="1.2"/>

      <!-- Lead-out runout band -->
      <circle cx="146" cy="118" r="44.5" fill="none" stroke="rgba(255,255,255,0.16)" stroke-width="0.7"/>

      <!-- Vintage fallback record label (visible when no artwork) -->
      <g data-ref="label-fallback">
        <circle cx="146" cy="118" r="41" fill="url(#${uid}-label-fallback)"/>
        <circle cx="146" cy="118" r="36.5" fill="none" stroke="rgba(255,255,255,0.38)" stroke-width="0.9"/>
        <text x="146" y="97" text-anchor="middle" font-size="6.8" font-weight="700" letter-spacing="1.4"
              fill="rgba(255,255,255,0.88)" font-family="system-ui, -apple-system, sans-serif">HI-FI STEREO</text>
        <line x1="120" y1="103" x2="172" y2="103" stroke="rgba(255,255,255,0.35)" stroke-width="0.7"/>
        <text x="146" y="143" text-anchor="middle" font-size="6.5" font-weight="600" letter-spacing="1.1"
              fill="rgba(255,255,255,0.78)" font-family="ui-monospace, monospace">SIDE A · 33⅓</text>
      </g>

      <!-- Album artwork circular label -->
      <image data-ref="vinyl-art" x="105" y="77" width="82" height="82"
             clip-path="url(#${uid}-label-clip)" preserveAspectRatio="xMidYMid slice"
             style="display:none"/>

      <!-- Inner label rim & metallic center spindle -->
      <circle cx="146" cy="118" r="41" fill="none" stroke="rgba(0,0,0,0.42)" stroke-width="1.2"/>
      <circle cx="146" cy="118" r="40" fill="none" stroke="rgba(255,255,255,0.18)" stroke-width="0.7"/>
      <circle cx="146" cy="118" r="7.5" fill="rgba(0,0,0,0.28)"/>
      <circle cx="146" cy="118" r="5.2" fill="url(#${uid}-gimbal)" stroke="rgba(0,0,0,0.45)" stroke-width="0.8"/>
      <circle cx="146" cy="118" r="2.2" fill="#111318"/>
    </g>

    <!-- Stationary specular overhead light reflections over the vinyl grooves -->
    <g pointer-events="none">
      <circle cx="146" cy="118" r="99.5" fill="url(#${uid}-sheen)"/>
      <circle cx="146" cy="118" r="99.5" fill="url(#${uid}-sheen-2)"/>
      <circle cx="146" cy="118" r="41.5" fill="none" stroke="rgba(255,255,255,0.06)" stroke-width="1"/>
    </g>

    <!-- Stationary tonearm armrest post -->
    <g>
      <circle cx="299" cy="176" r="7" fill="var(--rmc-metal-dark)" stroke="var(--rmc-metal-2)" stroke-width="1"/>
      <rect x="292" y="172.5" width="14" height="5" rx="2.5" fill="#1f232c" stroke="var(--rmc-metal-2)" stroke-width="0.7"/>
    </g>

    <!-- Stationary tonearm gimbal housing -->
    <g filter="url(#${uid}-drop)">
      <circle cx="304" cy="48" r="25" fill="url(#${uid}-gimbal)" stroke="var(--rmc-metal-3)" stroke-width="1"/>
      <circle cx="304" cy="48" r="19" fill="#1e222b" stroke="rgba(255,255,255,0.16)" stroke-width="0.8"/>
      <circle cx="304" cy="48" r="13.5" fill="url(#${uid}-gimbal)"/>
    </g>

    <!-- Cue lever detail -->
    <line x1="279" y1="60" x2="269" y2="66" stroke="var(--rmc-metal-2)" stroke-width="2.4" stroke-linecap="round"/>
    <circle cx="268" cy="66.5" r="2.5" fill="var(--rmc-metal-dark)"/>

    <!-- Animated Tonearm assembly pivoting around (304, 48) -->
    <g class="rmc-tonearm-pivot" data-ref="tonearm" filter="url(#${uid}-arm-shadow)">
      <!-- Rear counterweight -->
      <rect x="297" y="16" width="14" height="17" rx="3" fill="#232732" stroke="var(--rmc-metal-1)" stroke-width="0.9"/>
      <line x1="297.5" y1="21" x2="310.5" y2="21" stroke="var(--rmc-metal-2)" stroke-width="1.2"/>
      <line x1="297.5" y1="28" x2="310.5" y2="28" stroke="var(--rmc-metal-2)" stroke-width="0.9"/>

      <!-- Pivot shaft & S-shaped brushed aluminum tube -->
      <path d="M 304 33 L 304 128 C 304 146 299 158 295 170"
            fill="none" stroke="url(#${uid}-arm-metal)" stroke-width="4.4" stroke-linecap="round"/>
      <path d="M 303.2 35 L 303.2 128 C 303.2 145 298.4 157 294.4 169"
            fill="none" stroke="rgba(255,255,255,0.55)" stroke-width="1" stroke-linecap="round"/>

      <!-- Gimbal center cap -->
      <circle cx="304" cy="48" r="7.5" fill="#262b36" stroke="var(--rmc-metal-1)" stroke-width="1.2"/>
      <circle cx="304" cy="48" r="3" fill="var(--rmc-metal-1)"/>

      <!-- Angled headshell & cartridge -->
      <g transform="translate(294, 173) rotate(18)">
        <!-- Finger lift -->
        <path d="M 4 -2 L 12 3" fill="none" stroke="var(--rmc-metal-1)" stroke-width="1.7" stroke-linecap="round"/>
        <!-- Headshell body -->
        <rect x="-5.5" y="-4" width="11" height="23" rx="2.4" fill="#181b22" stroke="var(--rmc-metal-2)" stroke-width="0.9"/>
        <!-- Cartridge accent stripe & gold stylus tip -->
        <rect x="-3.2" y="9" width="6.4" height="7" rx="1" fill="var(--rmc-accent)"/>
        <rect x="-1.5" y="16" width="3" height="4.2" rx="0.8" fill="#eab308"/>
      </g>
    </g>
  </svg>`;
}

function renderCassetteSvg(uid) {
  const renderScrew = (cx, cy) => `
    <g>
      <circle cx="${cx}" cy="${cy}" r="4.6" fill="url(#${uid}-screw)" stroke="rgba(0,0,0,0.35)" stroke-width="0.7"/>
      <line x1="${cx - 2.3}" y1="${cy - 2.3}" x2="${cx + 2.3}" y2="${cy + 2.3}" stroke="rgba(0,0,0,0.45)" stroke-width="1.1" stroke-linecap="round"/>
      <line x1="${cx + 2.3}" y1="${cy - 2.3}" x2="${cx - 2.3}" y2="${cy + 2.3}" stroke="rgba(0,0,0,0.45)" stroke-width="1.1" stroke-linecap="round"/>
    </g>`;

  const renderReelHub = (cx, cy, cls) => {
    const teeth = [];
    for (let i = 0; i < 6; i++) {
      const deg = i * 60;
      teeth.push(
        `<rect x="${cx - 1.5}" y="${cy - 11.2}" width="3" height="4.2" rx="0.8" fill="var(--rmc-window-bg)" transform="rotate(${deg} ${cx} ${cy})"/>`
      );
    }
    const spokes = [];
    for (let i = 0; i < 3; i++) {
      const deg = i * 120 + 15;
      spokes.push(
        `<path d="M ${cx - 3.5} ${cy - 12.2} L ${cx + 3.5} ${cy - 12.2} L ${cx + 4.4} ${cy - 16.4} L ${cx - 4.4} ${cy - 16.4} Z" fill="var(--rmc-window-bg)" opacity="0.58" transform="rotate(${deg} ${cx} ${cy})"/>`
      );
    }
    return `
      <g class="${cls}">
        <circle cx="${cx}" cy="${cy}" r="18" fill="var(--rmc-reel-hub)" stroke="var(--rmc-reel-hub-stroke)" stroke-width="1.1"/>
        ${spokes.join("")}
        <circle cx="${cx}" cy="${cy}" r="11" fill="var(--rmc-window-bg)"/>
        <circle cx="${cx}" cy="${cy}" r="11.5" fill="none" stroke="var(--rmc-reel-hub)" stroke-width="1.6"/>
        ${teeth.join("")}
        <circle cx="${cx}" cy="${cy}" r="6.4" fill="var(--rmc-window-bg)" stroke="var(--rmc-reel-hub-stroke)" stroke-width="0.9"/>
      </g>`;
  };

  return `
  <svg class="rmc-deck" viewBox="0 0 360 236" role="img" aria-label="Retro Cassette">
    <defs>
      <linearGradient id="${uid}-shell" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stop-color="var(--rmc-cassette-shell-1)"/>
        <stop offset="100%" stop-color="var(--rmc-cassette-shell-2)"/>
      </linearGradient>

      <linearGradient id="${uid}-bridge" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stop-color="var(--rmc-cassette-bridge-1)"/>
        <stop offset="100%" stop-color="var(--rmc-cassette-bridge-2)"/>
      </linearGradient>

      <radialGradient id="${uid}-screw" cx="35%" cy="30%" r="70%">
        <stop offset="0%" stop-color="var(--rmc-cassette-screw-1)"/>
        <stop offset="100%" stop-color="var(--rmc-cassette-screw-2)"/>
      </radialGradient>

      <radialGradient id="${uid}-tape-pack" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="#3f271b"/>
        <stop offset="55%" stop-color="#2c1a12"/>
        <stop offset="85%" stop-color="#3d2419"/>
        <stop offset="100%" stop-color="#1e110c"/>
      </radialGradient>

      <linearGradient id="${uid}-glass" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#ffffff" stop-opacity="0.14"/>
        <stop offset="45%" stop-color="#ffffff" stop-opacity="0.02"/>
        <stop offset="100%" stop-color="#ffffff" stop-opacity="0.08"/>
      </linearGradient>

      <filter id="${uid}-shell-shadow" x="-8%" y="-8%" width="116%" height="122%">
        <feDropShadow dx="0" dy="3.5" stdDeviation="3.5" flood-color="#000000" flood-opacity="0.24"/>
      </filter>

      <clipPath id="${uid}-window-clip">
        <rect x="46" y="103" width="268" height="62" rx="9"/>
      </clipPath>

      <clipPath id="${uid}-art-clip">
        <rect x="38" y="27" width="54" height="54" rx="5"/>
      </clipPath>

      <clipPath id="${uid}-label-text-clip">
        <rect x="100" y="44" width="222" height="39"/>
      </clipPath>
    </defs>

    <!-- Main Cassette Shell -->
    <g filter="url(#${uid}-shell-shadow)">
      <rect x="14" y="8" width="332" height="212" rx="14" fill="url(#${uid}-shell)" stroke="var(--rmc-cassette-edge)" stroke-width="1.2"/>
      <rect x="16" y="10" width="328" height="208" rx="12.5" fill="none" stroke="var(--rmc-cassette-bevel)" stroke-width="0.9"/>

      <!-- Recessed outer label frame -->
      <rect x="28" y="18" width="304" height="156" rx="8" fill="none" stroke="var(--rmc-cassette-edge)" stroke-width="1"/>
    </g>

    <!-- Corner Screws -->
    ${renderScrew(24, 19)}
    ${renderScrew(336, 19)}
    ${renderScrew(24, 209)}
    ${renderScrew(336, 209)}

    <!-- Upper Printed Cassette Label -->
    <g>
      <rect x="31" y="21" width="298" height="75" rx="6" fill="var(--rmc-cassette-label-bg)" stroke="var(--rmc-cassette-label-rule)" stroke-width="0.9"/>

      <!-- Retro accent stripes across bottom of label -->
      <rect x="31" y="85" width="298" height="5.5" fill="var(--rmc-accent)" opacity="0.9"/>
      <rect x="31" y="91.5" width="298" height="2.2" fill="#d97706" opacity="0.72"/>

      <!-- Artwork fallback badge inside label -->
      <g data-ref="cassette-art-fallback">
        <rect x="38" y="27" width="54" height="54" rx="5" fill="var(--rmc-accent)" opacity="0.16" stroke="var(--rmc-accent)" stroke-width="1"/>
        <circle cx="65" cy="54" r="15" fill="none" stroke="var(--rmc-accent)" stroke-width="2"/>
        <circle cx="65" cy="54" r="5" fill="var(--rmc-accent)"/>
      </g>

      <!-- Album cover thumbnail inside label -->
      <image data-ref="cassette-art" x="38" y="27" width="54" height="54"
             clip-path="url(#${uid}-art-clip)" preserveAspectRatio="xMidYMid slice"
             style="display:none"/>
      <rect x="38" y="27" width="54" height="54" rx="5" fill="none" stroke="rgba(0,0,0,0.14)" stroke-width="0.8"/>

      <!-- Side A badge & Hi-Fi index header -->
      <rect x="101" y="27" width="28" height="14" rx="3" fill="var(--rmc-cassette-label-ink)"/>
      <text x="115" y="36.8" text-anchor="middle" font-size="8.2" font-weight="800" letter-spacing="0.6"
            fill="var(--rmc-cassette-label-bg)" font-family="system-ui, -apple-system, sans-serif">A</text>
      <text x="135" y="36.8" font-size="8" font-weight="700" letter-spacing="1.1"
            fill="var(--rmc-cassette-label-sub)" font-family="ui-monospace, SFMono-Regular, Menlo, monospace">HI-FI · C-90</text>
      <text data-ref="cassette-source" x="321" y="36.8" text-anchor="end" font-size="7.8" font-weight="700" letter-spacing="0.6"
            fill="var(--rmc-accent)" font-family="ui-monospace, SFMono-Regular, Menlo, monospace">STEREO</text>

      <!-- Ruled vintage label lines -->
      <line x1="101" y1="45" x2="321" y2="45" stroke="var(--rmc-cassette-label-rule)" stroke-width="0.8"/>
      <line x1="101" y1="64" x2="321" y2="64" stroke="var(--rmc-cassette-label-rule)" stroke-width="0.8"/>

      <!-- Label text: Title & Artist -->
      <g clip-path="url(#${uid}-label-text-clip)">
        <text data-ref="cassette-title" x="102" y="59.5" font-size="12.5" font-weight="700"
              fill="var(--rmc-cassette-label-ink)" font-family="system-ui, -apple-system, sans-serif">Sin reproducción</text>
        <text data-ref="cassette-artist" x="102" y="77.5" font-size="10.2" font-weight="500"
              fill="var(--rmc-cassette-label-sub)" font-family="system-ui, -apple-system, sans-serif"></text>
      </g>
    </g>

    <!-- Central Tape Window -->
    <g>
      <rect x="44" y="101" width="272" height="66" rx="10" fill="#0d0f14" stroke="var(--rmc-cassette-edge)" stroke-width="1.2"/>

      <!-- Clipped interior: tape packs, magnetic ribbon, spools, guide pins -->
      <g clip-path="url(#${uid}-window-clip)">
        <rect x="46" y="103" width="268" height="62" fill="var(--rmc-window-bg)"/>

        <!-- Left and Right dynamic magnetic tape packs (radius updated with real-time progress) -->
        <circle data-ref="tape-left" cx="106" cy="134" r="36" fill="url(#${uid}-tape-pack)" stroke="#5b3928" stroke-width="1"/>
        <circle data-ref="tape-left-ring" cx="106" cy="134" r="28" fill="none" stroke="rgba(255,255,255,0.08)" stroke-width="0.7"/>

        <circle data-ref="tape-right" cx="254" cy="134" r="24" fill="url(#${uid}-tape-pack)" stroke="#5b3928" stroke-width="1"/>
        <circle data-ref="tape-right-ring" cx="254" cy="134" r="21" fill="none" stroke="rgba(255,255,255,0.08)" stroke-width="0.7"/>

        <!-- Visible magnetic tape ribbon stretched between supply and take-up packs -->
        <path data-ref="tape-ribbon" d="M 106 164 L 144 161 L 216 161 L 254 158"
              fill="none" stroke="#6f4632" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
        <path data-ref="tape-ribbon-sheen" d="M 106 164 L 144 161 L 216 161 L 254 158"
              fill="none" stroke="rgba(255,220,195,0.28)" stroke-width="0.7" stroke-linecap="round" stroke-linejoin="round"/>

        <!-- Internal tape guide rollers -->
        <circle cx="144" cy="158" r="3" fill="#4b5563" stroke="#9ca3af" stroke-width="0.7"/>
        <circle cx="216" cy="158" r="3" fill="#4b5563" stroke="#9ca3af" stroke-width="0.7"/>

        <!-- Central recessed window scale markings -->
        <g opacity="0.52">
          <line x1="156" y1="134" x2="204" y2="134" stroke="#94a3b8" stroke-width="0.7"/>
          <line x1="156" y1="130" x2="156" y2="138" stroke="#94a3b8" stroke-width="0.9"/>
          <line x1="168" y1="132" x2="168" y2="136" stroke="#94a3b8" stroke-width="0.7"/>
          <line x1="180" y1="129" x2="180" y2="139" stroke="#cbd5e1" stroke-width="1"/>
          <line x1="192" y1="132" x2="192" y2="136" stroke="#94a3b8" stroke-width="0.7"/>
          <line x1="204" y1="130" x2="204" y2="138" stroke="#94a3b8" stroke-width="0.9"/>
          <text x="156" y="125" text-anchor="middle" font-size="6.2" fill="#cbd5e1" font-family="ui-monospace, monospace">100</text>
          <text x="180" y="125" text-anchor="middle" font-size="6.2" fill="#cbd5e1" font-family="ui-monospace, monospace">50</text>
          <text x="204" y="125" text-anchor="middle" font-size="6.2" fill="#cbd5e1" font-family="ui-monospace, monospace">0</text>
        </g>

        <!-- Two Synchronized Rotating Cassette Hubs -->
        ${renderReelHub(106, 134, "rmc-reel-left")}
        ${renderReelHub(254, 134, "rmc-reel-right")}

        <!-- Frosted smoked glass window highlight -->
        <rect x="46" y="103" width="268" height="62" fill="url(#${uid}-glass)" pointer-events="none"/>
      </g>
    </g>

    <!-- Lower Trapezoid Capstan / Tape Head Bridge -->
    <g>
      <path d="M 68 220 L 82 180 C 83.5 176.5 86.5 175 90 175 L 270 175 C 273.5 175 276.5 176.5 278 180 L 292 220 Z"
            fill="url(#${uid}-bridge)" stroke="var(--rmc-cassette-edge)" stroke-width="1.1"/>

      <!-- Center screw -->
      ${renderScrew(180, 184)}

      <!-- Capstan drive holes & alignment slots -->
      <circle cx="106" cy="203" r="6.8" fill="#13161d" stroke="var(--rmc-cassette-edge)" stroke-width="1"/>
      <circle cx="254" cy="203" r="6.8" fill="#13161d" stroke="var(--rmc-cassette-edge)" stroke-width="1"/>
      <rect x="130" y="199" width="11" height="8" rx="3.5" fill="#13161d"/>
      <rect x="219" y="199" width="11" height="8" rx="3.5" fill="#13161d"/>

      <!-- Magnetic tape pressure pad window -->
      <rect x="161" y="199" width="38" height="11" rx="2.5" fill="#14161c" stroke="var(--rmc-cassette-edge)" stroke-width="0.9"/>
      <line x1="163" y1="204.5" x2="197" y2="204.5" stroke="#5b3928" stroke-width="3.2"/>
      <rect x="174" y="201.5" width="12" height="6" rx="1" fill="#c28e5c" opacity="0.9"/>
    </g>
  </svg>`;
}

function renderSlimTurntableSvg(uid) {
  const grooves = [29, 26.2, 23.4, 20.6, 17.8]
    .map((r, i) => `<circle cx="36" cy="38" r="${r}" fill="none" stroke="${i % 2 === 0 ? "#ffffff" : "#9ca3af"}" stroke-width="0.45" stroke-opacity="${i % 2 === 0 ? 0.2 : 0.12}"/>`)
    .join("");

  return `
  <svg viewBox="0 0 88 76" role="img" aria-label="Mini Turntable">
    <defs>
      <radialGradient id="${uid}-sp" cx="40%" cy="35%" r="65%">
        <stop offset="0%" stop-color="var(--rmc-metal-1)"/>
        <stop offset="72%" stop-color="var(--rmc-metal-2)"/>
        <stop offset="100%" stop-color="var(--rmc-metal-3)"/>
      </radialGradient>
      <radialGradient id="${uid}-sv" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="#1a1c22"/>
        <stop offset="60%" stop-color="#0e1014"/>
        <stop offset="100%" stop-color="#08090c"/>
      </radialGradient>
      <linearGradient id="${uid}-ss" x1="15%" y1="10%" x2="85%" y2="90%">
        <stop offset="0%" stop-color="#ffffff" stop-opacity="0"/>
        <stop offset="40%" stop-color="#ffffff" stop-opacity="0"/>
        <stop offset="50%" stop-color="#ffffff" stop-opacity="0.24"/>
        <stop offset="60%" stop-color="#ffffff" stop-opacity="0"/>
        <stop offset="100%" stop-color="#ffffff" stop-opacity="0"/>
      </linearGradient>
      <radialGradient id="${uid}-sfb" cx="35%" cy="30%" r="72%">
        <stop offset="0%" stop-color="var(--rmc-accent)"/>
        <stop offset="100%" stop-color="#2b2f3a"/>
      </radialGradient>
      <clipPath id="${uid}-slc">
        <circle cx="36" cy="38" r="14.2"/>
      </clipPath>
    </defs>

    <!-- Status LED -->
    <circle class="rmc-led" data-ref="led" cx="8" cy="67" r="2.2" fill="#6b7280"/>
    <circle data-ref="led-halo" cx="8" cy="67" r="4.6" fill="var(--rmc-accent)" opacity="0"/>

    <!-- Platter rim -->
    <circle cx="36" cy="38" r="33" fill="url(#${uid}-sp)" stroke="var(--rmc-metal-3)" stroke-width="0.7"/>
    <circle cx="36" cy="38" r="31.3" fill="#0c0e12"/>

    <!-- Rotating vinyl + album art -->
    <g class="rmc-slim-vinyl-spin">
      <circle cx="36" cy="38" r="30.6" fill="url(#${uid}-sv)"/>
      ${grooves}
      <g data-ref="label-fallback">
        <circle cx="36" cy="38" r="14.2" fill="url(#${uid}-sfb)"/>
        <circle cx="36" cy="38" r="12" fill="none" stroke="rgba(255,255,255,0.35)" stroke-width="0.6"/>
      </g>
      <image data-ref="vinyl-art" x="21.8" y="23.8" width="28.4" height="28.4"
             clip-path="url(#${uid}-slc)" preserveAspectRatio="xMidYMid slice" style="display:none"/>
      <circle cx="36" cy="38" r="14.2" fill="none" stroke="rgba(0,0,0,0.45)" stroke-width="0.8"/>
      <circle cx="36" cy="38" r="2.8" fill="url(#${uid}-sp)" stroke="rgba(0,0,0,0.45)" stroke-width="0.5"/>
      <circle cx="36" cy="38" r="1.1" fill="#111318"/>
    </g>

    <!-- Stationary sheen -->
    <circle cx="36" cy="38" r="30.5" fill="url(#${uid}-ss)" pointer-events="none"/>

    <!-- Armrest dot & gimbal -->
    <circle cx="72" cy="56" r="2.4" fill="var(--rmc-metal-dark)" stroke="var(--rmc-metal-2)" stroke-width="0.6"/>
    <circle cx="74" cy="16" r="8.2" fill="url(#${uid}-sp)" stroke="var(--rmc-metal-3)" stroke-width="0.7"/>
    <circle cx="74" cy="16" r="5.6" fill="#1e222b"/>

    <!-- Miniature animated tonearm -->
    <g class="rmc-slim-tonearm-pivot" data-ref="tonearm">
      <rect x="71.4" y="5.5" width="5.2" height="6.2" rx="1.2" fill="#232732" stroke="var(--rmc-metal-1)" stroke-width="0.6"/>
      <path d="M 74 11.5 L 74 42 C 74 47 72.5 50 71.2 53.5" fill="none" stroke="var(--rmc-metal-1)" stroke-width="2" stroke-linecap="round"/>
      <circle cx="74" cy="16" r="3" fill="#262b36" stroke="var(--rmc-metal-1)" stroke-width="0.8"/>
      <g transform="translate(70.8, 55) rotate(16)">
        <rect x="-2.4" y="-1.5" width="4.8" height="8.5" rx="1.1" fill="#181b22" stroke="var(--rmc-metal-2)" stroke-width="0.6"/>
        <rect x="-1.4" y="3.5" width="2.8" height="2.8" rx="0.5" fill="var(--rmc-accent)"/>
        <rect x="-0.7" y="6.3" width="1.4" height="1.8" rx="0.4" fill="#eab308"/>
      </g>
    </g>
  </svg>`;
}

function renderSlimCassetteSvg(uid) {
  const renderMiniReel = (cx, cy, cls) => {
    const teeth = [];
    for (let i = 0; i < 6; i++) {
      teeth.push(
        `<rect x="${cx - 0.7}" y="${cy - 4.8}" width="1.4" height="2" rx="0.4" fill="var(--rmc-window-bg)" transform="rotate(${i * 60} ${cx} ${cy})"/>`
      );
    }
    return `
      <g class="${cls}">
        <circle cx="${cx}" cy="${cy}" r="7.2" fill="var(--rmc-reel-hub)" stroke="var(--rmc-reel-hub-stroke)" stroke-width="0.6"/>
        <circle cx="${cx}" cy="${cy}" r="4.6" fill="var(--rmc-window-bg)"/>
        <circle cx="${cx}" cy="${cy}" r="4.8" fill="none" stroke="var(--rmc-reel-hub)" stroke-width="0.8"/>
        ${teeth.join("")}
        <circle cx="${cx}" cy="${cy}" r="2.6" fill="var(--rmc-window-bg)"/>
      </g>`;
  };

  return `
  <svg viewBox="0 0 108 76" role="img" aria-label="Mini Cassette">
    <defs>
      <linearGradient id="${uid}-cs" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stop-color="var(--rmc-cassette-shell-1)"/>
        <stop offset="100%" stop-color="var(--rmc-cassette-shell-2)"/>
      </linearGradient>
      <linearGradient id="${uid}-cb" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stop-color="var(--rmc-cassette-bridge-1)"/>
        <stop offset="100%" stop-color="var(--rmc-cassette-bridge-2)"/>
      </linearGradient>
      <radialGradient id="${uid}-ct" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="#40281c"/>
        <stop offset="65%" stop-color="#2b1911"/>
        <stop offset="100%" stop-color="#1c100b"/>
      </radialGradient>
      <clipPath id="${uid}-cwin">
        <rect x="15" y="34" width="78" height="24" rx="4.5"/>
      </clipPath>
      <clipPath id="${uid}-cart">
        <rect x="13" y="11" width="18" height="18" rx="2.5"/>
      </clipPath>
    </defs>

    <!-- Cassette shell -->
    <rect x="3" y="4" width="102" height="68" rx="8" fill="url(#${uid}-cs)" stroke="var(--rmc-cassette-edge)" stroke-width="1"/>
    <circle cx="8" cy="9" r="1.7" fill="var(--rmc-cassette-screw-2)"/>
    <circle cx="100" cy="9" r="1.7" fill="var(--rmc-cassette-screw-2)"/>
    <circle cx="8" cy="67" r="1.7" fill="var(--rmc-cassette-screw-2)"/>
    <circle cx="100" cy="67" r="1.7" fill="var(--rmc-cassette-screw-2)"/>

    <!-- Upper mini label -->
    <rect x="10" y="9" width="88" height="22" rx="3" fill="var(--rmc-cassette-label-bg)" stroke="var(--rmc-cassette-label-rule)" stroke-width="0.6"/>
    <rect x="10" y="27.2" width="88" height="2.4" fill="var(--rmc-accent)" opacity="0.9"/>
    <rect x="10" y="29.6" width="88" height="1.1" fill="#d97706" opacity="0.72"/>

    <g data-ref="cassette-art-fallback">
      <rect x="13" y="11" width="18" height="18" rx="2.5" fill="var(--rmc-accent)" opacity="0.18" stroke="var(--rmc-accent)" stroke-width="0.7"/>
      <circle cx="22" cy="20" r="5" fill="none" stroke="var(--rmc-accent)" stroke-width="1.2"/>
      <circle cx="22" cy="20" r="1.7" fill="var(--rmc-accent)"/>
    </g>
    <image data-ref="cassette-art" x="13" y="11" width="18" height="18"
           clip-path="url(#${uid}-cart)" preserveAspectRatio="xMidYMid slice" style="display:none"/>
    <rect x="13" y="11" width="18" height="18" rx="2.5" fill="none" stroke="rgba(0,0,0,0.16)" stroke-width="0.5"/>

    <rect x="35" y="12.5" width="11" height="7" rx="1.6" fill="var(--rmc-cassette-label-ink)"/>
    <text x="40.5" y="17.8" text-anchor="middle" font-size="5" font-weight="800" fill="var(--rmc-cassette-label-bg)" font-family="system-ui, sans-serif">A</text>
    <text x="50" y="17.8" font-size="4.8" font-weight="700" letter-spacing="0.5" fill="var(--rmc-cassette-label-sub)" font-family="ui-monospace, monospace">HI-FI · C-90</text>
    <line x1="35" y1="23.5" x2="93" y2="23.5" stroke="var(--rmc-cassette-label-rule)" stroke-width="0.6"/>

    <!-- Smoked tape window -->
    <rect x="14" y="33" width="80" height="26" rx="5" fill="#0d0f14" stroke="var(--rmc-cassette-edge)" stroke-width="0.8"/>
    <g clip-path="url(#${uid}-cwin)">
      <rect x="15" y="34" width="78" height="24" fill="var(--rmc-window-bg)"/>
      <circle data-ref="tape-left" cx="34" cy="46" r="13.2" fill="url(#${uid}-ct)" stroke="#5b3928" stroke-width="0.7"/>
      <circle data-ref="tape-right" cx="74" cy="46" r="9.5" fill="url(#${uid}-ct)" stroke="#5b3928" stroke-width="0.7"/>
      <path data-ref="tape-ribbon" d="M 34 57 L 46 56 L 62 56 L 74 54" fill="none" stroke="#6f4632" stroke-width="1.5" stroke-linecap="round"/>
      <circle cx="46" cy="54.8" r="1.4" fill="#6b7280"/>
      <circle cx="62" cy="54.8" r="1.4" fill="#6b7280"/>
      ${renderMiniReel(34, 46, "rmc-slim-reel-left")}
      ${renderMiniReel(74, 46, "rmc-slim-reel-right")}
    </g>

    <!-- Bottom capstan bridge -->
    <path d="M 22 72 L 27 61.5 L 81 61.5 L 86 72 Z" fill="url(#${uid}-cb)" stroke="var(--rmc-cassette-edge)" stroke-width="0.8"/>
    <circle cx="34" cy="67" r="2.4" fill="#13161d"/>
    <circle cx="74" cy="67" r="2.4" fill="#13161d"/>
    <rect x="46" y="65" width="16" height="4.5" rx="1.2" fill="#14161c"/>
    <rect x="51" y="66" width="6" height="2.5" rx="0.6" fill="#c28e5c"/>
  </svg>`;
}

const ICON_TURNTABLE = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <circle cx="10.5" cy="12" r="7.5"/>
  <circle cx="10.5" cy="12" r="2.2"/>
  <path d="M19.5 5.5v8.5l-2.5 2.5"/>
  <circle cx="19.5" cy="5.5" r="1.2" fill="currentColor" stroke="none"/>
</svg>`;

const ICON_CASSETTE = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <rect x="2.5" y="5.5" width="19" height="13" rx="2.2"/>
  <circle cx="8.5" cy="12" r="2"/>
  <circle cx="15.5" cy="12" r="2"/>
  <line x1="8.5" y1="14" x2="15.5" y2="14"/>
  <path d="M6.5 18.5l1.2-2.2h8.6l1.2 2.2"/>
</svg>`;

const ICON_PAUSED = `<svg class="rmc-state-icon" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
  <rect x="3.5" y="3" width="3.2" height="10" rx="1"/>
  <rect x="9.3" y="3" width="3.2" height="10" rx="1"/>
</svg>`;

const ICON_IDLE = `<svg class="rmc-state-icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">
  <circle cx="8" cy="8" r="5.5"/>
  <circle cx="8" cy="8" r="1.5" fill="currentColor" stroke="none"/>
</svg>`;

let instanceCounter = 0;

const BaseElement = typeof HTMLElement !== "undefined" ? HTMLElement : class {};

export class RetroMusicCard extends BaseElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._uid = `rmc-${++instanceCounter}`;
    this._config = null;
    this._hass = null;
    this._renderedTheme = null;
    this._renderedStructureKey = null;
    this._localTheme = null;
    this._tickTimer = null;
    this._lastArtUrl = null;
  }

  static getStubConfig(hass) {
    let entity = "media_player.spotify_sr_sergio";
    if (hass && hass.states) {
      const players = Object.keys(hass.states).filter((id) => id.startsWith("media_player."));
      if (players.length > 0) {
        const active = players.find((id) => ["playing", "paused"].includes(hass.states[id].state));
        const spotify = players.find((id) => id.toLowerCase().includes("spotify"));
        entity = active || spotify || players[0];
      }
    }
    return {
      entity,
      theme: "turntable",
      display_only: false,
    };
  }

  static getConfigForm() {
    return {
      schema: [
        {
          name: "entity",
          required: true,
          selector: { entity: { domain: "media_player" } },
        },
        {
          name: "theme",
          selector: {
            select: {
              mode: "list",
              options: [
                { value: "turntable", label: "Tocadiscos (Vinilo)" },
                { value: "cassette", label: "Cassette retro" },
              ],
            },
          },
        },
        {
          name: "layout",
          selector: {
            select: {
              mode: "list",
              options: [
                { value: "full", label: "Completo (Full)" },
                { value: "slim", label: "Compacto horizontal (Slim)" },
              ],
            },
          },
        },
        {
          type: "grid",
          schema: [
            { name: "display_only", selector: { boolean: {} } },
            { name: "hide_controls", selector: { boolean: {} } },
            { name: "compact", selector: { boolean: {} } },
            { name: "show_theme_selector", selector: { boolean: {} } },
          ],
        },
        {
          type: "grid",
          schema: [
            { name: "show_album", selector: { boolean: {} } },
            { name: "show_source", selector: { boolean: {} } },
            { name: "show_progress", selector: { boolean: {} } },
          ],
        },
        {
          name: "theme_entity",
          selector: { entity: { domain: ["input_select", "select", "input_text"] } },
        },
        {
          name: "accent_color",
          selector: { text: {} },
        },
      ],
      assertConfig: (config) => {
        if (!config || !config.entity) {
          throw new Error("Debes seleccionar una entidad media_player.");
        }
        if (config.theme && !normalizeTheme(config.theme)) {
          throw new Error("El tema debe ser 'turntable' o 'cassette'.");
        }
        if (config.layout && !VALID_LAYOUTS.includes(String(config.layout).trim().toLowerCase())) {
          throw new Error("El diseño debe ser 'full' o 'slim'.");
        }
      },
      computeLabel: (schema) => {
        const labels = {
          entity: "Reproductor (media_player)",
          theme: "Tema visual",
          layout: "Diseño de la tarjeta",
          theme_entity: "Entidad para tema dinámico (opcional)",
          display_only: "Modo solo pantalla (sin controles táctiles)",
          hide_controls: "Ocultar botones de reproducción",
          show_theme_selector: "Mostrar selector de tema en la tarjeta",
          compact: "Modo compacto",
          show_album: "Mostrar álbum",
          show_source: "Mostrar altavoz activo (source)",
          show_progress: "Mostrar barra de progreso",
          accent_color: "Color de acento personalizado (CSS opcional)",
        };
        return labels[schema.name] || schema.name;
      },
      computeHelper: (schema) => {
        const helpers = {
          theme_entity: "Ejemplo: input_select.raspi_music_theme con opciones turntable y cassette.",
          display_only: "Ideal para pantallas sin táctil como Raspberry Pi 3.5\".",
          accent_color: "Ejemplo: #1db954 o #e06b3c. Déjalo vacío para usar el color del tema de HA.",
        };
        return helpers[schema.name] || undefined;
      },
    };
  }

  setConfig(config) {
    if (!config || !config.entity) {
      throw new Error("Retro Music Card: debes definir la propiedad 'entity' (media_player).");
    }
    const prevTheme = this._config?.theme;
    const displayOnly = Boolean(config.display_only);
    const hideControls = displayOnly || Boolean(config.hide_controls);
    const showThemeSelector = Boolean(config.show_theme_selector);

    this._config = {
      entity: config.entity,
      theme: normalizeTheme(config.theme) || "turntable",
      layout: normalizeLayout(config.layout),
      theme_entity: config.theme_entity || null,
      display_only: displayOnly,
      hide_controls: hideControls,
      show_theme_selector: showThemeSelector,
      show_album: config.show_album !== false,
      show_source: config.show_source !== false,
      show_progress: config.show_progress !== false,
      compact: Boolean(config.compact),
      accent_color: typeof config.accent_color === "string" && config.accent_color.trim() ? config.accent_color.trim() : null,
      idle_text: typeof config.idle_text === "string" && config.idle_text.trim() ? config.idle_text.trim() : null,
    };

    // Reset local override if the user explicitly edits theme in YAML/editor
    if (prevTheme && prevTheme !== this._config.theme) {
      this._localTheme = null;
    }

    this._ensureDom();
    this._updateView();
  }

  set hass(hass) {
    this._hass = hass;
    if (!this._config) return;
    this._ensureDom();
    this._updateView();
    this._syncTimer();
  }

  get hass() {
    return this._hass;
  }

  connectedCallback() {
    if (this._config) {
      this._ensureDom();
      this._updateView();
      this._syncTimer();
    }
  }

  disconnectedCallback() {
    this._stopTimer();
  }

  getCardSize() {
    if (!this._config) return 6;
    if (this._config.layout === "slim") return 2;
    if (this._config.compact) return this._config.hide_controls ? 5 : 6;
    return this._config.hide_controls ? 6 : 7;
  }

  getGridOptions() {
    return {
      columns: 12,
      min_columns: 6,
      max_columns: 12,
      rows: "auto",
    };
  }

  _isDarkMode() {
    if (this._hass?.themes && typeof this._hass.themes.darkMode === "boolean") {
      return this._hass.themes.darkMode;
    }
    if (typeof window !== "undefined" && typeof window.matchMedia === "function") {
      return window.matchMedia("(prefers-color-scheme: dark)").matches;
    }
    return false;
  }

  _getActiveTheme() {
    return resolveTheme(this._config, this._hass, this._localTheme);
  }

  _resolveMediaUrl(url) {
    if (!url) return "";
    if (typeof this._hass?.hassUrl === "function") {
      return this._hass.hassUrl(url);
    }
    return url;
  }

  _ensureDom() {
    if (!this._config || !this.shadowRoot) return;
    const theme = this._getActiveTheme();
    const layout = this._config.layout;
    const structureKey = [
      theme,
      layout,
      this._config.show_theme_selector ? "1" : "0",
      this._config.hide_controls ? "1" : "0",
      this._config.show_progress ? "1" : "0",
      this._config.compact ? "1" : "0",
    ].join("|");

    if (this._renderedStructureKey === structureKey) return;
    this._renderedTheme = theme;
    this._renderedStructureKey = structureKey;
    this._lastArtUrl = null;

    const strings = getLocaleStrings(this._hass);
    const topbarHtml = this._config.show_theme_selector
      ? `<div class="rmc-topbar">
          <span class="rmc-topbar-label">${escapeHtml(theme === "cassette" ? strings.cassette : strings.turntable)}</span>
          <div class="rmc-theme-switcher" role="group" aria-label="${escapeHtml(strings.switchTheme)}">
            <button type="button" class="rmc-theme-btn ${theme === "turntable" ? "active" : ""}" data-theme-pick="turntable" title="${escapeHtml(strings.turntable)}" aria-label="${escapeHtml(strings.turntable)}">${ICON_TURNTABLE}</button>
            <button type="button" class="rmc-theme-btn ${theme === "cassette" ? "active" : ""}" data-theme-pick="cassette" title="${escapeHtml(strings.cassette)}" aria-label="${escapeHtml(strings.cassette)}">${ICON_CASSETTE}</button>
          </div>
        </div>`
      : "";

    if (layout === "slim") {
      const miniSvg = theme === "cassette" ? renderSlimCassetteSvg(this._uid) : renderSlimTurntableSvg(this._uid);
      const slimProgressHtml = this._config.show_progress
        ? `<div class="rmc-slim-progress" data-ref="progress-wrap">
            <span class="rmc-slim-time" data-ref="time-elapsed">0:00</span>
            <div class="rmc-progress-track" data-ref="progress-track" role="progressbar" aria-label="${escapeHtml(strings.seek)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">
              <div class="rmc-progress-fill" data-ref="progress-fill"></div>
            </div>
            <span class="rmc-slim-time" data-ref="time-duration">0:00</span>
          </div>`
        : "";
      const slimControlsHtml = !this._config.hide_controls
        ? `<div class="rmc-slim-controls" data-ref="controls">
            <button type="button" class="rmc-ctrl-btn" data-action="previous" aria-label="${escapeHtml(strings.previous)}">
              <ha-icon icon="mdi:skip-previous"></ha-icon>
            </button>
            <button type="button" class="rmc-ctrl-btn primary" data-action="play_pause" aria-label="${escapeHtml(strings.playPause)}">
              <ha-icon data-ref="play-icon" icon="mdi:play"></ha-icon>
            </button>
            <button type="button" class="rmc-ctrl-btn" data-action="next" aria-label="${escapeHtml(strings.next)}">
              <ha-icon icon="mdi:skip-next"></ha-icon>
            </button>
          </div>`
        : "";

      this.shadowRoot.innerHTML = `
        <style>${STYLES}</style>
        <ha-card>
          <div class="rmc-shell slim ${this._config.compact ? "compact" : ""}" data-ref="shell" data-mode="${this._isDarkMode() ? "dark" : "light"}" data-state="idle">
            ${topbarHtml}
            <div class="rmc-slim-row">
              <div class="rmc-slim-deck ${theme}">
                ${miniSvg}
              </div>
              <div class="rmc-slim-body">
                <div class="rmc-slim-head">
                  <div class="rmc-slim-title" data-ref="title"></div>
                  <div class="rmc-slim-status">
                    <span class="rmc-eq rmc-hidden" data-ref="eq" aria-hidden="true"><span></span><span></span><span></span></span>
                    <span data-ref="state-icon-wrap" aria-hidden="true">${ICON_IDLE}</span>
                  </div>
                </div>
                <div class="rmc-slim-sub" data-ref="slim-sub">
                  <span class="rmc-slim-sub-text" data-ref="subtitle"></span>
                  <span class="rmc-dot rmc-hidden" data-ref="slim-src-dot">·</span>
                  <span class="rmc-slim-source rmc-hidden" data-ref="source-badge">
                    <ha-icon icon="mdi:speaker"></ha-icon>
                    <span class="rmc-source-text" data-ref="source-text"></span>
                  </span>
                </div>
                ${slimProgressHtml}
              </div>
              ${slimControlsHtml}
            </div>
          </div>
        </ha-card>
      `;

      this._bindEvents();
      return;
    }

    const stageSvg = theme === "cassette" ? renderCassetteSvg(this._uid) : renderTurntableSvg(this._uid);

    const progressHtml = this._config.show_progress
      ? `<div class="rmc-progress-wrap" data-ref="progress-wrap">
          <div class="rmc-progress-track" data-ref="progress-track" role="progressbar" aria-label="${escapeHtml(strings.seek)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">
            <div class="rmc-progress-fill" data-ref="progress-fill"></div>
          </div>
          <div class="rmc-times">
            <span data-ref="time-elapsed">0:00</span>
            <span data-ref="time-duration">0:00</span>
          </div>
        </div>`
      : "";

    const controlsHtml = !this._config.hide_controls
      ? `<div class="rmc-controls" data-ref="controls">
          <button type="button" class="rmc-ctrl-btn" data-action="previous" aria-label="${escapeHtml(strings.previous)}">
            <ha-icon icon="mdi:skip-previous"></ha-icon>
          </button>
          <button type="button" class="rmc-ctrl-btn primary" data-action="play_pause" aria-label="${escapeHtml(strings.playPause)}">
            <ha-icon data-ref="play-icon" icon="mdi:play"></ha-icon>
          </button>
          <button type="button" class="rmc-ctrl-btn" data-action="next" aria-label="${escapeHtml(strings.next)}">
            <ha-icon icon="mdi:skip-next"></ha-icon>
          </button>
        </div>`
      : "";

    this.shadowRoot.innerHTML = `
      <style>${STYLES}</style>
      <ha-card>
        <div class="rmc-shell ${this._config.compact ? "compact" : ""}" data-ref="shell" data-mode="${this._isDarkMode() ? "dark" : "light"}" data-state="idle">
          ${topbarHtml}
          <div class="rmc-stage">
            ${stageSvg}
          </div>
          <div class="rmc-meta">
            <div class="rmc-title" data-ref="title"></div>
            <div class="rmc-subtitle" data-ref="subtitle"></div>
          </div>
          ${progressHtml}
          <div class="rmc-footer" data-ref="footer">
            <div class="rmc-source-badge rmc-hidden" data-ref="source-badge">
              <ha-icon icon="mdi:speaker"></ha-icon>
              <span class="rmc-source-text" data-ref="source-text"></span>
            </div>
            <div class="rmc-state-badge" data-ref="state-badge">
              <span class="rmc-eq rmc-hidden" data-ref="eq" aria-hidden="true"><span></span><span></span><span></span></span>
              <span data-ref="state-icon-wrap" aria-hidden="true">${ICON_IDLE}</span>
              <span data-ref="state-text"></span>
            </div>
          </div>
          ${controlsHtml}
        </div>
      </ha-card>
    `;

    this._bindEvents();
  }

  _bindEvents() {
    const root = this.shadowRoot;
    if (!root) return;

    root.querySelectorAll("[data-theme-pick]").forEach((btn) => {
      btn.addEventListener("click", (ev) => {
        ev.stopPropagation();
        const picked = btn.getAttribute("data-theme-pick");
        if (picked) this._selectTheme(picked);
      });
    });

    const track = root.querySelector('[data-ref="progress-track"]');
    if (track && !this._config.hide_controls) {
      track.addEventListener("click", (ev) => {
        const stateObj = this._hass?.states?.[this._config.entity];
        if (!stateObj) return;
        const features = Number(stateObj.attributes?.supported_features || 0);
        const duration = Number(stateObj.attributes?.media_duration || 0);
        if (!(features & FEATURE_SEEK) || !(duration > 0)) return;
        const rect = track.getBoundingClientRect();
        if (rect.width <= 0) return;
        const ratio = Math.max(0, Math.min(1, (ev.clientX - rect.left) / rect.width));
        const seekPosition = Math.round(ratio * duration);
        this._hass.callService("media_player", "media_seek", {
          entity_id: this._config.entity,
          seek_position: seekPosition,
        });
      });
    }

    root.querySelectorAll("[data-action]").forEach((btn) => {
      btn.addEventListener("click", (ev) => {
        ev.stopPropagation();
        if (!this._hass || !this._config) return;
        const action = btn.getAttribute("data-action");
        const serviceMap = {
          previous: "media_previous_track",
          play_pause: "media_play_pause",
          next: "media_next_track",
        };
        const service = serviceMap[action];
        if (service) {
          this._hass.callService("media_player", service, {
            entity_id: this._config.entity,
          });
        }
      });
    });

    const vinylArt = this._ref("vinyl-art");
    if (vinylArt) {
      vinylArt.addEventListener("error", () => {
        vinylArt.style.display = "none";
        const fb = this._ref("label-fallback");
        if (fb) fb.style.display = "";
      });
    }

    const casArt = this._ref("cassette-art");
    if (casArt) {
      casArt.addEventListener("error", () => {
        casArt.style.display = "none";
        const fb = this._ref("cassette-art-fallback");
        if (fb) fb.style.display = "";
      });
    }
  }

  _selectTheme(targetTheme) {
    const normalized = normalizeTheme(targetTheme);
    if (!normalized) return;

    const themeEntity = this._config?.theme_entity;
    if (themeEntity && this._hass?.states?.[themeEntity]) {
      const domain = themeEntity.split(".")[0];
      if (domain === "input_select" || domain === "select") {
        const options = this._hass.states[themeEntity].attributes?.options || [];
        const match = options.find((opt) => normalizeTheme(opt) === normalized) || normalized;
        this._hass.callService(domain, "select_option", {
          entity_id: themeEntity,
          option: match,
        });
        return;
      }
      if (domain === "input_text") {
        this._hass.callService("input_text", "set_value", {
          entity_id: themeEntity,
          value: normalized,
        });
        return;
      }
    }

    this._localTheme = normalized;
    this._ensureDom();
    this._updateView();
  }

  _ref(name) {
    return this.shadowRoot?.querySelector(`[data-ref="${name}"]`) || null;
  }

  _updateView() {
    if (!this._config || !this.shadowRoot) return;
    const shell = this._ref("shell");
    if (!shell) return;

    // Accent override
    if (this._config.accent_color) {
      this.style.setProperty("--rmc-accent", this._config.accent_color);
    } else {
      this.style.removeProperty("--rmc-accent");
    }

    // Light / dark mode sync
    shell.setAttribute("data-mode", this._isDarkMode() ? "dark" : "light");

    const strings = getLocaleStrings(this._hass);
    const stateObj = this._hass?.states?.[this._config.entity] || null;
    const rawState = stateObj?.state || "unavailable";
    const isPlaying = rawState === "playing";
    const isPaused = rawState === "paused";
    const attrs = stateObj?.attributes || {};

    shell.setAttribute("data-state", isPlaying ? "playing" : isPaused ? "paused" : "idle");

    const titleText =
      attrs.media_title ||
      (rawState === "unavailable"
        ? strings.unavailable
        : this._config.idle_text || strings.idle);
    const artistText = attrs.media_artist || "";
    const albumText = this._config.show_album ? attrs.media_album_name || "" : "";
    const sourceText = this._config.show_source ? attrs.source || "" : "";

    // Main title & subtitle
    const titleEl = this._ref("title");
    if (titleEl) titleEl.textContent = titleText;

    const subtitleEl = this._ref("subtitle");
    if (subtitleEl) {
      const isSlim = this._config.layout === "slim";
      const parts = [];
      if (artistText) {
        parts.push(`<span class="rmc-artist">${escapeHtml(artistText)}</span>`);
      }
      const includeAlbum = albumText && (!isSlim || !sourceText || !artistText);
      if (includeAlbum && albumText.toLowerCase() !== titleText.toLowerCase()) {
        if (parts.length > 0) parts.push(`<span class="rmc-dot">·</span>`);
        parts.push(`<span class="rmc-album">${escapeHtml(albumText)}</span>`);
      } else if (includeAlbum && !artistText) {
        parts.push(`<span class="rmc-album">${escapeHtml(albumText)}</span>`);
      }
      subtitleEl.innerHTML = parts.join("");
      subtitleEl.classList.toggle("rmc-hidden", parts.length === 0);
    }

    // Source badge & status badge
    const sourceBadge = this._ref("source-badge");
    const sourceTextEl = this._ref("source-text");
    const footerEl = this._ref("footer");
    const slimSrcDot = this._ref("slim-src-dot");
    if (sourceBadge && sourceTextEl) {
      const showSrc = Boolean(sourceText);
      sourceBadge.classList.toggle("rmc-hidden", !showSrc);
      sourceTextEl.textContent = sourceText;
      if (footerEl) footerEl.classList.toggle("centered", !showSrc);
      if (slimSrcDot) {
        const hasSub = Boolean(artistText || (albumText && albumText.toLowerCase() !== titleText.toLowerCase()));
        slimSrcDot.classList.toggle("rmc-hidden", !(showSrc && hasSub));
      }
    }

    const eqEl = this._ref("eq");
    const stateIconWrap = this._ref("state-icon-wrap");
    const stateTextEl = this._ref("state-text");
    if (eqEl) eqEl.classList.toggle("rmc-hidden", !isPlaying);
    if (stateIconWrap) {
      stateIconWrap.classList.toggle("rmc-hidden", isPlaying);
      stateIconWrap.innerHTML = isPaused ? ICON_PAUSED : ICON_IDLE;
    }
    if (stateTextEl) {
      stateTextEl.textContent = isPlaying
        ? strings.playing
        : isPaused
          ? strings.paused
          : rawState === "unavailable"
            ? strings.unavailable
            : strings.idle;
    }

    // Artwork update (only touch href when URL changes to prevent flicker)
    const picUrl = this._resolveMediaUrl(attrs.entity_picture || attrs.entity_picture_local || "");
    if (picUrl !== this._lastArtUrl) {
      this._lastArtUrl = picUrl;
      const vinylArt = this._ref("vinyl-art");
      const labelFallback = this._ref("label-fallback");
      if (vinylArt) {
        if (picUrl) {
          vinylArt.setAttribute("href", picUrl);
          vinylArt.style.display = "";
          if (labelFallback) labelFallback.style.display = "none";
        } else {
          vinylArt.removeAttribute("href");
          vinylArt.style.display = "none";
          if (labelFallback) labelFallback.style.display = "";
        }
      }

      const casArt = this._ref("cassette-art");
      const casFallback = this._ref("cassette-art-fallback");
      if (casArt) {
        if (picUrl) {
          casArt.setAttribute("href", picUrl);
          casArt.style.display = "";
          if (casFallback) casFallback.style.display = "none";
        } else {
          casArt.removeAttribute("href");
          casArt.style.display = "none";
          if (casFallback) casFallback.style.display = "";
        }
      }
    }

    // Cassette printed label text
    const casTitle = this._ref("cassette-title");
    if (casTitle) {
      casTitle.textContent = titleText.length > 26 ? `${titleText.slice(0, 25)}…` : titleText;
    }
    const casArtist = this._ref("cassette-artist");
    if (casArtist) {
      const distinctAlbum = albumText && albumText.toLowerCase() !== titleText.toLowerCase() ? albumText : "";
      const subLine = [artistText, distinctAlbum].filter(Boolean).join(" · ");
      casArtist.textContent = subLine.length > 32 ? `${subLine.slice(0, 31)}…` : subLine;
    }
    const casSource = this._ref("cassette-source");
    if (casSource) {
      const badge = (sourceText || "STEREO").toUpperCase();
      casSource.textContent = badge.length > 14 ? `${badge.slice(0, 13)}…` : badge;
    }

    // Turntable status LED
    const led = this._ref("led");
    const ledHalo = this._ref("led-halo");
    if (led) {
      if (isPlaying) {
        led.setAttribute("fill", "var(--rmc-accent)");
        if (ledHalo) ledHalo.setAttribute("opacity", "0.26");
      } else if (isPaused) {
        led.setAttribute("fill", "#f59e0b");
        if (ledHalo) ledHalo.setAttribute("opacity", "0.14");
      } else {
        led.setAttribute("fill", "#6b7280");
        if (ledHalo) ledHalo.setAttribute("opacity", "0");
      }
    }

    // Interactive transport controls state
    if (!this._config.hide_controls) {
      const features = Number(attrs.supported_features || 0);
      const playIcon = this._ref("play-icon");
      if (playIcon) {
        playIcon.setAttribute("icon", isPlaying ? "mdi:pause" : "mdi:play");
      }
      const prevBtn = this.shadowRoot.querySelector('[data-action="previous"]');
      const nextBtn = this.shadowRoot.querySelector('[data-action="next"]');
      const playBtn = this.shadowRoot.querySelector('[data-action="play_pause"]');
      if (prevBtn) prevBtn.disabled = !stateObj || (features > 0 && !(features & FEATURE_PREVIOUS_TRACK));
      if (nextBtn) nextBtn.disabled = !stateObj || (features > 0 && !(features & FEATURE_NEXT_TRACK));
      if (playBtn) {
        playBtn.disabled = !stateObj || (features > 0 && !((features & FEATURE_PLAY) || (features & FEATURE_PAUSE)));
      }
      const track = this._ref("progress-track");
      if (track) {
        const canSeek = Boolean(stateObj && (features & FEATURE_SEEK) && Number(attrs.media_duration) > 0);
        track.classList.toggle("seekable", canSeek);
      }
    }

    this._updateProgressOnly();
  }

  _updateProgressOnly() {
    if (!this._config || !this.shadowRoot) return;
    const stateObj = this._hass?.states?.[this._config.entity] || null;
    const rawState = stateObj?.state || "idle";
    const { position, duration, progress, hasDuration } = computePlaybackProgress(stateObj);

    // Update progress bar
    if (this._config.show_progress) {
      const wrap = this._ref("progress-wrap");
      const fill = this._ref("progress-fill");
      const track = this._ref("progress-track");
      const elapsedEl = this._ref("time-elapsed");
      const durEl = this._ref("time-duration");

      if (wrap) wrap.classList.toggle("rmc-hidden", !hasDuration);
      if (hasDuration) {
        const pct = (progress * 100).toFixed(2);
        if (fill) fill.style.width = `${pct}%`;
        if (track) track.setAttribute("aria-valuenow", String(Math.round(progress * 100)));
        if (elapsedEl) elapsedEl.textContent = formatDuration(position);
        if (durEl) durEl.textContent = formatDuration(duration);
      }
    }

    // Update turntable tonearm angle smoothly along the vinyl grooves
    const isSlim = this._config.layout === "slim";
    const tonearm = this._ref("tonearm");
    if (tonearm) {
      const angle = computeTonearmAngle(rawState, progress, this._config.layout);
      tonearm.style.transform = `rotate(${angle}deg)`;
    }

    // Update cassette tape pack radii and connecting magnetic tape ribbon
    const tapeLeft = this._ref("tape-left");
    const tapeRight = this._ref("tape-right");
    if (tapeLeft && tapeRight) {
      const effectiveProgress = hasDuration ? progress : rawState === "playing" ? 0.35 : 0.25;
      const minR = isSlim ? SLIM_REEL_MIN_RADIUS : REEL_MIN_RADIUS;
      const maxR = isSlim ? SLIM_REEL_MAX_RADIUS : REEL_MAX_RADIUS;
      const { left, right } = computeCassetteRadii(effectiveProgress, minR, maxR);
      tapeLeft.setAttribute("r", String(left));
      tapeRight.setAttribute("r", String(right));

      if (!isSlim) {
        const leftRing = this._ref("tape-left-ring");
        const rightRing = this._ref("tape-right-ring");
        if (leftRing) leftRing.setAttribute("r", String(Math.max(REEL_MIN_RADIUS + 2, left * 0.78).toFixed(1)));
        if (rightRing) rightRing.setAttribute("r", String(Math.max(REEL_MIN_RADIUS + 2, right * 0.78).toFixed(1)));
      }

      // Keep the visible tape ribbon tangent to the bottom of both spools
      const d = isSlim
        ? `M 34 ${Math.min(57.5, 46 + left * 0.82).toFixed(1)} L 46 56 L 62 56 L 74 ${Math.min(57.5, 46 + right * 0.82).toFixed(1)}`
        : `M 106 ${Math.min(164, 134 + left * 0.86).toFixed(1)} L 144 161 L 216 161 L 254 ${Math.min(164, 134 + right * 0.86).toFixed(1)}`;
      const ribbon = this._ref("tape-ribbon");
      const ribbonSheen = this._ref("tape-ribbon-sheen");
      if (ribbon) ribbon.setAttribute("d", d);
      if (ribbonSheen) ribbonSheen.setAttribute("d", d);
    }
  }

  _syncTimer() {
    const stateObj = this._hass?.states?.[this._config?.entity];
    const shouldTick = Boolean(this.isConnected && stateObj?.state === "playing");
    if (shouldTick && !this._tickTimer) {
      this._tickTimer = setInterval(() => this._updateProgressOnly(), 1000);
    } else if (!shouldTick && this._tickTimer) {
      this._stopTimer();
    }
  }

  _stopTimer() {
    if (this._tickTimer) {
      clearInterval(this._tickTimer);
      this._tickTimer = null;
    }
  }
}

if (typeof customElements !== "undefined" && !customElements.get(CARD_TAG)) {
  customElements.define(CARD_TAG, RetroMusicCard);
}

if (typeof window !== "undefined") {
  window.customCards = window.customCards || [];
  if (!window.customCards.some((card) => card.type === CARD_TAG)) {
    window.customCards.push({
      type: CARD_TAG,
      name: "Retro Music Card",
      description: "Reproductor de música retro con temas Tocadiscos (vinilo) y Cassette, progreso en vivo y adaptación día/noche.",
      preview: true,
      documentationURL: "https://github.com/srsergi0/hacs-retro-music-card",
    });
  }
}

if (typeof console !== "undefined") {
  console.info(
    `%c RETRO-MUSIC-CARD %c v${CARD_VERSION} `,
    "color: #ffffff; background: #e06b3c; font-weight: 700; padding: 2px 6px; border-radius: 4px 0 0 4px;",
    "color: #1f2937; background: #f3f4f6; font-weight: 600; padding: 2px 6px; border-radius: 0 4px 4px 0;"
  );
}
