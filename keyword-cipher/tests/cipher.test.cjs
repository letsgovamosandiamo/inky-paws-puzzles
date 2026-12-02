const {test} = require('node:test');
const assert = require('node:assert/strict');
require('../js/cipher.js');
const build = (options = {}) => Cipher.build({mode:'original', language:'English', keyword:'PEAR', ...options});
test('CLUE reproduces all 25 cells in the photographed example', () => {
  const c = build({keyword:'CLUE'});
  assert.deepEqual([c.rows, c.columns], [5, 5]);
  assert.deepEqual(c.cells.map(({upper, lower}) => [c.display(upper), c.display(lower)].join(':')), [
    'C:Z', 'L:Y', 'U:X', 'E:W', 'A:V',
    'B:T', 'D:S', 'F:R', 'G:Q', 'H:P',
    'I/J:O', 'K:N', 'M:M', 'N:K', 'O:I/J',
    'P:H', 'Q:G', 'R:F', 'S:D', 'T:B',
    'V:A', 'W:E', 'X:U', 'Y:L', 'Z:C'
  ]);
});
test('PEAR grid and reverse pairs', () => {
  const c = build({message:'Look under the red mitten.\nA silver bell marks the next clue.'});
  assert.equal(c.grid.join(''), 'PEARBCDFGHIKLMNOQSTUVWXYZ');
  assert.equal(c.cells.map(cell => cell.lower).join(''), 'ZYXWVUTSQONMLKIHGFDCBRAEP');
  assert.equal(c.encrypted, 'Lhhm cityw doy wyt knddyi.\nX fnlbyw vyll kxwmf doy iyad ulcy.');
  assert.equal(c.transform(c.encrypted), 'Look under the red mitten.\nA silver bell marks the next clue.');
  for (const letter of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') {
    assert.equal(c.transform(c.transform(letter)), letter === 'J' ? 'I' : letter);
  }
});
test('duplicate keyword letters and I/J, punctuation and spacing', () => {
  assert.deepEqual(build({keyword:'PPEEAARR'}).grid, build().grid);
  const c = build({message:'Jill, go!\n  PEAR?'});
  assert.equal(c.transform(c.encrypted), 'Iill, go!\n  PEAR?');
});
test('custom inputs regenerate the grid and ciphertext independently', () => {
  const message = 'Jill, meet at 12!\n Bring tea ☕. 猫';
  const clue = build({keyword:'CLUE', message});
  const christmas = build({keyword:'CHRISTMAS', message});
  assert.notDeepEqual(clue.cells, christmas.cells);
  assert.notEqual(clue.encrypted, christmas.encrypted);
  for (const c of [clue, christmas, build({keyword:'CCLLUUUEE', message})]) {
    assert.deepEqual([...c.errors, ...c.messageErrors], []);
    assert.equal(c.transform(c.encrypted), message.replace('J', 'I'));
    assert.ok(c.encrypted.includes('12!\n '));
    assert.ok(c.warnings.some(warning => warning.includes('猫')));
  }
  const short = build({keyword:'CHRISTMAS', message:'Hi'});
  assert.deepEqual(short.cells, christmas.cells);
  assert.equal(short.transform(short.encrypted), 'Hi');
  assert.equal(christmas.encrypted, build({message, keyword:'CHRISTMAS'}).encrypted);
});
test('missing or unsupported inputs are identified separately', () => {
  assert.ok(build({keyword:'  '}).errors.includes('Enter a keyword.'));
  assert.ok(build({keyword:'CLUE!'}).errors.includes('The keyword contains characters outside the alphabet.'));
  for (const message of ['', '  \n ', '123?! ☕']) {
    const c = build({message});
    assert.ok(c.messageErrors.length);
    assert.equal(c.encrypted, message);
  }
});
test('multilingual round trips', () => {
  const messages = {English:'Jill',Spanish:'Niño',Russian:'Ёж',French:'Crème brûlée',German:'Grüße',
    Italian:'Perché',Portuguese:'Maçã',Pinyin:'Nǐ hǎo'};
  for (const [language, message] of Object.entries(messages)) {
    const c = build({mode:'extended', language, keyword:language === 'Russian' ? 'ЁЖ' : 'A', message});
    assert.deepEqual(c.errors, []);
    assert.equal(c.transform(c.encrypted), message);
    for (const letter of c.alphabet) assert.equal(c.transform(c.transform(letter)), letter);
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
