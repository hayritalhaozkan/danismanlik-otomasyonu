import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addZimbraTemplate,
  createStudentToAdvisorZimbraUrl,
  createZimbraComposeUrl,
  deleteZimbraTemplate,
  updateZimbraTemplate
} from './zimbraCompose.js';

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

test('Zimbra compose URL includes editable subject and body template', () => {
  const url = new URL(createZimbraComposeUrl(
    ['233301905'],
    {
      subject: 'Danışmanlık hatırlatması',
      body: 'Merhaba {{adSoyad}}, öğrenci numaranız {{ogrenciNo}}.'
    },
    [{ ogrenci_no: '233301905', ad_soyad: 'Elif Yıldırım' }]
  ));

  assert.equal(url.searchParams.get('subject'), 'Danışmanlık hatırlatması');
  assert.equal(
    url.searchParams.get('body'),
    'Merhaba Elif Yıldırım, öğrenci numaranız 233301905.'
  );
});

test('Zimbra templates support add, update, and delete operations', () => {
  const added = addZimbraTemplate([], 'Toplantı', 'Merhaba', 'Gelişmiş');
  assert.equal(added.length, 1);
  assert.equal(added[0].name, 'Toplantı');

  const updated = updateZimbraTemplate(
    added,
    added[0].id,
    { name: 'Danışmanlık', subject: 'Yeni konu', body: 'Yeni mesaj' }
  );
  assert.equal(updated[0].name, 'Danışmanlık');
  assert.equal(updated[0].subject, 'Yeni konu');

  assert.deepEqual(deleteZimbraTemplate(updated, updated[0].id), []);
});

test('student-to-advisor Zimbra compose URL targets ogrposta.selcuk.edu.tr with advisor email', () => {
  const url = new URL(createStudentToAdvisorZimbraUrl('ekaraca@selcuk.edu.tr'));
  assert.equal(url.origin, 'https://ogrposta.selcuk.edu.tr');
  assert.equal(url.searchParams.get('view'), 'compose');
  assert.equal(url.searchParams.get('to'), 'ekaraca@selcuk.edu.tr');
  assert.equal(createStudentToAdvisorZimbraUrl(''), null);
});
