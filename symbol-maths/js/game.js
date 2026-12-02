'use strict';

// Self-contained so the editor and standalone export use the same player.
function mountSymbolGame(host, project, answer, options = {}) {
  const document = host.ownerDocument;
  const gameCSS = `
    :host{display:block;font:16px system-ui;color:var(--ink)}
    *{box-sizing:border-box}
    .game{isolation:isolate;position:relative;container-type:inline-size;min-width:0;background:var(--back);color:var(--ink);aspect-ratio:16/9;border-radius:12px;overflow:hidden}
    .layer{position:absolute;padding:.45em;overflow:auto;overflow-wrap:anywhere;background-size:100% 100%;background-repeat:no-repeat;scrollbar-width:thin}
    .background,.board,.decoration,.frame{pointer-events:none}
    .board{background-color:var(--paper);border-radius:12px;box-shadow:0 8px 24px #0004}
    .frame{position:absolute;inset:0;background-size:100% 100%;z-index:100}
    .title h1,.completion h1{font:inherit;margin:0}
    .title h1{font-family:Georgia,serif}
    .equation{display:flex;align-items:center;flex-wrap:wrap;gap:.28em;min-height:1.8em;background-color:#fff8;background-size:100% 100%;border-radius:8px;padding:.25em .45em}
    .equations-grid{display:grid;gap:.24em;grid-template-columns:repeat(var(--columns),minmax(0,1fr))}
    .equation.highlight{outline:2px solid var(--accent)}
    .picture{display:inline-grid;place-items:center;vertical-align:middle;min-width:1em;min-height:1em}
    .picture img{width:1.25em;height:1.25em;object-fit:contain}
    .game button,.game select,.game input{font:inherit;color:inherit;border:1px solid #586764;border-radius:6px;padding:.25em .45em;background:#fff;max-width:100%;min-width:0}
    .game button{cursor:pointer;background-size:100% 100%}
    .game .action{background-color:var(--accent);color:white;border-color:transparent}
    .game button:focus-visible,.game input:focus-visible,.game select:focus-visible,.game a:focus-visible{outline:2px solid #1572ac;outline-offset:2px}
    .game button:disabled{opacity:.6;cursor:default}
    .game [role=status]{margin:.3em 0}
    .value-row,.answer-row{display:flex;align-items:center;flex-wrap:wrap;gap:.28em;margin:.2em 0}
    .value-row input,.value-row select{width:4.8em}
    .game form{margin:0}
    .hint-image,.completion img{display:block;object-fit:contain;max-width:100%;max-height:150px;margin:.3em auto}
    .completion{position:absolute;z-index:110;inset:0;display:grid;place-content:center;justify-items:center;gap:.35em;padding:1em;text-align:center;overflow:auto;background:var(--paper) center/cover}
    .completion p{margin:0}.completion a{color:inherit}.completion output{font-weight:bold}
    .edit .layer{pointer-events:auto;cursor:grab;touch-action:none}
    .edit .layer>*{pointer-events:none}
    .edit .layer.selected{outline:2px dashed #267eb0;outline-offset:-2px}
    .handle{position:sticky;left:100%;bottom:0;width:14px;height:14px;background:#267eb0;border:1px solid white;margin-left:auto;cursor:nwse-resize;pointer-events:auto!important}
    .code-reveal{animation:code-reveal .55s ease-out}
    .lock-open{animation:lock-open .6s ease-out}
    .celebrate{animation:celebrate .8s ease-out}
    @keyframes code-reveal{from{opacity:0;letter-spacing:.4em}to{opacity:1}}
    @keyframes lock-open{35%{transform:rotate(-12deg)}70%{transform:rotate(8deg)}}
    @keyframes celebrate{from{opacity:0;scale:.4}65%{scale:1.18}}
    .pulse{animation:pulse .35s ease-out}
    @keyframes pulse{50%{transform:scale(1.035);filter:brightness(1.16)}}
    @media(prefers-reduced-motion:reduce){.pulse,.code-reveal,.lock-open,.celebrate{animation:none}}
    .responsive{min-height:350px;aspect-ratio:auto;display:flex;flex-direction:column}
    .responsive .layer:not(.background,.board,.decoration){position:relative;inset:auto!important;width:auto!important;height:auto!important;transform:none!important;margin:.15em .75em;overflow:visible;order:var(--flow-order)}
    .responsive .background,.responsive .board,.responsive .decoration{inset:auto}
    .responsive .equations-grid{grid-template-columns:1fr}
    .responsive .completion{position:relative;min-height:350px}
    .exported{overflow:visible}
    .exported .layer,.exported .frame,.exported .equation,.exported button{background-size:contain;background-position:center;background-repeat:no-repeat}
    .exported .completion{place-content:safe center;background-size:contain;background-repeat:no-repeat;overflow-wrap:anywhere}
    .exported.responsive .background,.exported.responsive .board{inset:0}
    .exported.responsive .layer:not(.background,.board,.decoration){z-index:1}
    .exported.responsive .completion{background-position:center}
    .game:has(.completion)>.layer,.game:has(.completion)>.frame{display:none}
  `;
  const roleKeys = ['Title','Instructions','Equations','Numbers','Buttons','Hints','Final challenge','Success message'];
  const colors = project.design.colors;
  const shadow = host.shadowRoot || host.attachShadow({mode:'open'});
  const create = (tag, attrs = {}, ...children) => {
    const node = document.createElement(tag);
    for (const [key,value] of Object.entries(attrs)) {
      if (key === 'action') node.onclick = value;
      else if (value !== null) node.setAttribute(key,value);
    }
    node.append(...children.filter(child => child != null));
    return node;
  };
  const style = create('style');
  style.textContent = gameCSS;
  const fontPrefix = 'SymbolGame'+Math.random().toString(36).slice(2);
  const faces = project.design.fonts.flatMap((font,i) => {
    try {
      const face = new FontFace(fontPrefix+i,`url("${font.data}")`,{weight:'100 900',display:'swap'});
      document.fonts.add(face);
      face.load().catch(() => {});
      return [face];
    } catch { return []; }
  });
  const game = create('section',{class:options.edit?'game edit':'game','aria-label':'Symbol Maths game'});
  for (const [key,value] of Object.entries({back:colors.background,paper:colors.paper,ink:colors.ink,accent:colors.accent})) game.style.setProperty('--'+key,value);
  shadow.replaceChildren(style,game);
  game.classList.toggle('exported', Boolean(options.exported));
  const compact = document.defaultView.matchMedia('(max-height:539px)');
  function fit() {
    game.classList.toggle('responsive', !options.edit && (options.device === 'mobile' ||
      host.clientWidth < (options.exported ? 960 : 700) || (options.embedded && compact.matches)));
  }
  const observer = new ResizeObserver(fit);
  observer.observe(host);
  if (options.embedded) compact.addEventListener('change', fit);
  fit();
  const symbols = new Map(project.symbols.map(s => [s.id,s]));
  const guesses = new Map();
  const checked = new Map();
  const sequence = [];
  const audio = {};
  let audioEnabled = false;
  let hints = 0, attempts = 0, success = false, active = '', finalInput = '', feedback = '';
  const visibleHints = project.hints.slice(0,Math.max(0,project.play.hintLimit));
  const paint = (node, url) => { if (url) node.style.backgroundImage = `url("${url}")`; };
  const animate = (node, key) => { if (project.animations[key]) node.classList.add('pulse'); };
  function textStyle(node, role) {
    const data = project.design.text[roleKeys[role]];
    const index = project.design.fonts.findIndex(f => f.id === data.font);
    if (index >= 0) node.style.fontFamily = fontPrefix+index+', sans-serif';
    const size = Math.max(8,Math.min(100,data.size));
    node.style.fontSize = options.edit ? `clamp(7px,${size / 9.6}cqw,${size}px)` : `clamp(16px,${size / 9.6}cqw,${Math.max(16,size)}px)`;
    node.style.color = data.color;
    node.style.lineHeight = data.line;
    node.style.letterSpacing = data.spacing+'px';
    node.style.textAlign = data.align;
    node.style.fontWeight = data.weight;
  }
  function sound(key) {
    if (!audioEnabled || !project.audio[key]) return;
    const player = audio[key] ||= new Audio(project.audio[key]);
    if (key === 'ambience') player.loop = true;
    else player.currentTime = 0;
    player.play().catch(() => {});
  }
  const button = (label, action, primary = false, name = '') => {
    const node = create('button', {type:'button',class:primary?'action':'','aria-label':name||null,action:() => { sound('button'); action(); }},label);
    textStyle(node,4);
    paint(node,project.design.art.buttons);
    return node;
  };
  function picture(id) {
    const s = symbols.get(id);
    if (!s) return create('span',{},'?');
    return create('span',{class:'picture',title:s.name},s.image ? create('img',{src:s.image,alt:s.name}) : create('span',{role:'img','aria-label':s.name},s.emoji));
  }
  const isKnown = id => symbols.has(id) && !symbols.get(id).hidden;
  const valueOf = id => isKnown(id) ? String(symbols.get(id).value) : guesses.get(id) || '';
  const checkable = id => !isKnown(id) && project.play.check;
  const codeLabel = {phone:'Telephone number',lock:'Combination',number:'Secret number',password:'Password',sequence:'Symbol sequence'}[project.final.type];
  function revealHint() {
    if (attempts < project.play.hintAfter || hints >= visibleHints.length) return;
    hints++;
    feedback = '';
    render();
    shadow.getElementById('hint-text')?.focus();
  }
  function checkValue(id) {
    const s = symbols.get(id);
    const guess = valueOf(id).trim();
    const correct = /^[-+]?\d+$/.test(guess) && Number(guess) === Number(s.value);
    if (!correct) attempts++;
    checked.set(id,correct);
    feedback = correct ? s.name+' is correct.' : 'Try another value for '+s.name+'.';
    sound(correct?'correct':'incorrect');
    render();
    shadow.getElementById('player-status')?.focus();
  }
  function valueEditor(s) {
    const label = s.name+' value';
    const field = project.play.choices
      ? create('select',{'aria-label':label},create('option',{value:''},'Choose'),
        ...choiceValues(s).map(value => create('option',{value},String(value))))
      : create('input',{'aria-label':label,inputmode:Number(project.domain.min)<0?'text':'numeric',autocomplete:'off'});
    field.dataset.valueKey = s.id;
    field.value = valueOf(s.id);
    field.oninput = () => {
      guesses.set(s.id,field.value);
      checked.delete(s.id);
      for (const other of shadow.querySelectorAll('[data-value-key]')) {
        if (other !== field && other.dataset.valueKey === s.id) other.value = field.value;
      }
      for (const marker of shadow.querySelectorAll('[data-check-key]')) {
        if (marker.dataset.checkKey === s.id) marker.remove();
      }
      updateProgress();
      updateEquationValues();
    };
    const row = create('div',{class:'value-row'},picture(s.id),s.name,isKnown(s.id) ? create('strong',{},valueOf(s.id)) : field);
    if (!isKnown(s.id)) {
      textStyle(field,3);
      if (checkable(s.id)) row.append(button('Check',() => checkValue(s.id),false,'Check '+s.name));
      if (checked.has(s.id)) row.append(create('span',{'data-check-key':s.id,'aria-label':checked.get(s.id)?'Correct':'Try again'},checked.get(s.id)?'✓':'✕'));
      if (active === s.id) animate(row,'symbol');
    }
    return row;
  }
  function choiceValues(s) {
    const min = +project.domain.min, max = +project.domain.max;
    const value = +s.value;
    if (!Number.isSafeInteger(min) || !Number.isSafeInteger(max) || min > max) return [];
    const start = Math.max(min,Math.min(max-5,value-2));
    return Array.from({length:Math.max(0,Math.min(6,max-start+1))},(_,i) => start+i);
  }
  function updateProgress() {
    for (const node of shadow.querySelectorAll('[data-progress]')) node.textContent = `${project.symbols.filter(s => valueOf(s.id).trim()).length} of ${symbols.size} values entered`;
  }
  function updateEquationValues() {
    for (const node of shadow.querySelectorAll('[data-guess]')) node.textContent = valueOf(node.dataset.guess).trim() || '?';
  }
  function reset() {
    guesses.clear(); checked.clear(); sequence.length = 0;
    hints = attempts = 0; success = false; active = finalInput = feedback = '';
    render();
  }
  function submit(event) {
    event.preventDefault();
    const correct = Array.isArray(answer)
      ? sequence.length === answer.length && answer.every((id,i) => sequence[i] === id)
      : answer !== null && finalInput.trim() === answer;
    if (correct && project.play.required && hints < visibleHints.length) {
      feedback = 'Read all available clues before submitting.';
    } else if (correct) {
      success = true;
      sound('correct');
      sound('success');
    } else {
      attempts++;
      feedback = 'That answer did not unlock the challenge. Try again.';
      sound('incorrect');
    }
    render();
    shadow.getElementById(success?'completion-title':'player-status')?.focus();
  }
  function equationPanel() {
    const grid = create('div',{class:'equations-grid'});
    grid.style.setProperty('--columns',Math.max(1,Math.min(3,project.display.columns)));
    project.equations.forEach((eq,i) => {
      if (!eq.visible) return;
      const row = create('div',{class:'equation','aria-label':'Equation '+(i+1)});
      if (visibleHints.slice(0,hints).some(hint => hint.equation === eq.id)) row.classList.add('highlight');
      if (eq.tokens.some(t => t?.id === active)) animate(row,'equation');
      paint(row,project.design.art.cards);
      if (project.display.numbers) row.append(create('small',{},(i+1)+'.'));
      eq.tokens.forEach(token => {
        if (token?.id) {
          if (project.play.input === 'direct' && !isKnown(token.id) && symbols.has(token.id)) {
            const item = button(picture(token.id),() => {
              active = token.id;
              render();
              const field = shadow.querySelector('.values input,.values select');
              field?.focus();
              field?.scrollIntoView?.({block:'nearest'});
            },false,'Enter '+symbols.get(token.id).name+' value from equation '+(i+1));
            item.append(' ',create('span',{'data-guess':token.id},'?'));
            row.append(item);
          } else {
            row.append(picture(token.id));
            if (isKnown(token.id)) row.append(create('small',{},valueOf(token.id)));
          }
        } else row.append(create('span',{},String(token)));
      });
      const result = create('span',{},'= '+eq.result);
      textStyle(result,3);
      row.append(result);
      grid.append(row);
    });
    return grid;
  }
  function challengePanel() {
    const form = create('form');
    form.onsubmit = submit;
    form.append(create('strong',{},project.final.prompt || codeLabel));
    const row = create('div',{class:'answer-row'});
    if (project.final.type === 'sequence') {
      row.append(create('div',{'aria-label':'Your sequence'},...sequence.map(picture)));
      for (const s of project.symbols) row.append(button(picture(s.id),() => {
        const length = Array.isArray(answer) ? answer.length : 0;
        if (sequence.length < length) sequence.push(s.id);
        render();
      },false,'Add '+s.name+' to sequence'));
      row.append(button('Undo',() => { sequence.pop(); render(); }));
    } else {
      if (project.final.source === 'symbols') form.append(create('div',{'aria-label':'Code order'},...project.final.order.map(picture)));
      const input = create('input',{'aria-label':codeLabel,inputmode:['lock','phone'].includes(project.final.type)?'numeric':'text',autocomplete:'off'});
      input.placeholder = codeLabel;
      input.value = finalInput;
      input.dataset.finalInput = '';
      input.oninput = () => {
        finalInput = input.value;
        for (const other of shadow.querySelectorAll('[data-final-input]')) {
          if (other !== input) other.value = finalInput;
        }
      };
      textStyle(input,3);
      row.append(input);
    }
    const confirm = button('Submit answer',() => {},true);
    confirm.type = 'submit';
    row.append(confirm);
    form.append(row,create('div',{id:'player-status',role:'status',tabindex:'-1'},feedback));
    return form;
  }
  function helpPanel() {
    const section = create('div');
    if (project.play.progress) section.append(create('div',{'data-progress':''}));
    if (project.play.scoring) section.append(create('div',{},'Score: '+Math.max(0,100-hints*project.play.hintCost)));
    if (visibleHints.length) {
      const next = button(project.play.required?'Read next clue':'Get a hint',revealHint);
      next.disabled = hints >= visibleHints.length || attempts < project.play.hintAfter;
      section.append(next);
      if (attempts < project.play.hintAfter) section.append(create('small',{},' Available after '+project.play.hintAfter+' incorrect attempts.'));
      if (hints) {
        const list = create('ol',{id:'hint-text',tabindex:'-1'});
        for (const hint of visibleHints.slice(0,hints)) {
          const s = symbols.get(hint.symbol);
          list.append(create('li',{},hint.text ? create('span',{},hint.text) : null,hint.explanation ? create('p',{},hint.explanation) : null,
            hint.image ? create('img',{src:hint.image,class:'hint-image',alt:'Hint illustration'}) : null,
            s && project.play.hintReveals ? create('div',{},picture(s.id),' = '+s.value) : null));
        }
        section.append(list);
      }
    }
    section.append(button('Restart',reset));
    if (Object.values(project.audio).some(Boolean)) section.append(button(audioEnabled?'Mute audio':'Enable audio',() => {
      audioEnabled = !audioEnabled;
      if (audioEnabled) sound('ambience'); else Object.values(audio).forEach(player => player.pause());
      render();
    }));
    return section;
  }
  function completionPanel() {
    const data = project.completion;
    const section = create('section',{class:'completion'});
    textStyle(section,7);
    paint(section,project.design.art.completionBackground);
    section.append(create('h1',{id:'completion-title',tabindex:'-1'},data.title),create('p',{},data.message));
    if (project.design.art.completion) section.append(create('img',{src:project.design.art.completion,alt:'Completion illustration'}));
    if (data.reveal && answer !== null) {
      const output = create('output',{},...(Array.isArray(answer)?answer.map(picture):[answer]));
      if (project.animations[project.final.type === 'phone'?'phone':'number']) output.classList.add('code-reveal');
      section.append(output);
    }
    if (project.final.type === 'lock' && project.animations.lock) section.prepend(create('span',{class:'lock-open','aria-hidden':'true'},'🔓'));
    if (project.animations.celebration) section.classList.add('celebrate');
    try {
      const url = new URL(data.continueUrl);
      if (['http:','https:'].includes(url.protocol) && !url.username && !url.password)
        section.append(create('a',{href:url.href,target:'_blank',rel:'noopener noreferrer'},data.continueLabel));
    } catch {}
    if (data.restart) section.append(button(data.restartLabel,reset,true));
    return section;
  }
  function place(node, layer) {
    Object.assign(node.style,{left:layer.x+'%',top:layer.y+'%',width:layer.w+'%',height:layer.h+'%',
      opacity:layer.opacity/100,transform:`rotate(${layer.rotation}deg)`});
  }
  function render() {
    const items = [];
    const content = {
      title:() => create('h1',{},project.title),
      instructions:() => create('div',{},project.instructions),
      equations:equationPanel,
      values:() => create('div',{},
        ...(project.play.input === 'panel' ? project.symbols.map(valueEditor) :
          active && symbols.has(active) ? [valueEditor(symbols.get(active))] : ['Select a picture in an equation to enter its value.'])),
      challenge:challengePanel,
      assistance:helpPanel
    };
    const role = {title:0,instructions:1,equations:2,values:3,challenge:6,assistance:5};
    for (const layer of project.design.layers) {
      if (!layer.visible) continue;
      const node = create('div',{class:'layer '+layer.kind+(options.selected === layer.id?' selected':''),'data-layer':layer.id});
      place(node,layer);
      paint(node,layer.image);
      if (content[layer.kind]) {
        textStyle(node,role[layer.kind]);
        node.append(content[layer.kind]());
      }
      if (options.edit) {
        const handle = !layer.locked && options.selected === layer.id ? create('div',{class:'handle','aria-hidden':'true'}) : null;
        if (handle) node.append(handle);
        node.onpointerdown = event => options.drag(event,layer,node,game,handle===event.target,place);
      }
      items.push(node);
    }
    if (project.design.art.frame) {
      const frame = create('div',{class:'frame'});
      paint(frame,project.design.art.frame);
      items.push(frame);
    }
    if (success || options.completion) items.push(completionPanel());
    // Narrow screens read the authored positions in top-to-bottom, left-to-right order.
    const flowOrder = project.design.layers.filter(layer => content[layer.kind]).slice()
      .sort((a,b) => a.y-b.y || a.x-b.x).map(layer => layer.id);
    items.forEach(node => {
      const order = flowOrder.indexOf(node.dataset.layer);
      if (order >= 0) node.style.setProperty('--flow-order',order);
    });
    game.replaceChildren(...items);
    updateProgress();
    updateEquationValues();
  }
  render();
  return () => { observer.disconnect(); if (options.embedded) compact.removeEventListener('change', fit); faces.forEach(face => document.fonts.delete(face)); Object.values(audio).forEach(player => player.pause()); };
}
