(() => {
  const {el, button} = KeywordGame;
  const $ = id => document.getElementById(id);
  const savedKey = 'inky-keyword-project-v1';
  let project = Projects.fresh(true);
  try {
    const saved = localStorage.getItem(savedKey);
    if (saved) project = Projects.read(JSON.parse(saved));
  } catch {}
  let section = 'Message';
  let role = 'message';
  let selected = project.design.layers.find(l => l.kind === 'letter').id;
  let mode = 'edit';
  let template = Object.keys(Projects.themes)[0];
  let dispose;
  let previousError = '';
  const undo = [];
  const redo = [];
  const baseStyle = el('style', gameCSS);
  const fontStyle = el('style');
  document.head.append(baseStyle, fontStyle);
  const welcome = 'Edit the demo or start a new project.';
  const notice = message => { $('notice').textContent = message; };
  const labels = ['Message','Alphabet','Grid','Design','Fonts','Gameplay','Hints','Audio','Completion','Templates','Project'];
  const ready = () => {
    const c = Cipher.build(project.cipher);
    return [...c.errors, ...c.messageErrors];
  };
  function remember() {
    undo.push(Projects.clone(project));
    if (undo.length > 35) undo.shift();
    redo.length = 0;
  }
  function sync() {
    $('undo').disabled = !undo.length;
    $('redo').disabled = !redo.length;
    $('edit').setAttribute('aria-pressed', String(mode === 'edit'));
    $('play').setAttribute('aria-pressed', String(mode === 'play'));
  }
  function change(action, full = true) {
    remember();
    action();
    draw(full);
  }
  function draw(full = true) {
    if (full) {
      settings();
      layers();
    }
    const errors = ready();
    if (errors.length || previousError) notice(errors.join(' '));
    previousError = errors.join(' ');
    const css = Projects.fontCSS(project.design.fonts);
    if (fontStyle.textContent !== css) fontStyle.textContent = css;
    dispose?.();
    dispose = KeywordGame.mount($('scene'), project, {edit:mode === 'edit', success:mode === 'success', previewRestart:mode === 'success' ? () => { mode = 'play'; draw(false); } : null, selected, pointer});
    sync();
    updateOutputs();
  }
  function updateOutputs() {
    const c = Cipher.build(project.cipher);
    if ($('cipher-output')) $('cipher-output').value = c.errors.length ? '' : c.encrypted;
    if ($('decoded-preview')) $('decoded-preview').textContent = [...c.errors, ...c.messageErrors].join(' ') || c.transform(c.encrypted);
    if ($('alphabet-report')) $('alphabet-report').textContent = c.grid.length+' active characters · '+c.columns+' × '+c.rows+'. '+[...c.warnings,...c.errors].join(' ');
    if ($('message-report')) $('message-report').textContent = c.warnings.join(' ');
  }
  function control(parent, name, obj, key, config = {}) {
    const {type = 'text', options, min, max, step, after} = config;
    const label = el('label', null, {class:type === 'checkbox' ? 'check' : 'field'});
    const input = options ? el('select') : type === 'textarea' ? el('textarea',null,{rows:config.rows || 3}) : el('input',null,{type});
    if (options) {
      for (const entry of options) {
        const [value, title] = Array.isArray(entry) ? entry : [entry,entry];
        input.append(el('option',title,{value}));
      }
    }
    for (const [key,value] of Object.entries({min,max,step})) if (value != null) input.setAttribute(key,value);
    if (type === 'checkbox') input.checked = obj[key];
    else input.value = obj[key];
    label.append(type === 'checkbox' ? input : el('span', name), type === 'checkbox' ? el('span', name) : input);
    parent.append(label);
    let before;
    let changed = false;
    function commit(full) {
      if (!changed) return;
      undo.push(before);
      if (undo.length > 35) undo.shift();
      redo.length = 0;
      before = undefined;
      changed = false;
      if (full) draw();
      else {
        sync();
        if (config.refreshLayers) layers();
      }
    }
    const event = options || type === 'checkbox' ? 'change' : 'input';
    input.addEventListener(event, () => {
      if (!input.validity.valid) return;
      if (!changed) before = Projects.clone(project);
      changed = true;
      obj[key] = type === 'checkbox' ? input.checked : ['number','range'].includes(type) ? Number(input.value) : input.value;
      after?.();
      draw(false);
      if (event === 'change') commit(true);
      else sync();
    });
    if (event === 'input') {
      input.addEventListener('change', () => commit(type === 'color'));
      input.addEventListener('blur', () => commit(false));
    }
    return input;
  }
  const number = (parent,label,obj,key,min,max,step=1) => control(parent,label,obj,key,{type:'number',min,max,step});
  const check = (parent,label,obj,key) => control(parent,label,obj,key,{type:'checkbox'});
  const select = (parent,label,obj,key,options,after) => control(parent,label,obj,key,{options,after});
  const color = (parent,label,obj,key) => control(parent,label,obj,key,{type:'color'});
  function actions(parent, ...buttons) {
    const bar = el('div',null,{class:'actions'});
    bar.append(...buttons);
    parent.append(bar);
  }
  function choose(accept, handler) {
    const input = el('input',null,{type:'file',accept});
    input.addEventListener('change', async () => {
      try { if (input.files[0]) await handler(input.files[0]); }
      catch (error) { notice(error.message); }
    });
    input.click();
  }
  const accept = {
    image:'.png,.jpg,.jpeg,.webp',
    audio:'.mp3,.wav,.ogg',
    font:'.ttf,.otf,.woff,.woff2'
  };
  function upload(parent, label, kind, obj, key) {
    const action = button(obj[key] ? 'Replace ' + label : 'Upload ' + label, () => choose(accept[kind], async file => {
      const data = await Projects.fileData(file,kind);
      change(() => { obj[key] = data; });
      notice('Loaded '+file.name);
    }));
    actions(parent, action, ...(obj[key] ? [button('Remove', () => change(() => { obj[key] = ''; }))] : []));
  }
  const heading = (parent,name) => parent.append(el('h3',name));
  function settings() {
    const nav = $('sections');
    nav.replaceChildren(...labels.map(label => button(label, () => { section = label; settings(); nav.querySelector('[aria-current=true]')?.focus(); }, {'aria-current':String(section === label)})));
    const panel = $('settings');
    panel.replaceChildren(el('h2',section === 'Alphabet' ? 'Language & Alphabet' : section));
    panels[section](panel);
  }
  function order(items,index,offset) {
    const target = index+offset;
    if (target < 0 || target >= items.length) return;
    [items[index],items[target]] = [items[target],items[index]];
  }
  function pickLayer(kind) {
    selected = project.design.layers.find(l => l.kind === kind).id;
    draw();
  }
  const panels = {
    Message(panel) {
      control(panel,'Puzzle title',project,'title');
      control(panel,'Cipher Keyword',project.cipher,'keyword');
      control(panel,'Original Message (Plaintext)',project.cipher,'message',{type:'textarea',rows:7});
      const output = el('textarea',null,{readonly:'',id:'cipher-output',rows:4});
      const label = el('label','Encrypted Message',{class:'field'});
      label.append(output);
      panel.append(label,el('p',null,{id:'message-report',class:'help'}));
      const decoded = el('output',null,{class:'decoded-test',id:'decoded-preview',hidden:'','aria-label':'Decoded answer preview'});
      actions(panel,button('Test decryption', () => { decoded.hidden = false; }));
      panel.append(decoded);
      control(panel,'Custom instructions',project,'instructions',{type:'textarea'});
      updateOutputs();
    },
    Alphabet(panel) {
      const c = project.cipher;
      select(panel,'Language',c,'language',[...Object.keys(Cipher.alphabets),'Custom'], () => { if (c.language !== 'English') c.mode = 'extended'; });
      select(panel,'Cipher mode',c,'mode',[['original','Original · 25 letters (I/J)'],['extended','Keyword · full alphabet']], () => { if (c.mode === 'original') c.language = 'English'; });
      if (c.language === 'Custom') control(panel,'Custom alphabet in order',c,'custom',{type:'textarea'});
      check(panel,'Normalize diacritics',c,'fold');
      panel.append(el('p',null,{id:'alphabet-report',class:'help'}));
      updateOutputs();
    },
    Grid(panel) {
      const c = project.cipher;
      const grid = project.design.grid;
      if (c.mode !== 'original') {
        number(panel,'Rows (0 for automatic)',c,'rows',0,144);
        number(panel,'Columns (0 for automatic)',c,'columns',0,144);
        check(panel,'Manual grid order',c,'manual');
        if (c.manual) {
          control(panel,'Grid letters in order',c,'manualOrder',{type:'textarea'});
          panel.append(el('p','Start with the unique keyword letters and enter each remaining alphabet letter once.',{class:'help'}));
        }
      }
      number(panel,'Cell size',grid,'size',12,100);
      number(panel,'Cell spacing',grid,'spacing',0,25);
      number(panel,'Border width',grid,'borderWidth',0,10);
      number(panel,'Corner radius',grid,'radius',0,25);
      color(panel,'Cell border',grid,'border');
      color(panel,'Cell background',grid,'background');
      check(panel,'Highlight keyword cells',grid,'keyword');
      check(panel,'Show coordinates',grid,'coordinates');
      actions(panel,button('Grid typography',() => { section = 'Fonts'; role = 'grid'; settings(); }));
    },
    Design(panel) {
      const d = project.design;
      heading(panel,'Background');
      upload(panel,'background image','image',d,'background');
      color(panel,'Background color',d,'backgroundColor');
      select(panel,'Image fit',d,'fit',['cover','contain','stretch']);
      select(panel,'Image position',d,'position',['center','top','bottom','left','right','top left','top right','bottom left','bottom right']);
      number(panel,'Image opacity',d,'opacity',0,1,.05);
      color(panel,'Paper color',d,'paper');
      color(panel,'Accent color',d,'accent');
      select(panel,'Animation',d,'animation',[['none','None'],['fade','Fade in'],['letter','Letter reveal'],['paper','Paper opening'],['grid','Grid fade']]);
      heading(panel,'Artwork');
      actions(panel,button('Letter properties',() => pickLayer('letter')),button('Decoder properties',() => pickLayer('decoder')));
      upload(panel,'letter artwork','image',d.layers.find(l => l.kind === 'letter'),'src');
      upload(panel,'decoder artwork','image',d.layers.find(l => l.kind === 'decoder'),'src');
      actions(panel,button('Add decoration', addDecoration),button('Reset layout', () => change(() => {
        const old = d.layers;
        d.layers = Projects.layout().map(layer => ({...layer,src:old.find(item => item.kind === layer.kind)?.src || ''}));
        d.layers.push(...old.filter(layer => layer.kind === 'decoration'));
        d.text = Projects.fresh().design.text;
        selected = d.layers.find(l => l.kind === 'letter').id;
      })));
    },
    Fonts(panel) {
      const d = project.design;
      actions(panel,button('Upload font', () => choose(accept.font, async file => {
        const src = await Projects.fileData(file,'font');
        change(() => {
          const font = {id:Projects.id(),name:file.name.replace(/\.[^.]+$/,''),src};
          d.fonts.push(font);
          d.type[role].family = Projects.fontFamily(font);
        });
      })),button('Save collection',() => download('inky-fonts.json',JSON.stringify({version:1,kind:'keyword-cipher-fonts',fonts:d.fonts}))),button('Import collection',() => choose('.json',async file => {
        const incoming = JSON.parse(await file.text());
        if (incoming?.version !== 1 || incoming.kind !== 'keyword-cipher-fonts') throw new Error('Unsupported font collection.');
        change(() => { d.fonts = Projects.fontsFrom([...d.fonts,...Projects.fontsFrom(incoming.fonts)]); });
      })));
      const selector = el('select',null,{'aria-label':'Text element'});
      Object.entries(Projects.roles).forEach(([key,label]) => selector.append(el('option',label,{value:key})));
      selector.value = role;
      selector.addEventListener('change',() => { role = selector.value; settings(); });
      const label = el('label','Text element',{class:'field'});
      label.append(selector);
      panel.append(label);
      const style = d.type[role];
      select(panel,'Font family',style,'family',[...Projects.families,...d.fonts.map(f => [Projects.fontFamily(f),f.name])]);
      number(panel,'Font size',style,'size',8,120);
      number(panel,'Font weight',style,'weight',100,900,100);
      color(panel,'Text color',style,'color');
      number(panel,'Line height',style,'leading',.7,3,.05);
      number(panel,'Letter spacing',style,'tracking',-3,20,.1);
      select(panel,'Alignment',style,'align',['left','center','right','justify']);
      for (const font of d.fonts) {
        const box = el('div',null,{class:'card'});
        control(box,'Font name',font,'name');
        const sample = el('p',Cipher.build(project.cipher).alphabet.join(' '),{class:'font-sample'});
        sample.style.fontFamily = Projects.fontFamily(font);
        box.append(sample);
        const report = el('p',null,{class:'help',role:'status'});
        box.append(report);
        coverage(font, report);
        actions(box,button('Apply to '+Projects.roles[role].toLowerCase(),() => change(() => { style.family = Projects.fontFamily(font); })),button('Remove font',() => change(() => {
          d.fonts = d.fonts.filter(item => item.id !== font.id);
          for (const style of Object.values(d.type)) if (style.family === Projects.fontFamily(font)) style.family = 'Georgia';
        })));
        panel.append(box);
      }
    },
    Gameplay(panel) {
      const p = project.play;
      select(panel,'Difficulty',p,'mode',[['junior','Junior Detective'],['detective','Detective'],['master','Master Detective']],() => Object.assign(p,Projects.modes[p.mode]));
      select(panel,'Alphabet Grid Completion',p,'gridCompletion',[
        ['manual','Manual'],['top','Complete top letters automatically'],['full','Complete entire grid automatically']
      ]);
      check(panel,'Highlight reverse pairs',p,'pairs');
      check(panel,'Fill repeated letters automatically',p,'replace');
      check(panel,'Show grid progress',p,'progress');
      check(panel,'Enable hints',p,'hints');
      check(panel,'Allow students to reveal the complete grid as a hint',p,'revealGridHint');
      check(panel,'Reveal first hint automatically',p,'autoHint');
    },
    Hints(panel) {
      check(panel,'Enable hints',project.play,'hints');
      project.hints.forEach((hint,index) => {
        const box = el('div',null,{class:'card'});
        heading(box,'Hint '+(index+1));
        check(box,'Include in game',hint,'enabled');
        select(box,'Hint type',hint,'kind',[['text','Text or image'],['keyword','Keyword clue'],['keyword-answer','Reveal the current keyword'],['plaintext-letter','Reveal a message letter'],['grid','Fill one grid cell']], () => { hint.value = ''; });
        control(box,'Hint text',hint,'text',{type:'textarea'});
        if (hint.kind === 'plaintext-letter') control(box,'Plaintext letter to reveal',hint,'value');
        if (hint.kind === 'keyword') control(box,'Only show for keyword (optional)',hint,'value');
        upload(box,'hint image','image',hint,'image');
        actions(box,button('Move up',() => change(() => order(project.hints,index,-1)),index ? {} : {disabled:''}),button('Move down',() => change(() => order(project.hints,index,1)),index === project.hints.length-1 ? {disabled:''} : {}),button('Delete',() => change(() => project.hints.splice(index,1))));
        panel.append(box);
      });
      actions(panel,button('Add hint',() => change(() => project.hints.push({id:Projects.id(),enabled:true,kind:'text',text:'',value:'',image:''}))));
    },
    Audio(panel) {
      number(panel,'Default volume',project.audio,'volume',0,1,.05);
      for (const [key,label] of Object.entries({ambience:'Background ambience',click:'Button clicks',paper:'Paper sound',success:'Success sound',failure:'Failure sound'})) {
        heading(panel,label);
        upload(panel,'audio','audio',project.audio,key);
        if (project.audio[key]) {
          const preview = el('audio',null,{controls:'',preload:'none'});
          preview.src = project.audio[key];
          panel.append(preview);
        }
      }
    },
    Completion(panel) {
      const c = project.completion;
      control(panel,'Success title',c,'title');
      control(panel,'Success message',c,'message',{type:'textarea'});
      upload(panel,'success image','image',c,'image');
      upload(panel,'success sound','audio',project.audio,'success');
      check(panel,'Animate completion',c,'animation');
      check(panel,'Reveal decoded message',c,'reveal');
      check(panel,'Show Continue button',c,'continue');
      if (c.continue) {
        control(panel,'Continue label',c,'continueLabel');
        control(panel,'Continue URL (https://…) ',c,'url');
      }
      check(panel,'Show Restart button',c,'restart');
      actions(panel,button('Preview success screen',() => { mode = 'success'; draw(false); }));
    },
    Templates(panel) {
      const available = [...Object.keys(Projects.themes).map(name => [name,name]),...project.templates.map(item => [item.id,item.name])];
      if (!available.some(([id]) => id === template)) template = available[0][0];
      const picker = el('select',null,{'aria-label':'Template'});
      for (const [id,name] of available) picker.append(el('option',name,{value:id}));
      picker.value = template;
      panel.append(picker);
      picker.addEventListener('change',() => { template = picker.value; settings(); });
      const stored = project.templates.find(item => item.id === template);
      const fromDesign = (name,design) => Projects.templateFrom({version:1,kind:'keyword-cipher-template',name,design});
      const source = () => {
        if (stored) return stored;
        const design = Projects.fresh().design;
        Projects.theme(design,template);
        return fromDesign(template,design);
      };
      actions(panel,button('Apply template',() => change(() => {
        project.design = Projects.clone(source().design);
        selected = project.design.layers.find(l => l.kind === 'letter').id;
      })),button('Duplicate template',() => change(() => {
        const copy = fromDesign(source().name+' copy',source().design);
        project.templates.push(copy);
        template = copy.id;
      })),button('Export template',() => download(slug(source().name)+'.template.json',JSON.stringify(source()))),button('Import template',() => choose('.json',async file => {
        const item = Projects.templateFrom(JSON.parse(await file.text()));
        change(() => { project.templates.push(item); template = item.id; });
      })));
      const draft = el('input',null,{value:'My template'});
      const label = el('label','New template name',{class:'field'});
      label.append(draft);
      panel.append(label);
      actions(panel,button('Save current design as template',() => change(() => {
        const item = fromDesign(draft.value.trim() || 'My template',project.design);
        project.templates.push(item);
        template = item.id;
      })));
      if (stored) actions(panel,button('Delete template',() => change(() => { project.templates = project.templates.filter(t => t !== stored); })));
    },
    Project(panel) {
      control(panel,'Project name',project,'name');
      actions(panel,button('New project',() => replaceProject(Projects.fresh())),button('Open demo',() => replaceProject(Projects.fresh(true))),button('Duplicate project',() => replaceProject({...Projects.clone(project),id:Projects.id(),name:project.name+' copy'})));
      actions(panel,button('Save project',saveProject),button('Load saved project',() => {
        try {
          const saved = localStorage.getItem(savedKey);
          if (!saved) throw new Error('There is no saved project in this browser.');
          replaceProject(Projects.read(JSON.parse(saved)));
          notice('Saved project loaded.');
        } catch (error) { notice(error.message); }
      }));
      actions(panel,button('Export project JSON',() => download(slug(project.name)+'.json',JSON.stringify(project,null,2))),button('Import project JSON',() => choose('.json',async file => {
        replaceProject(Projects.read(JSON.parse(await file.text())));
        notice('Project imported.');
      })),button('Reset project',() => replaceProject(Projects.fresh())));
    }
  };
  async function coverage(font, out) {
    try {
      const family = Projects.fontFamily(font);
      await document.fonts.load('24px "'+family+'"');
      const context = document.createElement('canvas').getContext('2d');
      const measure = (s,fallback) => {
        context.font = '35px '+fallback;
        const base = context.measureText(s).width;
        context.font = '35px "'+family+'",'+fallback;
        return context.measureText(s).width === base;
      };
      const missing = Cipher.build(project.cipher).alphabet.filter(s => measure(s,'monospace') && measure(s,'serif'));
      out.textContent = missing.length ? 'Possible missing glyphs: '+missing.join(' ') : '';
    } catch { out.textContent = 'Font could not be loaded.'; }
  }
  function addDecoration() {
    choose(accept.image,async file => {
      const src = await Projects.fileData(file,'image');
      change(() => {
        const layer = Projects.layer('decoration',file.name.replace(/\.[^.]+$/,''),70,63,18,24);
        layer.src = src;
        project.design.layers.push(layer);
        selected = layer.id;
      });
    });
  }
  function layers() {
    const panel = $('layers');
    panel.replaceChildren(el('h2','Layers'));
    const list = el('div',null,{class:'layer-list'});
    const items = project.design.layers;
    for (const layer of [...items].reverse()) {
      const row = el('div',null,{class:'layer-row'});
      row.append(button(layer.name,() => { selected = layer.id; draw(); },{'aria-pressed':String(selected === layer.id),class:'layer-name'}),
        button(layer.visible ? 'Hide' : 'Show',() => change(() => { layer.visible = !layer.visible; }),{'aria-label':(layer.visible ? 'Hide ' : 'Show ')+layer.name}),
        button(layer.locked ? 'Unlock' : 'Lock',() => change(() => { layer.locked = !layer.locked; }),{'aria-label':(layer.locked ? 'Unlock ' : 'Lock ')+layer.name}));
      list.append(row);
    }
    panel.append(list,button('Add decoration',addDecoration));
    const prop = $('properties');
    prop.replaceChildren(el('h2','Properties'));
    const layer = items.find(item => item.id === selected);
    if (!layer) return;
    control(prop,'Layer name',layer,'name',{refreshLayers:true});
    const index = items.indexOf(layer);
    const properties = el('fieldset',null,{class:'layer-properties'});
    properties.disabled = layer.locked;
    actions(properties,button('Bring forward',() => change(() => order(items,index,1)),index === items.length-1 ? {disabled:''} : {}),button('Send backward',() => change(() => order(items,index,-1)),index ? {} : {disabled:''}));
    if (layer.kind === 'decoration') actions(properties,button('Duplicate',() => change(() => {
      const copy = {...layer,id:Projects.id(),name:layer.name+' copy',x:layer.x+3,y:layer.y+3};
      items.splice(index+1,0,copy);
      selected = copy.id;
    })),button('Delete',() => change(() => {
      items.splice(index,1);
      selected = items.at(-1)?.id;
    })));
    const dimensions = el('div',null,{class:'dimension-grid'});
    for (const [label,key,min,max] of [['X %','x',-100,100],['Y %','y',-100,100],['Width %','w',2,150],['Height %','h',2,150],['Rotation °','rotation',-360,360],['Opacity','opacity',0,1]]) number(dimensions,label,layer,key,min,max,key === 'opacity' ? .05 : .1);
    properties.append(dimensions);
    if (['letter','decoder','decoration'].includes(layer.kind)) upload(properties,'layer image','image',layer,'src');
    if (layer.kind === 'letter') {
      heading(properties,'Text over artwork');
      const text = el('div',null,{class:'dimension-grid'});
      for (const [label,key,min,max] of [['X %','x',-100,100],['Y %','y',-100,100],['Width %','w',2,150],['Height %','h',2,150],['Rotation °','rotation',-360,360]]) number(text,label,project.design.text,key,min,max,.1);
      properties.append(text);
    }
    prop.append(properties);
  }
  function pointer(event, layer, box, stage) {
    if (event.button !== 0) return;
    const wasSelected = selected;
    selected = layer.id;
    stage.querySelector('.ip-selected')?.classList.remove('ip-selected');
    box.classList.add('ip-selected');
    layers();
    if (layer.locked) { draw(false); return; }
    event.preventDefault();
    const start = {x:event.clientX,y:event.clientY};
    const bounds = stage.getBoundingClientRect();
    const resize = event.target.classList.contains('ip-resize');
    const before = {...layer};
    let moved = false;
    box.setPointerCapture(event.pointerId);
    const move = e => {
      const dx = (e.clientX - start.x) / bounds.width * 100;
      const dy = (e.clientY - start.y) / bounds.height * 100;
      if (!moved && Math.hypot(e.clientX-start.x,e.clientY-start.y) < 3) return;
      if (!moved) remember();
      moved = true;
      const round = n => Math.round(n*10)/10;
      if (resize) {
        const theta = before.rotation*Math.PI/180;
        const x = (e.clientX-start.x)*Math.cos(theta)+(e.clientY-start.y)*Math.sin(theta);
        const y = -(e.clientX-start.x)*Math.sin(theta)+(e.clientY-start.y)*Math.cos(theta);
        layer.w = round(Math.max(2,Math.min(150,before.w+x/bounds.width*100)));
        layer.h = round(Math.max(2,Math.min(150,before.h+y/bounds.height*100)));
        box.style.width = layer.w+'%';
        box.style.height = layer.h+'%';
      } else {
        layer.x = round(Math.min(100,Math.max(-100,before.x+dx)));
        layer.y = round(Math.min(100,Math.max(-100,before.y+dy)));
        box.style.left = layer.x+'%';
        box.style.top = layer.y+'%';
      }
    };
    const finish = () => {
      box.removeEventListener('pointermove',move);
      box.removeEventListener('pointerup',finish);
      box.removeEventListener('pointercancel',finish);
      if (moved || wasSelected !== selected) draw();
    };
    box.addEventListener('pointermove',move);
    box.addEventListener('pointerup',finish);
    box.addEventListener('pointercancel',finish);
  }
  function replaceProject(next) {
    change(() => {
      project = next;
      selected = project.design.layers.find(l => l.kind === 'letter').id;
      mode = 'edit';
    });
  }
  function history(from,to) {
    if (!from.length) return;
    to.push(Projects.clone(project));
    project = from.pop();
    if (!project.design.layers.some(l => l.id === selected)) selected = project.design.layers.find(l => l.kind === 'letter').id;
    draw();
  }
  function saveProject() {
    try {
      localStorage.setItem(savedKey,JSON.stringify(project));
      notice('Project saved in this browser.');
    } catch { notice('Browser storage is unavailable or full. Export project JSON to keep your work.'); }
  }
  const slug = value => value.normalize('NFKD').replace(/[^a-zA-Z0-9]+/g,'-').replace(/^-|-$/g,'').toLowerCase() || 'keyword-cipher';
  function download(name, content, type = 'application/json') {
    const href = URL.createObjectURL(new Blob([content],{type}));
    const link = el('a',null,{href,download:name});
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(href), 30000);
  }
  $('save').onclick = saveProject;
  $('undo').onclick = () => history(undo,redo);
  $('redo').onclick = () => history(redo,undo);
  $('edit').onclick = () => { mode = 'edit'; draw(false); };
  $('play').onclick = () => {
    const errors = ready();
    if (errors.length) { notice(errors.join(' ')); return; }
    mode = 'play';
    draw(false);
  };
  $('viewport').onchange = () => { $('viewport-frame').dataset.viewport = $('viewport').value; };
  PuzzleExport.connect($('export-game'), () => {
    const errors = ready();
    if (errors.length) throw new Error(errors.join(' '));
    return cipherExport(project, slug(project.title));
  });
  draw();
  if (!previousError) notice(welcome);
})();
