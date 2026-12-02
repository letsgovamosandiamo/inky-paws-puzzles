'use strict';
const $ = id => document.getElementById(id);
const tabs = ['Project','Symbols','Equations','Final Challenge','Design','Hints','Gameplay','Export'];
let project = starter(), tab = 'Project', playing = false, completion = false, selected = 'title';
let cleanPreview = () => {};
let collection = 'Christmas', symbolSize = 36, fontRole = roles[0], themeName = 'builtin:'+Object.keys(themes)[0];
let generator = {count:4,rows:5,min:0,max:12,difficulty:'detective',operators:['+','−','×']};
const embed = {url:'',width:960,height:540,responsive:true};
const operators = ['+','−','×','÷','(',')'];
const imageAccept = '.png,.jpg,.jpeg,.webp';
const labels = {background:'Game background',board:'Puzzle board',title:'Title',instructions:'Instructions',
  equations:'Equation cards',values:'Symbol values',challenge:'Final challenge panel',assistance:'Hints and controls',decoration:'Decoration'};
const status = message => { $('status').textContent = message; };
const button = (label, action, extra = {}) => el('button',{type:'button',onClick:action,...extra},label);
function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key,value] of Object.entries(attrs)) {
    if (key.startsWith('on')) node.addEventListener(key.slice(2).toLowerCase(),value);
    else if (key === 'class') node.className = value;
    else if (key === 'checked' || key === 'disabled') node[key] = value;
    else if (value != null) node.setAttribute(key,value);
  }
  node.append(...children.flat().filter(child => child != null));
  return node;
}
const row = (...items) => el('div',{class:'row'},...items);
const card = (...items) => el('div',{class:'card'},...items);
const heading = (text, level = 3) => el('h'+level,{},text);
const note = text => el('p',{class:'small'},text);
function field(label, node) {
  if (!node.hasAttribute('aria-label')) node.setAttribute('aria-label',label);
  return el('label',{class:'field'+(node.type === 'checkbox'?' check':'')},label,node);
}
function input(label, value, set, type = 'text', attrs = {}, refresh = false) {
  const node = el('input',{type,...attrs,onChange:() => {
    set(type === 'checkbox' ? node.checked : type === 'number' && node.value !== '' ? node.valueAsNumber : node.value);
    update(refresh);
  }});
  if (type === 'checkbox') node.checked = Boolean(value);
  else node.value = value;
  return field(label,node);
}
function textarea(label, value, set) {
  const node = el('textarea',{onChange:() => {set(node.value);update();}});
  node.value = value;
  return field(label,node);
}
function select(label, value, choices, set, refresh = false, attrs = {}) {
  const node = el('select',{...attrs,onChange:() => {set(node.value);update(refresh);}},choices.map(item => {
    const [key,title] = Array.isArray(item) ? item : [item,item];
    return el('option',{value:key},title);
  }));
  node.value = value;
  return label ? field(label,node) : node;
}
const bound = (obj,key,label,type = 'text',attrs,refresh) => input(label,obj[key],value => {obj[key] = value;},type,attrs,refresh);
const tick = (obj,key,label,refresh) => bound(obj,key,label,'checkbox',{},refresh);
const number = (obj,key,label,min,max,step = 1,refresh) => bound(obj,key,label,'number',{min,max,step},refresh);
const choice = (obj,key,label,choices,refresh) => select(label,obj[key],choices,value => {obj[key] = value;},refresh);
const text = (obj,key,label) => textarea(label,obj[key],value => {obj[key] = value;});
const act = (label, fn) => button(label,() => {fn(); update(true);});
function file(label, accept, load) {
  const node = el('input',{type:'file',accept,onChange:async () => {
    const picked = node.files[0];
    if (!picked) return;
    try { await load(picked); update(true); }
    catch (error) { status(error.message); }
    finally { node.value = ''; }
  }});
  return field(label,node);
}
const mimes = {png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',webp:'image/webp',ttf:'font/ttf',otf:'font/otf',
  woff:'font/woff',woff2:'font/woff2',mp3:'audio/mpeg',wav:'audio/wav',ogg:'audio/ogg'};
