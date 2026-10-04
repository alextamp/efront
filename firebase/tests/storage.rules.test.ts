import { after, before, beforeEach, describe, it } from 'node:test';
import {
  assertFails,
  assertSucceeds,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { getBytes, uploadBytes, deleteObject } from 'firebase/storage';

import { ref } from './tenant';
import { as, createEnv, seedBaseline } from './helpers';

let env: RulesTestEnvironment;

const mb = (n: number) => new Uint8Array(n * 1024 * 1024);
const small = new Uint8Array([1, 2, 3]);
const pdf = { contentType: 'application/pdf' };

before(async () => {
  env = await createEnv();
});
after(async () => {
  await env.cleanup();
});
beforeEach(async () => {
  await env.clearFirestore();
  await env.clearStorage();
  await seedBaseline(env);
});

describe('submissions', () => {
  const path = 'submissions/cA/aA/s1/work.pdf';

  it('ο εγγεγραμμένος μαθητής ανεβάζει στον δικό του φάκελο', async () => {
    await assertSucceeds(uploadBytes(ref(as(env, 'student1').storage(), path), small, pdf));
  });

  it('απορρίπτει: άλλος μαθητής, μαθητής εκτός τμήματος, καθηγητής', async () => {
    await assertFails(uploadBytes(ref(as(env, 'student2').storage(), path), small, pdf));
    await assertFails(
      uploadBytes(ref(as(env, 'student3').storage(), 'submissions/cA/aA/s3/work.pdf'), small, pdf),
    );
    await assertFails(uploadBytes(ref(as(env, 'teacherA').storage(), path), small, pdf));
  });

  it('όριο 10 MB και επιτρεπτοί τύποι', async () => {
    const s = as(env, 'student1').storage();
    await assertSucceeds(uploadBytes(ref(s, 'submissions/cA/aA/s1/ok.pdf'), mb(9), pdf));
    await assertFails(uploadBytes(ref(s, 'submissions/cA/aA/s1/big.pdf'), mb(11), pdf));
    await assertFails(
      uploadBytes(ref(s, 'submissions/cA/aA/s1/virus.exe'), small, {
        contentType: 'application/x-msdownload',
      }),
    );
    await assertSucceeds(
      uploadBytes(ref(s, 'submissions/cA/aA/s1/photo.jpg'), small, { contentType: 'image/jpeg' }),
    );
  });

  it('ανάγνωση: μαθητής, γονέας, καθηγητής του τμήματος ναι· συμμαθητής/ξένοι όχι', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await uploadBytes(ref(ctx.storage(), path), small, pdf);
    });
    await assertSucceeds(getBytes(ref(as(env, 'student1').storage(), path)));
    await assertSucceeds(getBytes(ref(as(env, 'parent1').storage(), path)));
    await assertSucceeds(getBytes(ref(as(env, 'teacherA').storage(), path)));
    await assertSucceeds(getBytes(ref(as(env, 'admin').storage(), path)));
    await assertFails(getBytes(ref(as(env, 'student2').storage(), path)));
    await assertFails(getBytes(ref(as(env, 'teacherB').storage(), path)));
    await assertFails(getBytes(ref(as(env, 'parent2').storage(), path)));
  });

  it('διαγραφή: ο ιδιοκτήτης ή ο admin', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await uploadBytes(ref(ctx.storage(), path), small, pdf);
    });
    await assertFails(deleteObject(ref(as(env, 'student2').storage(), path)));
    await assertSucceeds(deleteObject(ref(as(env, 'student1').storage(), path)));
  });
});

describe('attachments', () => {
  const path = 'attachments/cA/sheet.pdf';

  it('ο καθηγητής του τμήματος ανεβάζει· ο μαθητής/ξένος καθηγητής όχι', async () => {
    await assertSucceeds(uploadBytes(ref(as(env, 'teacherA').storage(), path), small, pdf));
    await assertFails(uploadBytes(ref(as(env, 'student1').storage(), path), small, pdf));
    await assertFails(uploadBytes(ref(as(env, 'teacherB').storage(), path), small, pdf));
  });

  it('τα μέλη του τμήματος διαβάζουν, οι ξένοι όχι', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await uploadBytes(ref(ctx.storage(), path), small, pdf);
    });
    await assertSucceeds(getBytes(ref(as(env, 'student1').storage(), path)));
    await assertSucceeds(getBytes(ref(as(env, 'parent1').storage(), path)));
    await assertFails(getBytes(ref(as(env, 'student3').storage(), path)));
    await assertFails(getBytes(ref(as(env, 'parent2').storage(), path)));
  });
});

describe('avatars', () => {
  it('ο καθένας γράφει μόνο στον δικό του φάκελο, μόνο εικόνες έως 2 MB', async () => {
    const s = as(env, 'student1').storage();
    const jpeg = { contentType: 'image/jpeg' };
    await assertSucceeds(uploadBytes(ref(s, 'avatars/s1/me.jpg'), small, jpeg));
    await assertFails(uploadBytes(ref(s, 'avatars/s2/me.jpg'), small, jpeg));
    await assertFails(uploadBytes(ref(s, 'avatars/s1/big.jpg'), mb(3), jpeg));
    await assertFails(uploadBytes(ref(s, 'avatars/s1/doc.pdf'), small, pdf));
  });
});
