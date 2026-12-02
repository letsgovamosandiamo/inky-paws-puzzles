function installCipher(root) {
  const latin = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const alphabets = {
    English: latin, Spanish: 'ABCDEFGHIJKLMNÑOPQRSTUVWXYZ',
    French: latin + 'ÀÂÆÇÉÈÊËÎÏÔŒÙÛÜŸ',
    German: latin + 'ÄÖÜẞ', Italian: latin + 'ÀÈÉÌÒÙ',
    Portuguese: latin + 'ÀÁÂÃÇÉÊÍÓÔÕÚÜ',
    Russian: 'АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯ',
    Pinyin: latin + 'ĀÁǍÀĒÉĚÈĪÍǏÌŌÓǑÒŪÚǓÙÜǕǗǙǛŃŇǸḾÊ'
  };
  const segmenter = new Intl.Segmenter(undefined, {granularity: 'grapheme'});
  const symbols = value => Array.from(segmenter.segment(value.normalize('NFC')), s => s.segment);
  const unique = values => [...new Set(values)];
  function build(settings) {
    const original = settings.mode === 'original';
    const normalize = s => {
      let value = s.replace(/ß/g, 'ẞ').toUpperCase();
      if (settings.fold) value = value.normalize('NFD').replace(/\p{M}/gu, '');
      if (original) value = value.replace(/J/g, 'I');
      return value.normalize('NFC');
    };
    const preset = Object.hasOwn(alphabets, settings.language) ? alphabets[settings.language] : settings.custom;
    const raw = original ? latin.replace('J', '') : preset || '';
    const alphabet = unique(symbols(raw).filter(s => !/^\s+$/u.test(s)).map(normalize));
    const active = new Set(alphabet);
    const warnings = [];
    const errors = [];
    if (original) warnings.push('Original mode combines I and J. Every J becomes I.');
    if (settings.fold) warnings.push('Diacritic normalization removes marks and may merge distinct letters.');
    if (alphabet.length < 2 || alphabet.length > 144 || alphabet.some(s => symbols(s).length !== 1)) errors.push('Use 2–144 distinct single-grapheme alphabet entries after normalization.');
    const normalizeKeyword = value => unique(symbols(value).filter(s => !/^\s+$/u.test(s)).map(normalize));
    const keyword = normalizeKeyword(settings.keyword || '');
    if (!keyword.length) errors.push('Enter a keyword.');
    if (keyword.some(s => !active.has(s))) errors.push('The keyword contains characters outside the alphabet.');
    const keyed = unique([...keyword.filter(s => active.has(s)), ...alphabet]);
    let grid = keyed;
    if (!original && settings.manual && settings.manualOrder) {
      const manual = symbols(settings.manualOrder).filter(s => !/^\s+$/u.test(s)).map(normalize);
      if (manual.length !== keyed.length || new Set(manual).size !== keyed.length ||
          manual.some(s => !active.has(s)) || keyword.some((s, i) => manual[i] !== s)) {
        errors.push('Manual order must start with the unique keyword letters and include every alphabet letter once.');
      } else grid = manual;
    } else if (!original && settings.manual) errors.push('Enter the completed manual grid order.');
    // Read the upper positions forward and the lower positions backward.
    // Extended layouts reverse the active positions only, excluding padding.
    const cells = grid.map((upper, i) => {
      const opposite = grid.length - 1 - i;
      return {upper, lower:grid[opposite], opposite};
    });
    const mapping = new Map(cells.map(({upper, lower}) => [upper, lower]));
    const display = letter => original && letter === 'I' ? 'I/J' : letter;
    if (grid.some(s => mapping.get(mapping.get(s)) !== s)) errors.push('The mapping is not reversible.');
    function transform(value) {
      return symbols(value).map(s => {
        const result = mapping.get(normalize(s));
        if (!result) return s;
        const lower = result.toLowerCase();
        return s === s.toLowerCase() && s !== s.toUpperCase() && normalize(lower) === result ? lower : result;
      }).join('');
    }
    const message = settings.message || '';
    const messageSymbols = symbols(message);
    const messageErrors = messageSymbols.some(s => active.has(normalize(s))) ? [] : ['Add at least one encodable letter to the message.'];
    const missing = unique(messageSymbols.filter(s => /\p{L}/u.test(s) && !active.has(normalize(s))));
    if (missing.length) warnings.push('Passed through unchanged: ' + missing.join(' '));
    const columns = original ? 5 : Math.max(1, Math.min(144, Math.trunc(settings.columns) || Math.ceil(Math.sqrt(grid.length))));
    const rows = original ? 5 : Math.max(Math.ceil(grid.length / columns), Math.min(144, Math.trunc(settings.rows) || 0));
    return {alphabet, active, keyword, grid, cells, mapping, warnings, errors, messageErrors, columns, rows,
      normalize, normalizeKeyword, display, transform, encrypted: transform(message)};
  }
  root.Cipher = {alphabets, symbols, build};
}
installCipher(globalThis);
