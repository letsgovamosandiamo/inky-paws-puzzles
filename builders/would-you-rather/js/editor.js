(() => {
  const $ = id => document.getElementById(id);
  const storageKey = 'inky-would-you-rather-v1';
  const settingInputs = [...document.querySelectorAll('[data-setting]')];
  const cardInputs = [...document.querySelectorAll('[data-card]')];
  const sections = [...document.querySelectorAll('[data-section]')];
  let project = RatherProject.example();
  let selected = 0;
  let parsed;
  let dragged;
  let refreshPreviewDesign;
  let designEditor;
  const notify = text => { $('status').textContent = text; };
  const element = (tag, text) => {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    return node;
  };
  try {
    const saved = localStorage.getItem(storageKey);
    if (saved) project = RatherProject.read(JSON.parse(saved));
  } catch (error) { notify(error.message); }

  const slug = () => project.settings.title.trim().toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'would-you-rather';
  function download(text, name, type) {
    const url = URL.createObjectURL(new Blob([text], {type}));
    const link = element('a');
    link.href = url;
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  function list(messages) {
    const node = element('ul');
    for (const message of messages) node.append(element('li', message));
    return node;
  }
  function preview(start) {
    refreshPreviewDesign = mountRather($('preview-game'), project, start);
  }
  function updateValidation() {
    const problems = RatherProject.validate(project);
    $('validation').replaceChildren(problems.length ? list(problems) : element('p', 'Ready to export · ' + project.cards.length + ' cards'));
  }
  function showSection(section) {
    for (const button of sections) {
      const active = button.dataset.section === section;
      button.setAttribute('aria-current', String(active));
      if (button.dataset.section !== 'preview') $(button.dataset.section).hidden = !active;
    }
    $('editor').hidden = section === 'preview';
    if (section === 'design') designEditor();
  }
  function syncCardNames() {
    const labels = $('card-order').querySelectorAll('button');
    project.cards.forEach((card, i) => {
      const title = card.title.trim() || card.a.trim() || 'Untitled card';
      labels[i].textContent = title;
      labels[i].setAttribute('aria-label', 'Edit Card ' + (i + 1) + ': ' + title);
      labels[i].setAttribute('aria-pressed', String(i === selected));
    });
  }
  function move(from, to) {
    if (from === to || from < 0 || to < 0 || from >= project.cards.length || to >= project.cards.length) return;
    const [card] = project.cards.splice(from, 1);
    project.cards.splice(to, 0, card);
    selected = to;
    syncCards();
    preview(selected);
  }
  function syncCards() {
    $('card-count').textContent = '(' + project.cards.length + ')';
    const card = project.cards[selected];
    $('card-fields').hidden = !card;
    $('clear-cards').disabled = !project.cards.length;
    $('move-up').disabled = selected <= 0;
    $('move-down').disabled = selected >= project.cards.length - 1;
    for (const input of cardInputs) {
      const key = input.dataset.card;
      input.value = card ? (key === 'expressions' ? card[key].join('\n') : card[key]) : '';
    }
    $('card-order').replaceChildren(...project.cards.map((_, i) => {
      const row = element('li');
      const button = element('button');
      button.draggable = true;
      button.onclick = () => {
        selected = i;
        syncCards();
        preview(i);
        $('card-fields').querySelector('input').focus();
      };
      row.append(button);
      button.ondragstart = event => {
        dragged = i;
        event.dataTransfer.effectAllowed = 'move';
        event.dataTransfer.setData('text/plain', String(i));
      };
      button.ondragend = () => { dragged = undefined; row.classList.remove('drag-target'); };
      row.ondragover = event => {
        if (dragged == null || dragged === i) return;
        event.preventDefault();
        row.classList.add('drag-target');
        event.dataTransfer.dropEffect = 'move';
      };
      row.ondragleave = event => {
        if (!row.contains(event.relatedTarget)) row.classList.remove('drag-target');
      };
      row.ondrop = event => {
        if (dragged == null) return;
        event.preventDefault();
        move(dragged, i);
        dragged = undefined;
        row.classList.remove('drag-target');
      };
      return row;
    }));
    syncCardNames();
    updateValidation();
  }
  function syncProject() {
    for (const input of settingInputs) {
      const value = project.settings[input.dataset.setting];
      if (input.type === 'checkbox') input.checked = value;
      else input.value = value;
    }
    selected = 0;
    syncLegacyDesignFields();
    syncCards();
    preview();
  }
  for (const button of sections) button.onclick = () => showSection(button.dataset.section);
  for (const input of settingInputs) {
    input.oninput = () => {
      project.settings[input.dataset.setting] = input.type === 'checkbox' ? input.checked : input.value;
      updateValidation();
      preview();
    };
  }
  for (const input of cardInputs) {
    input.oninput = () => {
      const key = input.dataset.card;
      project.cards[selected][key] = key === 'expressions' ? input.value.split('\n').map(value => value.trim()).filter(Boolean) : input.value;
      syncCardNames();
      updateValidation();
      preview(selected);
    };
  }
  $('add-card').onclick = () => {
    selected = project.cards.push(RatherProject.blank()) - 1;
    syncCards();
    preview(selected);
    $('card-fields').querySelector('input').focus();
  };
  $('duplicate-card').onclick = () => {
    project.cards.splice(selected + 1, 0, structuredClone(project.cards[selected]));
    selected++;
    syncCards();
    preview(selected);
  };
  $('delete-card').onclick = () => {
    if (!confirm('Delete this card?')) return;
    project.cards.splice(selected, 1);
    selected = Math.max(0, Math.min(selected, project.cards.length - 1));
    syncCards();
    preview(selected);
  };
  $('clear-cards').onclick = () => {
    if (!confirm('Clear all cards in the current game?')) return;
    project.cards = [];
    syncProject();
  };
  $('move-up').onclick = () => move(selected, selected - 1);
  $('move-down').onclick = () => move(selected, selected + 1);
  $('preview-card').onclick = () => {
    preview(selected);
    showSection('preview');
    $('preview-game').querySelector('h2')?.focus();
  };
  function clearParse() {
    parsed = undefined;
    $('parsed').replaceChildren();
    $('append').disabled = $('replace').disabled = true;
  }
  function parse() {
    parsed = RatherProject.parse($('bulk-text').value);
    const summary = element('p', parsed.cards.length + ' cards parsed');
    const cards = element('ol');
    for (const [i, card] of parsed.cards.entries()) {
      const details = element('details');
      details.open = i === 0;
      details.append(element('summary', card.title || 'Card ' + (i + 1)));
      for (const [label, text] of [['Choice A', card.a], ['Choice B', card.b],
        ['Expressions', card.expressions.join(' · ')], ['Bonus challenge', card.bonus]]) {
        if (text) details.append(element('p', label + ': ' + text));
      }
      const row = element('li');
      row.append(details);
      cards.append(row);
    }
    $('parsed').replaceChildren(summary);
    if (parsed.errors.length) $('parsed').append(list(parsed.errors));
    if (parsed.cards.length) $('parsed').append(cards);
    $('append').disabled = $('replace').disabled = !parsed.cards.length || !!parsed.errors.length;
  }
  $('bulk-text').oninput = clearParse;
  $('parse').onclick = parse;
  $('clear-input').onclick = () => { $('bulk-text').value = ''; clearParse(); };
  function useParsed(replace) {
    if (!parsed || parsed.errors.length) return;
    if (replace && project.cards.length && !confirm('Replace all existing cards with the parsed cards?')) return;
    const count = parsed.cards.length;
    selected = replace ? 0 : project.cards.length;
    project.cards = [...(replace ? [] : project.cards), ...parsed.cards];
    clearParse();
    syncCards();
    showSection('cards');
    preview(selected);
    notify(count + ' cards imported. You can edit them individually.');
  }
  $('append').onclick = () => useParsed(false);
  $('replace').onclick = () => useParsed(true);
  $('import-text').onclick = () => $('txt-file').click();
  $('txt-file').onchange = async event => {
    const [file] = event.target.files;
    event.target.value = '';
    if (!file) return;
    try {
      $('bulk-text').value = await file.text();
      parse();
    } catch (error) { notify(error.message); }
  };
  $('save-project').onclick = () => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(project));
      notify('Project saved in this browser.');
    } catch { notify('Browser storage is unavailable or full. Export Project saves a JSON copy.'); }
  };
  $('load-project').onclick = () => {
    try {
      const data = localStorage.getItem(storageKey);
      if (!data) throw new Error('There is no project saved in this browser.');
      const saved = RatherProject.read(JSON.parse(data));
      if (!confirm('Load the saved project and replace the current editor contents?')) return;
      project = saved;
      syncProject();
      notify('Saved project loaded.');
    } catch (error) { notify(error.message); }
  };
  $('duplicate-project').onclick = () => {
    project = structuredClone(project);
    project.settings.title += ' (copy)';
    syncProject();
    notify('Editing a duplicate. Your saved project remains available until you save again.');
  };
  $('export-project').onclick = () => download(JSON.stringify(project, null, 2), slug() + '.json', 'application/json');
  $('import-project').onclick = () => $('json-file').click();
  $('json-file').onchange = async event => {
    const [file] = event.target.files;
    event.target.value = '';
    if (!file) return;
    try {
      const incoming = RatherProject.read(JSON.parse(await file.text()));
      if (!confirm('Import this project and replace the current editor contents?')) return;
      project = incoming;
      syncProject();
      notify('Project imported.');
    } catch (error) { notify(error.message); }
  };
  $('restore').onclick = () => {
    if (!confirm('Restore the example and replace the current settings and cards?')) return;
    project = RatherProject.example();
    syncProject();
  };
  $('copy-cards').onclick = async () => {
    const text = RatherProject.toText(project.cards);
    try {
      await navigator.clipboard.writeText(text);
      $('copy-fallback').hidden = true;
      notify('Cards copied as pipe-separated text.');
    } catch {
      $('copy-fallback').hidden = false;
      const field = $('copy-fallback').querySelector('textarea');
      field.value = text;
      field.select();
      notify('Cards selected. Press Ctrl+C or Command+C to copy.');
    }
  };
  $('export-cards').onclick = () => download(RatherProject.toText(project.cards), slug() + '-cards.txt', 'text/plain;charset=utf-8');
  $('open-export').onclick = () => $('export').click();
  function buildPuzzle(value) {
    return {
      title:value.settings.title, filename:slug(), css:ratherCSS + ratherDesignCSS,
      source:applyRatherDesign.toString() + '\n' + mountRather.toString() +
        '\nmountRather(document.getElementById("puzzle"),' + PuzzleExport.scriptJSON(value) + ');'
    };
  }
  function syncLegacyDesignFields() {
    for (const input of settingInputs.filter(item => ['theme','font'].includes(item.dataset.setting))) {
      input.closest('label').hidden = !!project.design;
    }
  }
  designEditor = mountRatherDesignEditor({
    getProject:() => project, notify, buildPuzzle,
    change: design => {
      if (design) project.design = design;
      else delete project.design;
      syncLegacyDesignFields();
      refreshPreviewDesign();
    }
  });
  PuzzleExport.connect($('export'), () => {
    const errors = RatherProject.validate(project);
    if (errors.length) throw new Error(errors.join(' '));
    return buildPuzzle(project);
  }, {copyLabel:'Copy self-contained iframe', downloadIframe:true, openIframe:true});
  const style = element('style', ratherCSS + ratherDesignCSS);
  document.head.append(style);
  syncProject();
})();
