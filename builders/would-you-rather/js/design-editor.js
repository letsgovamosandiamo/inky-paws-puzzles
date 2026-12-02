function mountRatherDesignEditor({getProject, change, notify, buildPuzzle}) {
  const $ = id => document.getElementById(id);
  const {schema, groups, presets, defaultDesign, preset, read} = RatherDesign;
  const localKey = 'inky-would-you-rather-theme-v1';
  let selected = 'Background';
  let revision = 0;
  let sizeTimer;
  const el = (tag, text) => {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    return node;
  };
  const addButton = (parent, text, click) => {
    const button = el('button', text);
    button.type = 'button';
    button.onclick = click;
    parent.append(button);
    return button;
  };
  const designOf = project => project.design || defaultDesign(project.settings);
  const get = () => designOf(getProject());

  function measure() {
    clearTimeout(sizeTimer);
    $('design-size').textContent = 'Estimating iframe size…';
    $('design-warning').textContent = '';
    sizeTimer = setTimeout(() => {
      const project = getProject();
      const snippet = PuzzleExport.iframe(buildPuzzle(project), {width:960,height:540,fullscreen:true});
      const bytes = new TextEncoder().encode(snippet).length;
      const size = bytes >= 1024 * 1024 ? (bytes / (1024 * 1024)).toFixed(2) + ' MiB' : Math.ceil(bytes / 1024) + ' KiB';
      $('design-size').textContent = 'Estimated iframe size · ' + size;
      $('design-warning').textContent = bytes >= 1024 * 1024
        ? 'This is a large embed. Some editors or clipboards may have size limits. Resize images or download the iframe code as TXT.' : '';
    }, 180);
  }

  function update(group, key, value) {
    const design = get();
    const linked = design.links.cards && (group === 'a' || group === 'b');
    for (const name of linked ? ['a','b'] : [group]) {
      design[name][key] = value;
      if (value && key === 'text' && 'useText' in design[name]) design[name].useText = true;
    }
    if (group === 'layout' && key === 'alignment') design.title.align = value;
    change(design);
    measure();
  }

  function fieldset(title) {
    const field = el('fieldset');
    field.append(el('legend',title));
    $('design-controls').append(field);
    return field;
  }
  function scalar(parent, group, key, spec, value) {
    const label = el('label',spec.label);
    const input = el(spec.choices ? 'select' : 'input');
    if (spec.choices) {
      for (const [id, title] of Object.entries(spec.choices)) input.add(new Option(title,id));
    } else input.type = spec.type;
    let current;
    if (spec.type === 'range') {
      Object.assign(input,{min:spec.min,max:spec.max,step:spec.step});
      current = el('span',String(value));
      current.className = 'design-value';
    }
    if (spec.type === 'checkbox') {
      input.checked = value;
      label.className = 'check';
      label.prepend(input);
    } else {
      input.value = value;
      label.append(input);
    }
    input.oninput = () => {
      const next = spec.type === 'checkbox' ? input.checked : spec.type === 'range' ? input.valueAsNumber : input.value;
      update(group,key,next);
      if (current) current.textContent = String(next);
      if (group === 'links') render();
      else if (group === 'layout' && key === 'alignment') return;
      else if (get().links.cards && (group === 'a' || group === 'b')) {
        const twin = $('design-' + (group === 'a' ? 'b' : 'a') + '-' + key);
        if (twin) {
          if (spec.type === 'checkbox') twin.checked = next;
          else twin.value = next;
          if (current) twin.nextElementSibling.textContent = String(next);
        }
      }
      if (key === 'text' && 'useText' in get()[group]) {
        const targets = get().links.cards && (group === 'a' || group === 'b') ? ['a','b'] : [group];
        targets.forEach(name => { $('design-' + name + '-useText').checked = true; });
      }
    };
    input.id = 'design-' + group + '-' + key;
    if (current) label.append(current);
    parent.append(label);
  }

  async function imageData(file, resize) {
    if (!/^image\/(png|jpeg|webp)$/.test(file.type)) throw new Error('Choose a PNG, JPG or WebP image.');
    const data = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error('Could not read the image.'));
      reader.readAsDataURL(file);
    });
    const preview = new Image();
    preview.src = data;
    try { await preview.decode(); } catch { throw new Error('Could not decode the image.'); }
    if (!resize) return data;
    const ratio = Math.min(1,1600 / Math.max(preview.naturalWidth,preview.naturalHeight));
    const canvas = el('canvas');
    canvas.width = Math.max(1,Math.round(preview.naturalWidth * ratio));
    canvas.height = Math.max(1,Math.round(preview.naturalHeight * ratio));
    canvas.getContext('2d').drawImage(preview,0,0,canvas.width,canvas.height);
    const compressed = canvas.toDataURL('image/webp',.82);
    if (!compressed.startsWith('data:image/webp;')) throw new Error('This browser could not compress the image as WebP.');
    return compressed;
  }

  function upload(parent, group, key, spec, value) {
    const block = el('div');
    block.className = 'design-upload';
    const label = el('label',spec.label);
    const file = el('input');
    file.type = 'file';
    file.accept = 'image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp';
    label.append(file);
    block.append(label);
    const compress = el('label');
    compress.className = 'check design-help';
    const resize = el('input');
    resize.type = 'checkbox';
    compress.append(resize, document.createTextNode(' Resize this upload (max 1600 px, WebP 82%)'));
    block.append(compress);
    if (value) {
      const thumbnail = el('img');
      thumbnail.src = value;
      thumbnail.alt = '';
      block.append(thumbnail);
      addButton(block,'Remove ' + spec.label.toLowerCase(),() => { update(group,key,''); render(); });
    }
    file.onchange = async () => {
      const chosen = file.files[0];
      const project = getProject();
      const originalRevision = revision;
      if (!chosen) return;
      file.disabled = true;
      try {
        const data = await imageData(chosen,resize.checked);
        if (project !== getProject() || revision !== originalRevision) {
          notify('The image was not applied because the project or theme changed during upload.');
          file.disabled = false;
          file.value = '';
          return;
        }
        update(group,key,data);
        render();
        notify(resize.checked ? 'Compressed image embedded.' : 'Original image embedded.');
      } catch (error) {
        notify(error.message);
        file.disabled = false;
        file.value = '';
      }
    };
    parent.append(block);
  }

  function themes() {
    const parent = fieldset('Design presets');
    const label = el('label','Preset');
    const options = el('select');
    options.id = 'design-preset';
    label.append(options);
    parent.append(label);
    for (const name of Object.keys(presets)) options.add(new Option(name,name));
    addButton(parent,'Apply Preset',() => replace(preset(options.value),options.value + ' applied.'));
    const custom = fieldset('Custom theme');
    addButton(custom,'Save Custom Theme',() => {
      try {
        localStorage.setItem(localKey,JSON.stringify(get()));
        notify('Custom theme saved in this browser.');
      } catch { notify('Browser storage is full or unavailable. Export the project JSON to keep this design.'); }
    });
    addButton(custom,'Load Custom Theme',() => {
      try {
        const stored = localStorage.getItem(localKey);
        if (!stored) throw new Error('There is no custom theme saved in this browser.');
        replace(read(JSON.parse(stored)),'Custom theme loaded.');
      } catch (error) { notify(error.message); }
    });
    addButton(custom,'Reset Theme to Default',() => replace(defaultDesign(),'Default theme restored.'));
  }

  function replace(design, message) {
    const previous = get();
    const replacesImage = Object.entries(schema).some(([group, fields]) =>
      Object.entries(fields).some(([key, spec]) =>
        spec.type === 'image' && previous[group][key] && previous[group][key] !== design[group][key]));
    if (replacesImage && !confirm('This change replaces one or more uploaded images in the current design. Continue?')) return;
    revision++;
    change(design);
    render();
    measure();
    notify(message);
  }
  function render() {
    const design = get();
    $('design-controls').replaceChildren();
    for (const child of $('design-sections').children) child.setAttribute('aria-current',String(child.textContent === selected));
    if (selected === 'Themes') { themes(); return; }
    for (const [group,title] of groups[selected]) {
      const parent = fieldset(title);
      const values = design[group === 'b' && design.links.cards ? 'a' : group];
      for (const [key,spec] of Object.entries(schema[group])) {
        if (spec.type === 'image') upload(parent,group,key,spec,values[key]);
        else scalar(parent,group,key,spec,values[key]);
      }
      if (group === 'links') continue;
      addButton(parent,'Reset ' + title,() => {
        const next = structuredClone(get());
        const defaults = defaultDesign(getProject().settings);
        next[group] = defaults[group];
        if (next.links.cards && (group === 'a' || group === 'b')) next.a = next.b = defaults[group];
        replace(next,title + ' reset.');
      });
    }
  }

  for (const name of Object.keys(groups)) {
    addButton($('design-sections'),name,() => { selected = name; render(); });
  }
  return () => { revision++; render(); measure(); };
}
