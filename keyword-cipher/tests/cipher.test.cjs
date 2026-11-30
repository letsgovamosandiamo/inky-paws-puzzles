const {test} = require('node:test');
const assert = require('node:assert/strict');
require('../js/cipher.js');
const build = (options = {}) => Cipher.build({mode:'original', language:'English', keyword:'PEAR', ...options});
test('PEAR grid and reverse pairs', () => {
  const c = build();
  assert.equal(c.grid.join(''), 'PEARBCDFGHIKLMNOQSTUVWXYZ');
  assert.equal(c.mapping.get('P'), 'Z');
  assert.equal(c.mapping.get('Z'), 'P');
  assert.equal(c.mapping.get('L'), 'L');
});
test('duplicate keyword letters and I/J, punctuation and spacing', () => {
  assert.deepEqual(build({keyword:'PPEEAARR'}).grid, build().grid);
  const c = build({message:'Jill, go!\n  PEAR?'});
  assert.equal(c.transform(c.encrypted), 'Iill, go!\n  PEAR?');
});
test('multilingual round trips', () => {
  for (const [language, message] of Object.entries({Spanish:'Niño',Russian:'Ёж',French:'Crème brûlée', German:'Grüße', Pinyin:'Nǐ hǎo'})) {
    const c = build({mode:'extended', language, keyword:language === 'Russian' ? 'ЁЖ' : 'A', message});
    assert.deepEqual(c.errors, []);
    assert.equal(c.transform(c.encrypted), message);
    if (language === 'Russian') assert.deepEqual([c.rows,c.columns,c.grid.length], [6,6,33]);
  }
});
test('custom ordering and accent folding', () => {
  assert.equal(build({mode:'extended',language:'Custom',custom:'ΩΔΣ',keyword:'Σ'}).grid.join(''),'ΣΩΔ');
  const c = build({mode:'extended',language:'French',keyword:'É',message:'Été 猫',fold:true});
  assert.equal(c.transform(c.encrypted),'Ete 猫');
  assert.ok(c.warnings.some(w => w.includes('猫')));
});
test('manual order validates the entire permutation and keyword prefix', () => {
  const options = {mode:'extended',language:'Custom',custom:'ABCDE',keyword:'CA',manual:true};
  const c = build({...options,manualOrder:'C A E D B',message:'Cab, e!' });
  assert.deepEqual(c.errors, []);
  assert.equal(c.encrypted, 'Bdc, e!');
  assert.equal(c.transform(c.encrypted), 'Cab, e!');
  assert.ok(build({...options,manualOrder:'ABCDE'}).errors.length);
  assert.ok(build({...options,manualOrder:'CAADE'}).errors.length);
});
