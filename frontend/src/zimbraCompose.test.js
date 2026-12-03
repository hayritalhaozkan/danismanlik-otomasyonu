import test from 'node:test';
import assert from 'node:assert/strict';
import { createZimbraComposeUrl } from './zimbraCompose.js';

test('selected students open a Zimbra compose URL with distinct institutional addresses', () => {
  const url = new URL(createZimbraComposeUrl(['202633001', '202633002', '202633001']));

  assert.equal(url.origin, 'https://ogrposta.selcuk.edu.tr');
  assert.equal(url.searchParams.get('view'), 'compose');
  assert.equal(
    url.searchParams.get('to'),
    '202633001@ogr.selcuk.edu.tr,202633002@ogr.selcuk.edu.tr'
  );
});

test('no selected students produces no Zimbra redirect URL', () => {
  assert.equal(createZimbraComposeUrl([]), null);
});
