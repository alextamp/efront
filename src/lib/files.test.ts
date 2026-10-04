import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { safeFileName, validateFile } from './files';

const MB = 1024 * 1024;

describe('validateFile', () => {
  it('δέχεται εικόνες, PDF και Word έως 10 MB', () => {
    for (const contentType of [
      'image/jpeg',
      'image/heic',
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    ]) {
      assert.equal(validateFile({ size: 5 * MB, contentType }), null, contentType);
    }
    assert.equal(validateFile({ size: 10 * MB, contentType: 'application/pdf' }), null);
  });

  it('απορρίπτει άλλους τύπους', () => {
    for (const contentType of [
      'application/zip',
      'video/mp4',
      'text/html',
      'application/octet-stream',
    ]) {
      assert.equal(validateFile({ size: 1000, contentType }), 'type', contentType);
    }
  });

  it('απορρίπτει αρχεία μεγαλύτερα από 10 MB, αγνοεί άγνωστο μέγεθος', () => {
    assert.equal(validateFile({ size: 10 * MB + 1, contentType: 'application/pdf' }), 'size');
    assert.equal(validateFile({ size: null, contentType: 'application/pdf' }), null);
  });

  it('δεν διακρίνει πεζά/κεφαλαία στον τύπο', () => {
    assert.equal(validateFile({ size: 1, contentType: 'IMAGE/PNG' }), null);
  });
});

describe('safeFileName', () => {
  it('αφαιρεί "/" και ειδικούς χαρακτήρες, κρατά ελληνικά', () => {
    assert.equal(safeFileName('../ασκήσεις/κεφ 1?.pdf'), '.._ασκήσεις_κεφ 1_.pdf');
    assert.equal(safeFileName('   '), 'file');
  });
  it('κόβει υπερβολικά μεγάλα ονόματα κρατώντας την κατάληξη', () => {
    const name = `${'α'.repeat(200)}.pdf`;
    const result = safeFileName(name);
    assert.equal(result.length, 80);
    assert.ok(result.endsWith('.pdf'));
  });
});
