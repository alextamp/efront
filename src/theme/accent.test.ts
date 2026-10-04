import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  applyAccent,
  contrastRatio,
  DEFAULT_ACCENT,
  ensureContrast,
  fromHsl,
  isHexColor,
  MIN_CONTRAST,
  mix,
  toHsl,
} from './accent';
import { darkColors, lightColors } from './colors';

const ACCENTS = [
  '#FFFF00', // κίτρινο: αδιάβαστο πάνω σε χαρτί
  '#FFFFFF',
  '#000000',
  '#FFE4E1', // παστέλ
  '#7F7F7F', // μεσαίο γκρι
  '#FF0000',
  '#00FF00',
  '#00AAFF',
  '#8A1D3E',
  '#1F6B3A',
  '#B3262F',
  '#FF8800',
];

describe('εργαλεία χρώματος', () => {
  it('αντίθεση: μαύρο/λευκό = 21, ίδιο χρώμα = 1', () => {
    assert.equal(Math.round(contrastRatio('#000000', '#FFFFFF')), 21);
    assert.equal(contrastRatio('#336699', '#336699'), 1);
  });

  it('HSL γύρος-τρέξιμο διατηρεί το χρώμα', () => {
    for (const hex of ['#1D3E8A', '#B3262F', '#00AAFF', '#7F7F7F']) {
      assert.equal(fromHsl(toHsl(hex)), hex);
    }
  });

  it('έγκυρα hex', () => {
    assert.equal(isHexColor('#1D3E8A'), true);
    for (const bad of ['1D3E8A', '#1D3E8', '#GGGGGG', 'red', ''])
      assert.equal(isHexColor(bad), false, bad);
  });

  it('mix αναμειγνύει με το αναμενόμενο ποσοστό', () => {
    assert.equal(mix('#000000', '#FFFFFF', 0.5), '#808080');
    assert.equal(mix('#336699', '#FFFFFF', 1), '#336699');
  });

  it('ensureContrast: αφήνει όσα ήδη περνούν, διορθώνει τα υπόλοιπα προς τη σωστή κατεύθυνση', () => {
    assert.equal(ensureContrast('#1D3E8A', '#FDFCF7', 'darker'), '#1D3E8A');
    const fixed = ensureContrast('#FFFF00', '#FDFCF7', 'darker');
    assert.ok(contrastRatio(fixed, '#FDFCF7') >= MIN_CONTRAST);
    assert.ok(toHsl(fixed)[2] < toHsl('#FFFF00')[2]);
  });
});

describe('applyAccent', () => {
  it('το προεπιλεγμένο χρώμα αφήνει το θέμα αμετάβλητο (φωτεινό και σκοτεινό)', () => {
    assert.equal(applyAccent(lightColors, DEFAULT_ACCENT, false), lightColors);
    assert.equal(applyAccent(darkColors, DEFAULT_ACCENT.toLowerCase(), true), darkColors);
    assert.equal(applyAccent(lightColors, null, false), lightColors);
    assert.equal(applyAccent(lightColors, 'not-a-color', false), lightColors);
  });

  for (const accent of ACCENTS) {
    for (const [mode, base, isDark] of [
      ['φωτεινό', lightColors, false],
      ['σκοτεινό', darkColors, true],
    ] as const) {
      it(`${accent} (${mode}): όλα τα ζεύγη κειμένου έχουν αντίθεση ≥ 4.5`, () => {
        const c = applyAccent(base, accent, isDark);
        assert.ok(contrastRatio(c.primary, c.background) >= MIN_CONTRAST, 'primary/χαρτί');
        assert.ok(contrastRatio(c.primary, c.surface) >= MIN_CONTRAST, 'primary/κάρτα');
        assert.ok(contrastRatio(c.onPrimary, c.primary) >= MIN_CONTRAST, 'onPrimary/primary');
        assert.ok(
          contrastRatio(c.onPrimaryTint, c.primaryTint) >= MIN_CONTRAST,
          'onPrimaryTint/tint',
        );
      });
    }
  }

  it('διατηρεί την απόχρωση του σχολείου και δεν αγγίζει τα υπόλοιπα χρώματα', () => {
    const c = applyAccent(lightColors, '#B3262F', false);
    assert.ok(Math.abs(toHsl(c.primary)[0] - toHsl('#B3262F')[0]) < 3);
    assert.equal(c.background, lightColors.background);
    assert.equal(c.danger, lightColors.danger);
    assert.equal(c.text, lightColors.text);
  });
});
