function installGame(root) {
  function el(tag, label, attributes = {}) {
    const element = document.createElement(tag);
    if (label != null) element.textContent = label;
    for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value);
    return element;
  }
  function button(label, action, attributes) {
    const element = el('button', label, {type: 'button', ...attributes});
    element.addEventListener('click', action);
    return element;
  }
  function image(data, alt = '') {
    const img = el('img', null, {alt, draggable: 'false'});
    if (data) img.src = data;
    return img;
  }
  function mount(host, project, options = {}) {
    const {cipher: settings, play, hints, completion, design, audio} = project;
    const cipher = root.Cipher.build(settings);
    const {symbols} = root.Cipher;
    const encoded = symbols(cipher.encrypted);
    const active = s => cipher.active.has(cipher.normalize(s));
    const positions = encoded.flatMap((s, i) => active(s) ? [i] : []);
    const expected = encoded.map(s => cipher.mapping.get(cipher.normalize(s)));
    const key = 'inky-cipher-pairs:' + JSON.stringify([project.id, settings, play, hints.map(h => [h.enabled, h.kind, h.value])]);
    const parts = ['upper', 'lower'];
    const fresh = () => ({answers: {}, grid: {upper:[], lower:[]}, keyword: '', accepted: false, revealedGrid: false,
      used: 0, done: false, mute: false, volume: audio.volume});
    let state = fresh();
    try { if (options.persist) state = {...state, ...JSON.parse(localStorage.getItem(key) || '{}')}; } catch {}
    function save() {
      try { if (options.persist) localStorage.setItem(key, JSON.stringify(state)); } catch {}
    }
    let selected = positions[0];
    let status = '';
    const sound = {};
    for (const name of ['ambience', 'click', 'paper', 'success', 'failure']) {
      if (!audio[name] || options.edit) continue;
      const item = new Audio(audio[name]);
      item.loop = name === 'ambience';
      sound[name] = item;
    }
    function soundSettings() {
      for (const item of Object.values(sound)) {
        item.volume = state.volume;
        item.muted = state.mute;
      }
    }
    function listen(name) {
      if (sound[name]) {
        if (name !== 'ambience') sound[name].currentTime = 0;
        sound[name].play().catch(() => {});
      }
    }
    soundSettings();
    const gridReady = () => cipher.cells.every((cell, i) => parts.every(part => state.grid[part][i] === cell[part]));
    const fillGrid = (...slots) => {
      for (const part of slots) state.grid[part] = cipher.cells.map(cell => cell[part]);
    };
    const canRevealGrid = () => play.hints && play.revealGridHint && !gridReady();
    const normalizeLetter = value => cipher.normalize(value.trim().toUpperCase() === 'I/J' && settings.mode === 'original' ? 'I' : value.trim());
    function fill(index, value, reveal = false) {
      const s = normalizeLetter(value);
      if (s && !cipher.active.has(s)) return false;
      for (const i of positions) {
        if (i === index || ((play.replace || reveal) && cipher.normalize(encoded[i]) === cipher.normalize(encoded[index]))) {
          if (s) state.answers[i] = s;
          else delete state.answers[i];
        }
      }
      return true;
    }
    const matchesKeyword = value => cipher.normalizeKeyword(value).join('') === cipher.keyword.join('');
    function check() {
      const correct = positions.length && positions.every(i => state.answers[i] === expected[i]);
      if (!state.accepted) status = 'Enter the keyword first.';
      else if (!gridReady()) status = 'Complete the decoder grid first.';
      else if (!correct) status = positions.some(i => !state.answers[i]) ? 'Fill in the remaining letters.' : 'Some letters need another look.';
      else state.done = true;
      listen(state.done ? 'success' : 'failure');
      update();
    }
    function restart() {
      state = {...fresh(), mute: state.mute, volume: state.volume};
      selected = positions[0];
      status = '';
      update();
    }
    const enabledHints = hints.filter(hint => {
      if (!hint.enabled) return false;
      if (hint.kind === 'keyword' && hint.value.trim()) return matchesKeyword(hint.value);
      if (hint.kind === 'plaintext-letter') return expected.includes(normalizeLetter(hint.value));
      return true;
    });
    function useHint() {
      const hint = enabledHints[state.used];
      if (!hint) return;
      state.used++;
      if (hint.kind === 'plaintext-letter') {
        const i = positions.find(i => expected[i] === normalizeLetter(hint.value));
        if (i != null) fill(i, expected[i], true);
      }
      if (hint.kind === 'grid') {
        const index = cipher.cells.findIndex((cell, i) => parts.some(part => state.grid[part][i] !== cell[part]));
        if (index >= 0) for (const part of parts) state.grid[part][index] = cipher.cells[index][part];
      }
      update();
    }
    function update(focus) {
      save();
      render();
      if (focus) host.querySelector(focus)?.focus({preventScroll: true});
    }
    let scene;
    function render() {
      const scroll = ['.ip-message','.ip-grid'].map(selector => {
        const node = host.querySelector(selector);
        return [selector, node?.scrollTop || 0, node?.scrollLeft || 0];
      });
      host.replaceChildren();
      scene = el('div', null, {class: 'ip-game', 'data-animation': design.animation});
      for (const [property, value] of Object.entries({ink:design.ink, paper:design.paper, accent:design.accent, backdrop:design.backgroundColor})) {
        scene.style.setProperty('--' + property, value);
      }
      for (const [role, style] of Object.entries(design.type)) {
        for (const [property, value] of Object.entries({family:style.family, size:style.size + 'px', weight:style.weight, color:style.color, leading:style.leading, tracking:style.tracking + 'px', align:style.align})) {
          scene.style.setProperty('--' + role + '-' + property, value);
        }
      }
      host.append(scene);
      draw();
      for (const [selector, top, left] of scroll) {
        const node = host.querySelector(selector);
        if (node) { node.scrollTop = top; node.scrollLeft = left; }
      }
    }
    function typography(node, role) {
      node.classList.add('ip-type');
      node.style.setProperty('--ip-role-size', 'var(--' + role + '-size)');
      for (const [name, property] of Object.entries({family:'fontFamily', size:'fontSize', weight:'fontWeight', color:'color', leading:'lineHeight', tracking:'letterSpacing', align:'textAlign'})) {
        node.style[property] = 'var(--' + role + '-' + name + ')';
      }
      return node;
    }
    function draw() {
      const stage = el('div', null, {class:'ip-stage','data-pattern':design.pattern});
      const background = el('div', null, {class:'ip-backdrop'});
      if (design.background) background.style.backgroundImage = 'url("' + design.background + '")';
      background.style.backgroundSize = design.fit === 'stretch' ? '100% 100%' : design.fit;
      background.style.backgroundPosition = design.position;
      background.style.opacity = design.opacity;
      stage.append(background);
      for (const layer of design.layers) {
        if (!layer.visible && !options.edit) continue;
        const box = el('div', null, {class:'ip-layer ip-' + layer.kind, 'data-layer':layer.id});
        Object.assign(box.style, {
          left:layer.x + '%', top:layer.y + '%', width:layer.w + '%', height:layer.h + '%',
          transform:'rotate(' + layer.rotation + 'deg)', opacity:layer.visible ? layer.opacity : 0.2
        });
        if (layer.kind === 'decoration') box.append(image(layer.src));
        if (layer.kind === 'title') box.append(typography(el('h1', project.title), 'title'));
        if (layer.kind === 'instructions') box.append(typography(el('div', project.instructions || ({
          junior:'Find the keyword, then use the decoder to swap the two letters in each cell.',
          detective:'Find the keyword, complete the decoder, and swap each encrypted letter with its partner.',
          master:'Build the decoder. Swap the two letters in each cell, then check your answer.'
        })[play.mode]), 'instructions'));
        if (layer.kind === 'letter') drawLetter(box, layer);
        if (layer.kind === 'decoder') drawGrid(box, layer);
        if (options.edit) {
          box.classList.add('ip-editable');
          if (options.selected === layer.id) box.classList.add('ip-selected');
          box.append(button(layer.name, event => event.preventDefault(), {class:'ip-layer-label', tabindex:'-1'}));
          if (!layer.locked && options.selected === layer.id) box.append(el('span', null, {class:'ip-resize'}));
          box.addEventListener('pointerdown', e => options.pointer?.(e, layer, box, stage));
        }
        stage.append(box);
      }
      scene.append(stage);
      if (!options.edit) drawControls();
    }
    function drawLetter(box, layer) {
      box.classList.add('ip-sheet');
      if (layer.src) box.append(image(layer.src));
      const area = typography(el('div', null, {class:'ip-message'}), 'message');
      const text = design.text;
      Object.assign(area.style, {left:text.x+'%',top:text.y+'%',width:text.w+'%',height:text.h+'%',transform:'rotate('+text.rotation+'deg)'});
      if (options.edit) area.textContent = cipher.encrypted;
      else encoded.forEach((s, i) => {
        if (!active(s)) { area.append(document.createTextNode(s)); return; }
        const label = cipher.display(state.answers[i] || s);
        area.append(button(label, () => {
          selected = i;
          listen('paper');
          update('#ip-answer');
        }, {class:'ip-glyph' + (selected === i ? ' active' : '') + (state.answers[i] ? ' decoded' : ''),
          'aria-label':'Letter '+(i+1)+': '+s+(state.answers[i] ? ', decoded as '+label : ''),
          'aria-pressed':String(selected === i)}));
      });
      box.append(area);
    }
    function drawGrid(box, layer) {
      if (layer.src) box.append(image(layer.src));
      const grid = typography(el('div', null, {class:'ip-grid', role:'region', 'aria-label':options.edit ? 'Paired decoder preview' : 'Decoder grid',
        tabindex:options.edit ? '-1' : '0'}), 'grid');
      const style = design.grid;
      const minWidth = options.exported ? Math.max(32, Math.min(42, style.size)) : 26;
      grid.style.gridTemplateColumns = 'repeat(' + cipher.columns + ', minmax(' + minWidth + 'px, ' + Math.max(minWidth, style.size) + 'px))';
      grid.style.setProperty('--ip-cell-gap', style.spacing + 'px');
      grid.style.setProperty('--ip-cell-height', Math.max(38, style.size) + 'px');
      const locked = part => options.edit || options.success || state.done || state.revealedGrid ||
        (state.accepted && (play.gridCompletion === 'full' || (part === 'upper' && play.gridCompletion === 'top')));
      for (let i = 0; i < cipher.rows * cipher.columns; i++) {
        const solution = cipher.cells[i];
        const cell = el('div', null, {class:'ip-cell'});
        const coordinates = Math.floor(i/cipher.columns)+1 + '·' + (i%cipher.columns+1);
        if (!solution) cell.classList.add('ip-inactive');
        else {
          cell.style.backgroundColor = style.background;
          cell.style.border = style.borderWidth + 'px solid ' + style.border;
          cell.style.borderRadius = style.radius + 'px';
          if (style.coordinates) cell.append(el('small', coordinates, {class:'ip-coordinate'}));
          for (const part of parts) {
            const value = options.edit ? solution[part] : state.grid[part][i] || '';
            const attributes = {'data-cell':i, 'data-part':part, class:'ip-slot'};
            if (locked(part)) {
              cell.append(el('span', cipher.display(value), attributes));
              continue;
            }
            const input = el('input', null, {...attributes, 'aria-label':part + ' letter, grid position ' + coordinates,
              autocomplete:'off', spellcheck:'false'});
            input.value = cipher.display(value);
            input.addEventListener('change', () => { input.value = cipher.display(state.grid[part][i] || ''); });
            input.addEventListener('input', () => {
              const letter = normalizeLetter(input.value);
              state.grid[part][i] = cipher.active.has(letter) ? letter : '';
              save();
              markPairs(grid);
              host.querySelector('.ip-progress').textContent = progressText();
              const hint = host.querySelector('#ip-reveal-grid');
              if (hint) hint.hidden = !canRevealGrid();
            });
            input.addEventListener('keydown', event => {
              if (event.key !== 'Enter') return;
              event.preventDefault();
              grid.querySelector('input[data-part="' + part + '"][data-cell="' + (i+1) + '"]')?.focus();
            });
            input.addEventListener('focus', () => input.select());
            cell.append(input);
          }
          if (style.keyword && (options.edit || state.accepted || state.revealedGrid) && i < cipher.keyword.length) cell.classList.add('ip-keyword');
        }
        grid.append(cell);
      }
      if (!options.edit) markPairs(grid);
      box.append(grid);
    }
    function markPairs(grid) {
      if (!play.pairs || selected == null) return;
      const letter = cipher.normalize(encoded[selected]);
      Array.from(grid.children).forEach((node, i) => {
        node.classList.toggle('ip-matched', parts.some(part => state.grid[part][i] === letter));
      });
    }
    function progressText() {
      const letters = positions.filter(i => state.answers[i]).length + ' / ' + positions.length + ' letters filled';
      const slots = parts.reduce((count, part) => count + state.grid[part].filter(Boolean).length, 0);
      return letters + (play.progress ? ' · ' + slots + ' / ' + (cipher.cells.length * 2) + ' grid letters filled' : '');
    }
    function drawControls() {
      const controls = el('section', null, {class:'ip-controls', 'aria-label':'Puzzle controls'});
      scene.append(controls);
      if (state.done || options.success) {
        const end = typography(el('div', null, {class:'ip-end', 'data-celebrate':String(completion.animation)}), 'completion');
        end.append(el('h2', completion.title), el('p', completion.message));
        if (completion.image) end.append(image(completion.image));
        if (completion.reveal) end.append(el('p', cipher.transform(cipher.encrypted), {class:'ip-reveal'}));
        let link;
        try { link = new URL(completion.url); } catch {}
        if (completion.continue && link && ['https:', 'http:'].includes(link.protocol)) end.append(el('a', completion.continueLabel, {href:link.href, target:'_blank', rel:'noopener noreferrer'}));
        if (completion.restart) end.append(typography(button('Restart puzzle', options.previewRestart || restart),'buttons'));
        controls.append(end);
        return;
      }
      const keyword = el('input', null, {id:'ip-keyword', autocomplete:'off'});
      keyword.value = state.keyword;
      keyword.addEventListener('input', () => { state.keyword = keyword.value; save(); });
      const checkKeyword = () => {
        if (!matchesKeyword(state.keyword)) {
          status = 'Try another keyword.';
        } else {
          status = 'Keyword accepted.';
          if (!state.accepted) {
            state.accepted = true;
            if (!state.revealedGrid) {
              if (play.gridCompletion === 'full') fillGrid(...parts);
              else if (play.gridCompletion === 'top') fillGrid('upper');
              else cipher.keyword.forEach((letter, i) => { state.grid.upper[i] = letter; });
            }
            update('#ip-keyword');
            return;
          }
        }
        host.querySelector('.ip-status').textContent = status;
        keyword.focus({preventScroll:true});
      };
      keyword.addEventListener('keydown', e => { if (e.key === 'Enter') checkKeyword(); });
      const keywordLabel = el('label', 'Keyword ');
      keywordLabel.append(keyword);
      controls.append(keywordLabel, button('Check keyword', checkKeyword));
      const input = el('input', null, {id:'ip-answer', autocomplete:'off', placeholder:selected == null ? '' : encoded[selected]});
      input.disabled = selected == null;
      input.value = cipher.display(state.answers[selected] || '');
      const apply = () => {
        if (selected == null) return;
        if (!state.accepted) status = 'Enter the keyword first.';
        else if (fill(selected, input.value)) {
          status = '';
          const next = positions.find(i => i > selected && !state.answers[i]) ?? positions.find(i => !state.answers[i]);
          if (next != null) selected = next;
        } else status = 'Enter one letter from the puzzle alphabet.';
        update('#ip-answer');
        host.querySelector('#ip-answer')?.select();
      };
      input.addEventListener('focus', () => input.select());
      input.addEventListener('keydown', e => { if (e.key === 'Enter') apply(); });
      const label = el('label', selected == null ? 'Decoded letter ' : 'Decode '+encoded[selected]+' ');
      label.append(input);
      controls.append(label, button('Apply letter', apply), button('Check answer', check));
      if (play.hints && state.used < enabledHints.length) controls.append(button('Next hint', useHint));
      if (play.hints && play.revealGridHint) {
        const hint = button('Reveal complete grid (hint)', () => {
          if (!canRevealGrid()) return;
          fillGrid(...parts);
          state.revealedGrid = true;
          status = 'Complete decoder revealed.';
          update('#ip-answer');
        }, {id:'ip-reveal-grid'});
        hint.hidden = !canRevealGrid();
        controls.append(hint);
      }
      controls.append(button('Restart puzzle', restart));
      controls.append(el('p', progressText(), {class:'ip-progress'}));
      controls.append(el('p', status, {role:'status', class:'ip-status'}));
      if (play.hints) enabledHints.slice(0,state.used).forEach(hint => {
        const item = typography(el('div',null,{class:'ip-hint'}),'hints');
        if (hint.text) item.append(el(hint.kind === 'keyword' ? 'strong' : 'span', hint.text));
        if (hint.kind === 'keyword-answer') item.append(el('strong', 'The keyword is ' + settings.keyword.trim() + '.'));
        if (hint.image) item.append(image(hint.image, hint.text));
        controls.append(item);
      });
      if (Object.keys(sound).length) {
        const volume = el('input',null,{type:'range', min:'0', max:'1', step:'.05', 'aria-label':'Volume'});
        volume.value = state.volume;
        volume.addEventListener('input', () => { state.volume = Number(volume.value); soundSettings(); save(); });
        controls.append(button(state.mute ? 'Unmute' : 'Mute', () => {
          state.mute = !state.mute;
          soundSettings();
          update();
        }),volume);
      }
      for (const control of controls.querySelectorAll('button')) typography(control,'buttons');
    }
    if (play.hints && play.autoHint && !state.used && enabledHints.length && !options.edit && !options.success) useHint();
    else render();
    const soundEvent = event => {
      if (event.type === 'pointerdown' || ['Enter',' '].includes(event.key)) {
        listen('ambience');
        if (event.target.closest('button')) listen('click');
      }
    };
    host.addEventListener('pointerdown', soundEvent);
    host.addEventListener('keydown', soundEvent);
    return () => {
      host.removeEventListener('pointerdown', soundEvent);
      host.removeEventListener('keydown', soundEvent);
      for (const audio of Object.values(sound)) audio.pause();
    };
  }
  root.KeywordGame = {mount, el, button, image};
}
installGame(globalThis);
