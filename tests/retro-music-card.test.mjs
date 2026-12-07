import test from "node:test";
import assert from "node:assert/strict";
import {
  CARD_TAG,
  CARD_VERSION,
  REEL_MIN_RADIUS,
  REEL_MAX_RADIUS,
  SLIM_REEL_MIN_RADIUS,
  SLIM_REEL_MAX_RADIUS,
  RetroMusicCard,
  normalizeTheme,
  normalizeLayout,
  resolveTheme,
  computePlaybackProgress,
  formatDuration,
  computeCassetteRadii,
  computeTonearmAngle,
} from "../retro-music-card.js";

test("exports metadata and valid version", () => {
  assert.equal(CARD_TAG, "retro-music-card");
  assert.match(CARD_VERSION, /^\d+\.\d+\.\d+$/);
});

test("normalizeTheme handles canonical values and Spanish/English aliases", () => {
  assert.equal(normalizeTheme("turntable"), "turntable");
  assert.equal(normalizeTheme("Tocadiscos"), "turntable");
  assert.equal(normalizeTheme("Vinilo"), "turntable");
  assert.equal(normalizeTheme("cassette"), "cassette");
  assert.equal(normalizeTheme("Casete Retro"), "cassette");
  assert.equal(normalizeTheme("tape"), "cassette");
  assert.equal(normalizeTheme("unknown-style"), null);
  assert.equal(normalizeTheme(null), null);
});

test("resolveTheme prioritizes theme_entity, then local override, then config.theme", () => {
  const hass = {
    states: {
      "input_select.music_theme": { state: "cassette" },
      "input_select.empty_theme": { state: "unknown" },
    },
  };

  assert.equal(
    resolveTheme({ theme: "turntable", theme_entity: "input_select.music_theme" }, hass, "turntable"),
    "cassette"
  );
  assert.equal(
    resolveTheme({ theme: "turntable", theme_entity: "input_select.empty_theme" }, hass, "cassette"),
    "cassette"
  );
  assert.equal(resolveTheme({ theme: "cassette" }, hass, null), "cassette");
  assert.equal(resolveTheme({}, hass, null), "turntable");
});

test("computePlaybackProgress extrapolates live position while playing and freezes when paused", () => {
  const updatedAt = "2026-12-07T22:20:00.000Z";
  const nowPlayingMs = Date.parse("2026-12-07T22:20:30.000Z");

  const playingState = {
    state: "playing",
    attributes: {
      media_position: 60,
      media_duration: 180,
      media_position_updated_at: updatedAt,
    },
  };
  const live = computePlaybackProgress(playingState, nowPlayingMs);
  assert.equal(live.position, 90);
  assert.equal(live.duration, 180);
  assert.equal(live.progress, 0.5);
  assert.equal(live.hasDuration, true);

  // Clamps at duration
  const pastEnd = computePlaybackProgress(playingState, Date.parse("2026-12-07T22:30:00.000Z"));
  assert.equal(pastEnd.position, 180);
  assert.equal(pastEnd.progress, 1);

  // Does not advance while paused
  const pausedState = { ...playingState, state: "paused" };
  const paused = computePlaybackProgress(pausedState, nowPlayingMs);
  assert.equal(paused.position, 60);
  assert.equal(paused.progress, 60 / 180);

  // Handles missing duration cleanly
  const noDur = computePlaybackProgress({ state: "idle", attributes: {} }, nowPlayingMs);
  assert.equal(noDur.hasDuration, false);
  assert.equal(noDur.progress, 0);
});

test("formatDuration formats seconds cleanly for minutes and hours", () => {
  assert.equal(formatDuration(0), "0:00");
  assert.equal(formatDuration(9), "0:09");
  assert.equal(formatDuration(204.8), "3:24");
  assert.equal(formatDuration(3665), "1:01:05");
  assert.equal(formatDuration(-5), "0:00");
  assert.equal(formatDuration(Number.NaN), "0:00");
});