async function readMedia(file, kind) {
  const mime = mimes[file.name.split('.').pop().toLowerCase()];
  if (!mime?.startsWith(kind+'/')) throw new Error('Choose a supported '+kind+' file.');
  if (file.size > 25*1024*1024) throw new Error('Choose a media file smaller than 25 MB.');
  const data = await new Promise((resolve,reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result.replace(/^data:[^,]*,/, 'data:'+mime+';base64,'));
    reader.onerror = () => reject(new Error('Could not read the media file.'));
    reader.readAsDataURL(file);
  });
  if (kind === 'image') {
    const image = new Image();
    image.src = data;
    await image.decode().catch(() => { throw new Error('Could not decode the image.'); });
  }
  if (kind === 'font') await new FontFace('UploadTest',`url("${data}")`).load().catch(() => { throw new Error('Could not load the font.'); });
  return data;
}
const upload = (label,obj,key) => [file(label,imageAccept,async picked => { obj[key] = await readMedia(picked,'image'); }),
  obj[key] ? act('Remove image',() => {obj[key] = '';}) : null];
const symbolOptions = () => project.symbols.map(s => [s.id,s.emoji+' '+s.name]);
const equationOptions = () => project.equations.map((e,i) => [e.id,'Equation '+(i+1)]);
function move(list,index,offset) {
  const target = index + offset;
  if (target >= 0 && target < list.length) list.splice(target,0,list.splice(index,1)[0]);
}
function listActions(list,index,duplicate,remove) {
  return row(
    button('↑',() => {move(list,index,-1);update(true);},{'aria-label':'Move up',disabled:index===0}),
    button('↓',() => {move(list,index,1);update(true);},{'aria-label':'Move down',disabled:index===list.length-1}),
    act('Duplicate',() => list.splice(index+1,0,duplicate(list[index]))),
    act('Delete',() => {const [removed] = list.splice(index,1);remove?.(removed);})
  );
}
function reset(next) {
  project = next;
  playing = completion = false;
  selected = 'title';
}
function storage(mode, work) {
  return new Promise((resolve,reject) => {
    let request;
    try {request = indexedDB.open('inky-symbol-maths',1);} catch (error) {reject(error);return;}
    request.onupgradeneeded = () => request.result.createObjectStore('projects');
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      const transaction = db.transaction('projects',mode);
      const result = work(transaction.objectStore('projects'));
      transaction.oncomplete = () => { db.close(); resolve(result.result); };
      transaction.onabort = () => { db.close(); reject(transaction.error); };
    };
  });
}
const currentKey = () => project.title.trim() || 'Untitled puzzle';
async function save(duplicate = false) {
  try {
    const copy = structuredClone(project);
    if (duplicate) {
      const base = currentKey()+' copy';
      const names = await storage('readonly',store => store.getAllKeys());
      let title = base;
      for (let suffix = 2; names.includes(title); suffix++) title = base+' '+suffix;
      copy.title = title;
    }
    await storage('readwrite',store => store.put(copy,copy.title.trim() || 'Untitled puzzle'));
    if (duplicate) reset(copy);
    status(duplicate ? 'Project duplicated and saved.' : 'Project saved in this browser.');
    update(true);
  } catch {status('Browser storage is unavailable or full. Export Project JSON to save a copy.');}
}
let savedName = '';
async function loadSaved() {
  try {
    const value = await storage('readonly',store => store.get(savedName));
    if (!value) throw new Error('Choose a saved project.');
    reset(readProject(value));
    update(true);
    status('Saved project loaded.');
  } catch (error) {status(error.message);}
}
function download(name, contents, mime) {
  const url = URL.createObjectURL(new Blob([contents],{type:mime}));
  const link = el('a',{href:url,download:name});
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url),1000);
}
const filename = () => currentKey().toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'') || 'symbol-maths';
const json = (name,data) => download(name,JSON.stringify(data,null,2),'application/json');
function projectPanel() {
  const list = el('select',{'aria-label':'Saved projects',onChange:event => {savedName = event.target.value;}},el('option',{value:''},'Choose a saved project'));
  storage('readonly',store => store.getAllKeys()).then(names => {
    for (const name of names) list.append(el('option',{value:name},name));
    list.value = savedName;
  }).catch(() => {});
  return [
    bound(project,'title','Puzzle title'),text(project,'instructions','Player instructions'),
    number(project.domain,'min','Lowest integer'),number(project.domain,'max','Highest integer'),
    row(act('New project',() => reset(starter(false))),act('Christmas demo',() => reset(starter()))),
    row(button('Save project',() => save()),button('Duplicate project',() => save(true))),
    field('Saved projects',list),button('Load project',loadSaved),
    el('hr'),button('Export Project JSON',() => json(filename()+'.json',project)),
    file('Import Project JSON','.json',async picked => {reset(readProject(JSON.parse(await picked.text())));status('Project imported.');})
  ];
}
function symbolsPanel() {
  return [
    select('Starter collection',collection,Object.keys(collections),value => {collection=value;}),
    act('Add collection',() => project.symbols.push(...collections[collection].map(item => makeSymbol(item)))),
    act('Add symbol',() => project.symbols.push(makeSymbol())),
    input('Symbol preview size',symbolSize,value => {symbolSize = value;},'range',{min:18,max:90},true),
    ...project.symbols.map((s,i) => card(
      el('div',{},s.image ? el('img',{src:s.image,alt:s.name,width:symbolSize,height:symbolSize}) : el('span',{style:'font-size:'+symbolSize+'px'},s.emoji)),
      bound(s,'name','Name','text',{},true),bound(s,'emoji','Emoji fallback','text',{},true),number(s,'value','Integer value'),
      tick(s,'hidden','Hide value from players'),upload('Replace symbol image',s,'image'),
      listActions(project.symbols,i,item => ({...item,id:makeId(),name:item.name+' copy'}))
    ))
  ];
}
function editTokens(eq) {
  const items = eq.tokens.map((token,i) => {
    const symbol = token && typeof token === 'object';
    const label = 'Equation token '+(i+1);
    const control = symbol
      ? select('',token.id,[...(symbolOptions().some(([id]) => id === token.id)?[]:[[token.id,'Missing symbol']]),...symbolOptions()],
          id => {eq.tokens[i] = {id};},false,{'aria-label':label})
      : operators.includes(token)
        ? select('',token,operators,value => {eq.tokens[i] = value;},false,{'aria-label':label})
        : el('input',{type:'number',value:token,'aria-label':label,onChange:event => {eq.tokens[i] = event.target.value;update();}});
    return el('div',{class:'token'},control,row(
      button('←',() => {move(eq.tokens,i,-1);update(true);},{'aria-label':'Move token left',disabled:i===0}),
      button('×',() => {eq.tokens.splice(i,1);update(true);},{'aria-label':'Remove token'})
    ));
  });
  return [
    el('div',{class:'compact'},items),
    row(button('+ Symbol',() => {eq.tokens.push({id:project.symbols[0].id});update(true);},{disabled:!project.symbols.length}),
      act('+ Number',() => eq.tokens.push(1)),act('+ Operator',() => eq.tokens.push('+'))),
    number(eq,'result','Equals'),tick(eq,'visible','Show equation to players')
  ];
}
function applyPreset(key) {
  const preset = presets[key];
  Object.assign(project.play,{choices:preset.choices,check:preset.check,progress:preset.progress,hintLimit:preset.hintLimit,
    hintAfter:0,required:false,scoring:false});
  project.play.hintReveals = key !== 'master';
  Object.assign(generator,{difficulty:key,count:preset.count,rows:preset.count+1,operators:[...preset.operators]});
}
function equationsPanel() {
  const build = button('Generate equations',() => {
    try {
      const options = {...generator};
      const candidates = collections[collection];
      const generated = SymbolMath.generate(options,i => makeSymbol(candidates[i] || ['Symbol '+(i+1),'◆']));
      const next = {...project,...generated,domain:{min:options.min,max:options.max},
        final:{...project.final,order:generated.symbols.slice(0,3).map(s => s.id)},
        hints:project.hints.map(hint => ({...hint,equation:'',symbol:''}))};
      const verified = SymbolMath.validate(next);
      if (verified.status !== 'unique') throw new Error('Generation did not pass uniqueness verification.');
      project = next;
      update(true);
      status('Generated and verified the equations.');
    } catch (error) {status(error.message);}
  });
  return [
    number(project.display,'columns','Equation columns',1,3),tick(project.display,'numbers','Show equation numbers'),
    act('Add equation',() => project.equations.push(makeEquation())),
    ...project.equations.map((eq,i) => card(heading('Equation '+(i+1)),editTokens(eq),
      listActions(project.equations,i,item => ({...structuredClone(item),id:makeId()})))),
    el('details',{},el('summary',{},'Generate Equations'),
      note('Generation replaces the current symbol and equation lists and resets symbol and equation references.'),
      select('Difficulty',generator.difficulty,Object.entries(presets).map(([key,p]) => [key,p.label]),key => {
        const preset = presets[key];
        Object.assign(generator,{difficulty:key,count:preset.count,rows:preset.count+1,operators:[...preset.operators]});
      },true),
      number(generator,'count','Number of symbols',1,12),number(generator,'rows','Number of equations',1,40),
      number(generator,'min','Generated minimum',-100,100),number(generator,'max','Generated maximum',-100,100),
      ...operators.slice(0,4).map(op => input('Allow '+op,generator.operators.includes(op),allow => {
        generator.operators = allow ? [...generator.operators,op] : generator.operators.filter(item => item !== op);
      },'checkbox')),build)
  ];
}
function challengeEditor() {
  const f = project.final;
  const useOrder = f.type === 'sequence' || f.source === 'symbols';
  const preview = el('output',{id:'code-preview'});
  return [
    choice(f,'type','Challenge type',[['number','Secret number'],['phone','Telephone number'],['lock','Combination lock'],['password','Password'],['sequence','Symbol sequence']],true),
    bound(f,'prompt','Player prompt'),
    f.type !== 'sequence' ? choice(f,'source','Answer source',[['custom','Custom answer'],['symbols','Concatenate symbol values']],true) : null,
    f.type !== 'sequence' && !useOrder ? bound(f,'custom','Custom answer') : null,
    useOrder ? card(heading('Symbol order'),...f.order.map((id,i) => row(
      select('',id,[...(project.symbols.some(s => s.id === id)?[]:[[id,'Missing symbol']]),...symbolOptions()],value => {f.order[i] = value;},false,{'aria-label':'Code symbol '+(i+1)}),
      button('↑',() => {move(f.order,i,-1);update(true);},{'aria-label':'Move code symbol up',disabled:i===0}),
      act('Remove',() => f.order.splice(i,1))
    )),button('Add code symbol',() => {f.order.push(project.symbols[0].id);update(true);},{disabled:!project.symbols.length})) : null,
    !['sequence','password'].includes(f.type) ? tick(f,'zeros','Allow leading zeros') : null,
    field('Author answer preview',preview),
    heading('Completion screen'),bound(project.completion,'title','Success title'),text(project.completion,'message','Success message'),
    tick(project.completion,'reveal','Reveal answer on completion'),bound(project.completion,'continueUrl','Continue URL','url'),
    bound(project.completion,'continueLabel','Continue label'),tick(project.completion,'restart','Show restart button'),
    bound(project.completion,'restartLabel','Restart label'),button('Preview completion',() => {playing = true;completion = true;update();})
  ];
}
function hintsPanel() {
  return [
    number(project.play,'hintLimit','Maximum hints available',0,100),number(project.play,'hintAfter','Incorrect attempts before hints',0,100),
    tick(project.play,'required','Require available hints before final submission'),
    tick(project.play,'hintReveals','Allow hints to reveal symbol values'),
    tick(project.play,'scoring','Enable scoring'),number(project.play,'hintCost','Points deducted per hint',0,100),
    act('Add hint',() => project.hints.push(makeHint())),
    ...project.hints.map((hint,i) => card(heading('Hint '+(i+1)),text(hint,'text','Hint text'),
      text(hint,'explanation','Mathematical explanation'),upload('Hint image',hint,'image'),
      choice(hint,'equation','Highlight equation',[['','None'],...equationOptions()]),
      choice(hint,'symbol','Reveal symbol value',[['','None'],...symbolOptions()]),
      listActions(project.hints,i,item => ({...item,id:makeId()}))))
  ];
}
function gameplayPanel() {
  return [
    heading('Difficulty presets'),
    row(...Object.entries(presets).map(([key,preset]) => act(preset.label,() => applyPreset(key)))),
    choice(project.play,'input','Player input',[['panel','Symbol value panel'],['direct','Direct equation interaction']]),
    tick(project.play,'choices','Offer multiple-choice values'),tick(project.play,'check','Allow individual answer checks'),
    tick(project.play,'progress','Show progress'),
    heading('Audio'),note('Players enable sound inside the game.'),
    ...Object.entries({ambience:'Background ambience',button:'Button sound',correct:'Correct answer sound',incorrect:'Incorrect answer sound',success:'Success sound'}).map(([key,label]) => [
      file(label,'.mp3,.wav,.ogg',async picked => {project.audio[key] = await readMedia(picked,'audio');}),
      project.audio[key] ? row(el('audio',{src:project.audio[key],controls:'',preload:'none',style:'max-width:100%'}),act('Remove audio',() => {project.audio[key] = '';})) : null
    ]).flat(),
    heading('Animations'),...Object.entries({symbol:'Symbol selection',equation:'Equation interaction',number:'Number reveal',lock:'Lock opening',phone:'Telephone number reveal',celebration:'Success celebration'}).map(([key,label]) => tick(project.animations,key,label))
  ];
}
function designPanel() {
  const d = project.design;
  const themeOptions = [...Object.keys(themes).map(name => ['builtin:'+name,name]),...Object.keys(project.savedThemes).map(name => ['saved:'+name,name])];
  const setting = d.text[fontRole];
  const fontSample = el('div',{class:'card',id:'font-sample'},'The workshop safe · 0123456789');
  const font = d.fonts.find(f => f.id === setting.font);
  if (font) {
    const sampleFace = new FontFace('SymbolMathSample',`url("${font.data}")`,{weight:'100 900'});
    sampleFace.load().then(face => {
      if (!fontSample.isConnected) return;
      for (const old of document.fonts) if (old.family === face.family) document.fonts.delete(old);
      document.fonts.add(face);
      fontSample.style.fontFamily = face.family+',sans-serif';
    }).catch(() => {});
  }
  Object.assign(fontSample.style,{fontSize:Math.min(42,Math.max(8,setting.size))+'px',color:setting.color,
    letterSpacing:setting.spacing+'px',lineHeight:setting.line,textAlign:setting.align,fontWeight:setting.weight});
  return [
    heading('Themes'),
    select('Theme',themeName,themeOptions,value => {themeName=value;}),
    row(act('Load theme',() => {
      if (themeName.startsWith('builtin:')) {
        const palette = themes[themeName.slice(8)];
        if (palette) Object.keys(d.colors).forEach((key,i) => {d.colors[key] = palette[i];});
      } else if (Object.hasOwn(project.savedThemes,themeName.slice(6))) project.design = structuredClone(project.savedThemes[themeName.slice(6)]);
    }),button('Save custom theme',() => {
      const name = window.prompt('Name this theme')?.trim();
      if (!name || (Object.hasOwn(project.savedThemes,name) && !window.confirm('Replace this saved theme?'))) return;
      Object.defineProperty(project.savedThemes,name,{value:structuredClone(d),enumerable:true,writable:true,configurable:true});
      themeName = 'saved:'+name;update(true);
    }),button('Duplicate theme',() => {
      const base = themeName.slice(themeName.indexOf(':')+1)+' copy';
      let name = base;
      for (let i=2;Object.hasOwn(project.savedThemes,name);i++) name = base+' '+i;
      let copy = structuredClone(project.savedThemes[themeName.slice(6)] || d);
      if (themeName.startsWith('builtin:') && themes[themeName.slice(8)]) {
        Object.keys(copy.colors).forEach((key,i) => {copy.colors[key] = themes[themeName.slice(8)][i];});
      }
      Object.defineProperty(project.savedThemes,name,{value:copy,enumerable:true,writable:true,configurable:true});
      themeName = 'saved:'+name;update(true);
    })),
    button('Export theme',() => json(filename()+'-theme.json',{version:1,design:d})),
    file('Import theme','.json',async picked => {
      const data = JSON.parse(await picked.text());
      if (data.version !== 1) throw new Error('Choose a Symbol Maths version 1 theme file.');
      project.design = readDesign(data.design);
      status('Theme imported.');
    }),
    ...Object.keys(d.colors).map(key => bound(d.colors,key,key[0].toUpperCase()+key.slice(1),'color')),
    heading('Artwork'),
    ...Object.entries({cards:'Equation card artwork',buttons:'Button artwork',frame:'Frame artwork',completion:'Completion illustration',completionBackground:'Completion background'}).map(([key,label]) => upload(label,d.art,key)),
    note('Select a layer in the preview or inspector to upload artwork and adjust its position.'),
    heading('Fonts'),
    file('Upload font','.ttf,.otf,.woff,.woff2',async picked => {
      const data = await readMedia(picked,'font');
      const id = makeId();
      d.fonts.push({id,name:picked.name,data});
      setting.font = id;
    }),
    select('Text style',fontRole,roles,value => {fontRole=value;},true),
    choice(setting,'font','Font family',[['','Default'],...d.fonts.map(item => [item.id,item.name])],true),
    font ? act('Remove font',() => {
      d.fonts.splice(d.fonts.indexOf(font),1);
      for (const style of Object.values(d.text)) if (style.font === font.id) style.font = '';
    }) : null,
    fontSample,
    number(setting,'size','Font size',8,100,1,true),bound(setting,'color','Text color','color',{},true),
    act('Use theme ink',() => {setting.color='';}),
    number(setting,'spacing','Letter spacing',-5,20,.1,true),number(setting,'line','Line height',.8,3,.05,true),
    choice(setting,'align','Alignment',['left','center','right'],true),number(setting,'weight','Weight',100,900,100,true)
  ];
}
function inspector() {
  const layers = project.design.layers;
  const index = layers.findIndex(item => item.id === selected);
  const item = layers[index];
  const entries = layers.map((layer,i) => [
    layer.id,layer.id === layer.kind ? labels[layer.kind] : labels[layer.kind]+' '+(i+1)
  ]);
  $('inspector').replaceChildren(heading('Layers',2),
    select('Selected layer',selected,[['','Choose a layer'],...entries],id => {selected=id;},true),
    act('Add decoration',() => {const item = layer('decoration',[75,7,16,20]);layers.push(item);selected=item.id;}),
    ...(item ? [
      row(button('Send backward',() => {move(layers,index,-1);update(true);},{disabled:index===0}),
        button('Bring forward',() => {move(layers,index,1);update(true);},{disabled:index===layers.length-1})),
      row(act('Duplicate layer',() => {
        const copy = {...item,id:makeId(),x:Math.min(95,item.x+3),y:Math.min(95,item.y+3)};
        layers.splice(index+1,0,copy);selected=copy.id;
      }),act('Delete layer',() => {layers.splice(index,1);selected='';})),
      tick(item,'visible','Show layer',true),tick(item,'locked','Lock drag and resize',true),
      number(item,'x','Left (%)',0,100),number(item,'y','Top (%)',0,100),number(item,'w','Width (%)',2,100),
      number(item,'h','Height (%)',2,100),number(item,'rotation','Rotation (degrees)',-360,360),
      number(item,'opacity','Opacity (%)',0,100),...upload('Layer artwork',item,'image')
    ] : []),
    ...Object.keys(parts).filter(kind => !layers.some(item => item.kind === kind)).map(kind =>
      act('Restore '+labels[kind].toLowerCase(),() => {
        const item = layer(kind,parts[kind],kind);
        if (kind === 'background') layers.unshift(item);
        else if (kind === 'board') layers.splice(layers[0]?.kind==='background'?1:0,0,item);
        else layers.push(item);
        selected=kind;
      }))
  );
}
function drag(event, item, node, canvas, resize, place) {
  if (event.button !== 0) return;
  event.preventDefault();
  selected = item.id;
  if (item.locked) {update(true);return;}
  const bounds = canvas.getBoundingClientRect(), start = {...item};
  const limit = (value,min,max) => Math.round(Math.max(min,Math.min(max,value))*10)/10;
  node.setPointerCapture(event.pointerId);
  const moving = e => {
    const dx = (e.clientX-event.clientX)*100/bounds.width;
    const dy = (e.clientY-event.clientY)*100/bounds.height;
    if (resize) {
      item.w = limit(start.w+dx,2,Math.max(2,100-item.x));
      item.h = limit(start.h+dy,2,Math.max(2,100-item.y));
    } else {
      item.x = limit(start.x+dx,0,Math.max(0,100-item.w));
      item.y = limit(start.y+dy,0,Math.max(0,100-item.h));
    }
    place(node,item);
  };
  node.addEventListener('pointermove',moving);
  const finish = () => {
    node.removeEventListener('pointermove',moving);
    update(true);
  };
  node.addEventListener('lostpointercapture',finish,{once:true});
}
function getEmbed() {
  try {
    const url = new URL(embed.url.trim());
    if (!['https:','http:'].includes(url.protocol) || url.username || url.password) return null;
    if (![embed.width,embed.height].every(x => Number.isInteger(x) && x>0 && x<=10000)) return null;
    return url.href;
  } catch {return null;}
}
function embedMarkup(url) {
  const safe = url.replace(/[&"<>]/g,c => ({'&':'&amp;','"':'&quot;','<':'&lt;','>':'&gt;'})[c]);
  const style = 'border:0;'+(embed.responsive?'display:block;width:100%;height:auto;aspect-ratio:'+embed.width+' / '+embed.height+';':'');
  return '<iframe src="'+safe+'" title="Symbol Maths puzzle" width="'+embed.width+'" height="'+embed.height+'" style="'+style+'" loading="lazy" allowfullscreen></iframe>';
}
function validation() {
  const visible = kind => project.design.layers.some(layer => layer.kind === kind && layer.visible && layer.opacity > 0 &&
    layer.w >= 2 && layer.h >= 2 && layer.x < 100 && layer.y < 100 && layer.x+layer.w > 0 && layer.y+layer.h > 0);
  const shownEquations = visible('equations') ? project.equations : project.equations.map(equation => ({...equation,visible:false}));
  const shownValues = visible('values') && project.play.input === 'panel';
  const shownSymbols = new Set(shownEquations.filter(eq => eq.visible).flatMap(eq => eq.tokens.map(token => token?.id).filter(Boolean)));
  const symbols = project.symbols.map(symbol => shownValues || shownSymbols.has(symbol.id) ? symbol : {...symbol,hidden:true});
  const result = SymbolMath.validate({...project,equations:shownEquations,symbols});
  if (project.play.input === 'direct' && (!visible('equations') || !visible('values')))
    result.messages.push('Show the equation and symbol value layers for direct equation input.');
  if (!visible('challenge')) result.messages.push('Show the final challenge layer so players can submit an answer.');
  if (project.play.required && project.hints.length && project.play.hintLimit > 0 && !visible('assistance'))
    result.messages.push('Show the hints and controls layer when hints are required.');
  return result;
}
function answerOf() {
  try {return SymbolMath.finalCode(project);} catch {return null;}
}
function downloadGame() {
  const result = validation();
  if (result.messages.length || result.status === 'contradictory') {
    status('Fix these issues before exporting. '+describe(result));
    return;
  }
  const playerData = structuredClone(project);
  delete playerData.savedThemes;
  playerData.equations = playerData.equations.filter(e => e.visible);
  delete playerData.final.custom;
  const serialize = data => JSON.stringify(data).replace(/</g,'\\u003c');
  const code = 'const project='+serialize(playerData)+';const answer='+serialize(answerOf())+';\n'+
    mountSymbolGame.toString()+'\nmountSymbolGame(document.getElementById("game"),project,answer);';
  const safeTitle = project.title.replace(/[&<>]/g,char => ({'&':'&amp;','<':'&lt;','>':'&gt;'})[char]);
  const html = '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+
    safeTitle+'</title><style>body{margin:0;background:#edf1e7}#game{max-width:1600px;margin:auto}</style></head><body><main id="game"></main><script>'+
    code+'</'+'script></body></html>';
  download(filename()+'.html',html,'text/html');
  status('Standalone game downloaded.');
}
function exportPanel() {
  const code = el('textarea',{'aria-label':'Iframe code',readonly:'',rows:5});
  const target = el('div',{id:'embed-preview'});
  const copy = button('Copy iframe code',async () => {
    try {await navigator.clipboard.writeText(code.value);status('Iframe code copied.');}
    catch {code.select();status('Iframe code selected. Press Ctrl+C or Command+C to copy.');}
  });
  const preview = button('Preview embed',() => {
    const url = getEmbed();
    if (!url) return;
    if (location.protocol === 'https:' && url.startsWith('http:')) {status('Use an HTTPS URL to preview the game.');return;}
    const iframe = el('iframe',{src:url,title:'Published game preview',width:embed.width,height:embed.height,
      sandbox:'allow-scripts allow-popups',style:embed.responsive ? 'border:0;width:100%;height:auto;aspect-ratio:'+embed.width+'/'+embed.height : 'border:0'});
    target.replaceChildren(iframe);
  });
  function sync() {
    const url = getEmbed();
    code.value = url ? embedMarkup(url) : '';
    copy.disabled = preview.disabled = !url;
    target.replaceChildren();
  }
  function setting(key,label,type,attrs = {}) {
    const node = el('input',{type,...attrs,onInput:() => {
      embed[key] = type === 'checkbox' ? node.checked : type === 'number' ? node.valueAsNumber : node.value;
      sync();
    }});
    if (type === 'checkbox') node.checked = embed[key];
    else node.value = embed[key];
    return field(label,node);
  }
  sync();
  return [
    heading('Standalone HTML'),note('Download a single file with your puzzle, artwork, fonts and audio. The file plays offline.'),
    button('Download HTML',downloadGame,{class:'primary'}),
    heading('Embed iframe'),note('Host the downloaded game on GitHub Pages or another static host, then paste its public URL here.'),
    setting('url','Published game URL','url'),
    setting('width','Width','number',{min:1,max:10000}),setting('height','Height','number',{min:1,max:10000}),
    setting('responsive','Responsive iframe','checkbox'),field('Iframe code',code),
    row(copy,preview),target
  ];
}
const panels = [projectPanel,symbolsPanel,equationsPanel,challengeEditor,designPanel,hintsPanel,gameplayPanel,exportPanel];
function drawPanel() {
  const root = $('panel');
  const isOpen = root.querySelector('details')?.open;
  const previous = root.scrollTop;
  root.replaceChildren(heading(tab,2),...panels[tabs.indexOf(tab)]().flat(Infinity).filter(node => node != null));
  if (isOpen && root.querySelector('details')) root.querySelector('details').open = true;
  root.scrollTop = previous;
}
function describe(result) {
  const label = {unique:'Visible equations have a unique solution.',ambiguous:'Visible equations allow multiple solutions.',contradictory:'Visible equations have no solution in this domain.',unsupported:'Unable to verify uniqueness within the supported limits.'}[result.status];
  return [label,...result.messages].join(' ');
}
function update(rebuild = false) {
  if (rebuild) {drawPanel();inspector();}
  const validationText = describe(validation());
  if (!$('validation')) $('status').before(el('p',{id:'validation','aria-live':'polite'}));
  $('validation').textContent = validationText;
  const answer = answerOf();
  if ($('code-preview')) $('code-preview').textContent = Array.isArray(answer)
    ? answer.map(id => project.symbols.find(s => s.id === id)?.name).join(' → ') : answer ?? 'Set a valid answer.';
  $('mode').textContent = playing ? 'Edit mode' : 'Play mode';
  $('mode').setAttribute('aria-pressed',String(playing));
  $('stage').style.width = {desktop:'100%',tablet:'768px',mobile:'375px'}[$('device').value];
  cleanPreview();
  cleanPreview = mountSymbolGame($('stage'),project,answer,{edit:!playing,selected,completion,drag,device:$('device').value});
}
function openTab(next) {
  tab = next;
  $('panel').scrollTop = 0;
  for (const node of $('tabs').children) node.setAttribute('aria-current',String(node.textContent===tab));
  drawPanel();
  update();
}
for (const name of tabs) $('tabs').append(button(name,() => openTab(name),{'aria-current':String(name===tab)}));
$('save').onclick = () => save();
$('export-tab').onclick = () => openTab('Export');
$('mode').onclick = () => {playing = !playing;completion = false;update();};
$('device').onchange = () => update();
update(true);
