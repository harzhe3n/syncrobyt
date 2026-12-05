import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatTimecode,
  getActiveLyricState,
  getWordSweepProgress,
  validateCheckoutForm,
  DEMO_TRACKS,
  LYRIC_STYLES,
  WALLPAPER_MODES,
  LICENSE_PRICE_DISPLAY,
} from './lyricsEngine';
import { TRANSLATIONS } from './i18n';

test('formatTimecode formats milliseconds into MM:SS', () => {
  assert.equal(formatTimecode(0), '00:00');
  assert.equal(formatTimecode(72500), '01:12');
  assert.equal(formatTimecode(-200), '00:00');
});

test('getActiveLyricState tracks line and word index accurately', () => {
  const track = DEMO_TRACKS.spotify;
  const s1 = getActiveLyricState(track.lyrics, 500);
  assert.equal(s1.activeIndex, 0);
  assert.equal(s1.currentLine?.id, 'sp1');
  assert.equal(s1.nextLine?.id, 'sp2');

  const s2 = getActiveLyricState(track.lyrics, 9000);
  assert.equal(s2.activeIndex, 1);
  assert.equal(s2.currentLine?.id, 'sp2');
  assert.equal(s2.lineProgress, 0.5);
});

test('getWordSweepProgress interpolates smoothly from 0 to 1 per word', () => {
  assert.equal(getWordSweepProgress(0, 0, 4), 0);
  assert.equal(getWordSweepProgress(0.125, 0, 4), 0.5);
  assert.equal(getWordSweepProgress(0.25, 0, 4), 1);
  assert.equal(getWordSweepProgress(0.25, 1, 4), 0);
  assert.equal(getWordSweepProgress(0.625, 2, 4), 0.5);
  assert.equal(getWordSweepProgress(1, 3, 4), 1);
});

test('LYRIC_STYLES, pricing, and translations define all 19 real SyncroByt styles, $3 price, and EN/KU/AR', () => {
  assert.equal(LYRIC_STYLES.length, 19);
  assert.equal(WALLPAPER_MODES.length, 19);
  assert.ok(LYRIC_STYLES.some((m) => m.id === 'christmas-glow'));
  assert.ok(LYRIC_STYLES.some((m) => m.id === 'soft-focus'));
  assert.ok(LYRIC_STYLES.some((m) => m.id === 'metro-line'));
  assert.ok(LYRIC_STYLES.some((m) => m.id === 'depth-zoom'));
  assert.ok(LYRIC_STYLES.some((m) => m.id === 'poster-grid'));
  assert.ok(LYRIC_STYLES.some((m) => m.id === 'luminous-vine'));
  assert.ok(LYRIC_STYLES.some((m) => m.id === 'kinetic-drift'));
  assert.ok(LYRIC_STYLES.some((m) => m.id === 'lens-pulse'));
  assert.ok(LYRIC_STYLES.some((m) => m.id === 'code-flow'));
  assert.ok(LYRIC_STYLES.some((m) => m.id === 'constellation'));
  assert.ok(LYRIC_STYLES.some((m) => m.id === 'text-thread'));
  assert.equal(LICENSE_PRICE_DISPLAY, '$3');

  assert.equal(TRANSLATIONS.en.nav.styles, 'Styles');
  assert.equal('updates' in TRANSLATIONS.en.nav, false);
  assert.equal(TRANSLATIONS.en.footer.poweredBy, 'Powered by');

  const faqItems = TRANSLATIONS.en.faqSection.items;
  assert.equal(faqItems.length, 5);
  assert.equal(TRANSLATIONS.ku.faqSection.items.length, 5);
  assert.equal(TRANSLATIONS.ar.faqSection.items.length, 5);

  const originFaq = faqItems.find((item) => item.id === 'origin');
  assert.ok(originFaq?.answer.includes('Erbil'));
  assert.ok(originFaq?.answer.includes('Kurdistan'));
});

test('validateCheckoutForm rejects invalid inputs and accepts valid inputs', () => {
  const bad = validateCheckoutForm({ fullName: '', email: 'nope', osPlatform: 'windows' });
  assert.equal(bad.valid, false);
  assert.ok(bad.errors.fullName);
  assert.ok(bad.errors.email);

  const good = validateCheckoutForm({
    fullName: 'Sora Vance',
    email: 'sora@syncrobyt.app',
    osPlatform: 'windows',
  });
  assert.equal(good.valid, true);
  assert.deepEqual(good.errors, {});
});