test("computeCassetteRadii conserves total tape pack cross-sectional area", () => {
  const start = computeCassetteRadii(0);
  const mid = computeCassetteRadii(0.5);
  const end = computeCassetteRadii(1);

  assert.equal(start.left, REEL_MAX_RADIUS);
  assert.equal(start.right, REEL_MIN_RADIUS);
  assert.equal(end.left, REEL_MIN_RADIUS);
  assert.equal(end.right, REEL_MAX_RADIUS);
  assert.equal(mid.left, mid.right);

  const areaStart = start.left ** 2 + start.right ** 2;
  const areaMid = mid.left ** 2 + mid.right ** 2;
  const areaEnd = end.left ** 2 + end.right ** 2;
  assert.ok(Math.abs(areaStart - areaMid) < 1.5);
  assert.ok(Math.abs(areaStart - areaEnd) < 1.5);
});

test("normalizeLayout supports full, slim, and aliases", () => {
  assert.equal(normalizeLayout("full"), "full");
  assert.equal(normalizeLayout("slim"), "slim");
  assert.equal(normalizeLayout("SLIM"), "slim");
  assert.equal(normalizeLayout("mini"), "slim");
  assert.equal(normalizeLayout("bar"), "slim");
  assert.equal(normalizeLayout(undefined), "full");
});

test("computeTonearmAngle parks at 0deg when not playing and sweeps across vinyl grooves when playing", () => {
  assert.equal(computeTonearmAngle("paused", 0.5), 0);
  assert.equal(computeTonearmAngle("idle", 0.5), 0);
  assert.equal(computeTonearmAngle("off", 0), 0);
  const startAngle = computeTonearmAngle("playing", 0);
  const endAngle = computeTonearmAngle("playing", 1);
  assert.ok(startAngle >= 28 && startAngle <= 30);
  assert.ok(endAngle > startAngle && endAngle <= 45);

  const slimStart = computeTonearmAngle("playing", 0, "slim");
  const slimEnd = computeTonearmAngle("playing", 1, "slim");
  assert.ok(slimStart >= 22 && slimStart <= 25);
  assert.ok(slimEnd > slimStart && slimEnd <= 36);

  const slimRadii = computeCassetteRadii(0.5, SLIM_REEL_MIN_RADIUS, SLIM_REEL_MAX_RADIUS);
  assert.equal(slimRadii.left, slimRadii.right);
});

test("getStubConfig selects an active media_player and defaults theme switching to edit mode", () => {
  const stubWithPlaying = RetroMusicCard.getStubConfig({
    states: {
      "media_player.living_room": { state: "idle" },
      "media_player.spotify_sr_sergio": { state: "playing" },
    },
  });
  assert.equal(stubWithPlaying.entity, "media_player.spotify_sr_sergio");
  assert.equal(stubWithPlaying.theme, "turntable");
  assert.equal(stubWithPlaying.show_theme_selector, undefined);

  const stubEmpty = RetroMusicCard.getStubConfig({ states: {} });
  assert.equal(stubEmpty.entity, "media_player.spotify_sr_sergio");
});

test("getConfigForm exposes visual theme switcher in edit mode and validates config", () => {
  const form = RetroMusicCard.getConfigForm();
  assert.ok(Array.isArray(form.schema) && form.schema.length > 0);
  const themeField = form.schema.find((f) => f.name === "theme");
  assert.equal(themeField?.selector?.select?.mode, "list");
  assert.deepEqual(
    themeField?.selector?.select?.options?.map((o) => o.value),
    ["turntable", "cassette"]
  );
  const layoutField = form.schema.find((f) => f.name === "layout");
  assert.equal(layoutField?.selector?.select?.mode, "list");
  assert.deepEqual(
    layoutField?.selector?.select?.options?.map((o) => o.value),
    ["full", "slim"]
  );
  assert.throws(() => form.assertConfig({}));
  assert.throws(() => form.assertConfig({ entity: "media_player.test", theme: "invalid" }));
  assert.throws(() => form.assertConfig({ entity: "media_player.test", layout: "huge" }));
  assert.doesNotThrow(() => form.assertConfig({ entity: "media_player.test", theme: "cassette", layout: "slim" }));
  assert.equal(form.computeLabel({ name: "theme" }), "Tema visual");
});

test("getGridOptions returns HA 2026 Sections-compatible options", () => {
  const proto = RetroMusicCard.prototype;
  const opts = proto.getGridOptions();
  assert.equal(opts.columns, 12);
  assert.equal(opts.rows, "auto");
  assert.equal(opts.min_columns, 6);
  assert.equal(opts.max_columns, 12);
});
