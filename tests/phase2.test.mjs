import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  createProject,
  updateProject,
  snapshotProjectVersion,
  stripSecretsDeep,
  exportProjectPackage,
  importProjectPackage
} from '../packages/core/src/project-service.mjs';
import { checkLocaleParity, getTranslation } from '../packages/core/src/i18n.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');

test('createProject validates title and sets safe defaults', () => {
  assert.throws(() => createProject({ title: '   ' }), /required/i);
  const p = createProject({ title: 'Monsoon Over Sylhet', primaryLanguage: 'bn' });
  assert.equal(p.title, 'Monsoon Over Sylhet');
  assert.equal(p.primaryLanguage, 'bn');
  assert.equal(p.directorMode, 'guided');
  assert.equal(p.maxDurationSec, 3600);
  assert.equal(p.storageMode, 'local');
});

test('updateProject updates fields and rejects invalid modes', () => {
  const p = createProject({ title: 'Draft One' });
  const updated = updateProject(p, { directorMode: 'manual', aspectRatio: '9:16' });
  assert.equal(updated.directorMode, 'manual');
  assert.equal(updated.aspectRatio, '9:16');
  assert.throws(() => updateProject(p, { directorMode: 'invalid_mode' }), /Invalid director mode/);
});

test('snapshotProjectVersion increments version numbers without nesting secrets', () => {
  const p = createProject({ title: 'Version Test' });
  const withSecret = { ...p, apiKey: 'sk-should-never-persist' };
  const v1 = snapshotProjectVersion(withSecret, 'Initial');
  assert.equal(v1.versions.length, 1);
  assert.equal(v1.versions[0].versionNumber, 1);
  assert.equal('apiKey' in v1.versions[0].snapshot, false);
});

test('exportProjectPackage and importProjectPackage strip all secret-like fields', () => {
  const dirty = {
    ...createProject({ title: 'Export Safety' }),
    apiKey: 'sk-test-123456',
    nested: {
      bearerToken: 'abc',
      secret_ref_key: 'vault/openai',
      keepMe: 'scene-metadata'
    }
  };
  const raw = exportProjectPackage(dirty);
  assert.equal(raw.includes('sk-test-123456'), false);
  assert.equal(raw.includes('bearerToken'), false);
  assert.equal(raw.includes('secret_ref_key'), false);

  const imported = importProjectPackage(raw);
  assert.equal(imported.title, 'Export Safety');
  assert.equal('apiKey' in imported, false);
});

test('stripSecretsDeep handles arrays and nested objects', () => {
  const result = stripSecretsDeep([{ password: 'pw', name: 'Hero' }]);
  assert.deepEqual(result, [{ name: 'Hero' }]);
});

test('English and Bangla locale bundles have exact key parity', () => {
  const en = JSON.parse(fs.readFileSync(path.join(root, 'packages/i18n/en.json'), 'utf8'));
  const bn = JSON.parse(fs.readFileSync(path.join(root, 'packages/i18n/bn.json'), 'utf8'));
  const parity = checkLocaleParity(en, bn);
  assert.equal(parity.ok, true, `Locale mismatch: ${JSON.stringify(parity)}`);
  assert.equal(getTranslation(bn, 'nav.projects', en), 'প্রজেক্টসমূহ');
  assert.equal(getTranslation({}, 'app.name', en), 'CineAI Studio');
});
