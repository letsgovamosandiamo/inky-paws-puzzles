'use strict';
const collections = {
  Christmas: [['Present','🎁'],['Star','⭐'],['Snowflake','❄️'],['Candy cane','🍬'],['Christmas tree','🎄'],['Bell','🔔']],
  Pirates: [['Treasure chest','🧰'],['Skull','💀'],['Compass','🧭'],['Anchor','⚓'],['Coin','🪙'],['Map','🗺️']],
  Detective: [['Magnifying glass','🔎'],['Key','🔑'],['Fingerprint','👆'],['Evidence folder','📁'],['Clock','🕰️'],['Envelope','✉️']],
  Easter: [['Egg','🥚'],['Bunny','🐇'],['Basket','🧺'],['Flower','🌷'],['Carrot','🥕'],['Chick','🐥']],
  Classroom: [['Book','📖'],['Pencil','✏️'],['Apple','🍎'],['Backpack','🎒'],['Ruler','📏'],['Notebook','📓']]
};
const presets = {
  junior: { label:'Junior Detective', count:3, operators:['+','−'], choices:true, check:true, progress:true, hintLimit:6, required:false },
  detective: { label:'Detective', count:4, operators:['+','−','×'], choices:false, check:true, progress:true, hintLimit:3, required:false },
  master: { label:'Master Detective', count:5, operators:['+','−','×','÷'], choices:false, check:false, progress:false, hintLimit:1, required:false }
};
const themes = {
  'Christmas Mystery': ['#103b34','#fff4dc','#192c29','#a12942'],
  'Pirate Treasure': ['#234454','#fff0cd','#402a23','#805013'],
  'Detective Case': ['#24334a','#f0ecdf','#202d41','#4d4e82'],
  'Easter Adventure': ['#446252','#fff2f7','#432b42','#8c4081'],
  'Royal Secret': ['#402951','#fff1d1','#39203e','#754182'],
  'Minimal Classroom': ['#45594f','#ffffff','#183229','#235746']
};
const roles = ['Title','Instructions','Equations','Numbers','Buttons','Hints','Final challenge','Success message'];
const parts = {
  background:[0,0,100,100], board:[2,3,96,94], title:[5,5,90,10], instructions:[5,16,90,10],
  equations:[5,28,54,42], values:[62,28,33,42], challenge:[5,72,58,24], assistance:[65,72,30,24]
};
const makeId = () => globalThis.crypto?.randomUUID?.() || 'id-' + Math.random().toString(36).slice(2) + Date.now().toString(36);
const makeSymbol = ([name, emoji] = ['New symbol','◆'], value = '') => ({id:makeId(), name, emoji, value, image:'', hidden:true});
const makeEquation = (tokens = [], result = '') => ({id:makeId(), tokens, result, visible:true});
const makeHint = () => ({id:makeId(), text:'', explanation:'', image:'', equation:'', symbol:''});
const layer = (kind, coords, id = makeId()) => {
  const [x,y,w,h] = coords;
  return {id,kind,x,y,w,h,rotation:0,opacity:100,locked:['background','board'].includes(kind),visible:true,image:''};
};
function starter(demo = true) {
  const [gift, star, snow] = collections.Christmas.slice(0,3).map((item,i) => makeSymbol(item,[6,4,3][i]));
  const token = symbol => ({id:symbol.id});
  const palette = themes[demo ? 'Christmas Mystery' : 'Minimal Classroom'];
  return {
    version:1, title:demo ? 'The Midnight Delivery' : 'New Symbol Maths puzzle',
    instructions:demo ? 'The workshop safe is locked. Work out the value of each picture, then enter the four digits in order.' : 'Work out the value of each picture.',
    domain:{min:0,max:12},
    symbols: demo ? [gift,star,snow] : [],
    equations: demo ? [
      makeEquation([token(gift),'×',2],12),
      makeEquation([token(gift),'−',token(star)],2),
      makeEquation([token(star),'+',token(snow),'×',2],10)
    ] : [],
    final:{type:'lock',source:demo ? 'symbols' : 'custom',order:demo ? [gift.id,star.id,snow.id,star.id] : [],custom:'',zeros:true,prompt:demo ? 'Unlock the workshop safe' : 'Enter the final answer'},
    display:{columns:1,numbers:true},
    play:{...presets.detective,input:'panel',scoring:false,hintCost:10,hintAfter:0,hintReveals:true},
    hints:demo ? [
      {...makeHint(),text:'Start with the first equation.',explanation:'Two equal gifts total twelve. Divide twelve by two.'},
      {...makeHint(),text:'Substitute the gift value into the second equation.'},
      {...makeHint(),text:'Multiply before adding in the third equation.'}
    ] : [],
    design:{layers:Object.entries(parts).map(([kind,coords]) => layer(kind,coords,kind)),
      colors:{background:palette[0],paper:palette[1],ink:palette[2],accent:palette[3]},
      art:{cards:'',buttons:'',frame:'',completion:'',completionBackground:''},
      fonts:[],text:Object.fromEntries(roles.map((role,i) => [role,{font:'',size:[34,17,24,18,15,15,17,20][i],color:'',spacing:0,line:1.25,align:i===0?'center':'left',weight:i===0?700:400}]))},
    audio:{ambience:'',button:'',correct:'',incorrect:'',success:''},
    animations:{symbol:true,equation:true,number:true,lock:true,phone:true,celebration:true},
    completion:{title:demo ? 'Delivery saved!' : 'Puzzle solved!',message:demo ? 'You found the code and opened the workshop safe.' : 'You found the answer.',reveal:true,continueUrl:'',continueLabel:'Continue',restart:true,restartLabel:'Play again'},
    savedThemes:{}
  };
}
const media = (value, types) => typeof value === 'string' && types.test(value) ? value : '';
const imageData = value => media(value, /^data:image\/(png|jpeg|webp);base64,[a-z0-9+/=]+$/i);
const fontData = value => media(value, /^data:font\/(ttf|otf|woff2?);base64,[a-z0-9+/=]+$/i);
const soundData = value => media(value, /^data:audio\/(mpeg|wav|ogg);base64,[a-z0-9+/=]+$/i);

// Merge compatible fields into defaults and reject malformed record collections.
function mergeShape(defaults, data) {
  if (Array.isArray(defaults)) return Array.isArray(data) ? data : defaults;
  if (defaults && typeof defaults === 'object') return Object.fromEntries(Object.keys(defaults).map(key => [key,mergeShape(defaults[key],data?.[key])]));
  return typeof data === typeof defaults ? data : defaults;
}
function readDesign(input) {
  if (!input || typeof input !== 'object' || !Array.isArray(input.layers)) throw new Error('Invalid theme layout.');
  const design = mergeShape(starter(false).design,input);
  design.layers = [];
  const assets = new Set();
  for (const item of input.layers) {
    if (!item || typeof item.id !== 'string' || assets.has(item.id) || !(Object.hasOwn(parts,item.kind) || item.kind === 'decoration')) throw new Error('Invalid or duplicate layer.');
    assets.add(item.id);
    const restored = mergeShape(layer(item.kind,parts[item.kind] || [10,10,20,20],item.id),item);
    design.layers.push({...restored,image:imageData(restored.image)});
  }
  for (const key of Object.keys(design.art)) design.art[key] = imageData(design.art[key]);
  design.fonts = design.fonts.flatMap(font => font && typeof font.id === 'string' && typeof font.name === 'string' && fontData(font.data) ? [{id:font.id,name:font.name,data:font.data}] : []);
  return design;
}
function readProject(input) {
  if (!input || input.version !== 1 || !['symbols','equations','hints'].every(key => Array.isArray(input[key]))) throw new Error('Choose a Symbol Maths project JSON file with version 1.');
  const project = mergeShape(starter(false),input);
  const readList = (list, defaults, transform) => {
    const ids = new Set();
    return list.map(item => {
      if (!item || typeof item.id !== 'string' || ids.has(item.id)) throw new Error('A project item is invalid or has a duplicate ID.');
      ids.add(item.id);
      return transform(mergeShape(defaults(),item),item);
    });
  };
  const numberField = value => ['number','string'].includes(typeof value) ? value : '';
  project.symbols = readList(input.symbols,makeSymbol,(s, raw) => ({...s,value:numberField(raw.value),image:imageData(s.image)}));
  project.equations = readList(input.equations,makeEquation,(e, raw) => ({...e,result:numberField(raw.result),tokens:e.tokens.map(t => typeof t === 'object' && t && typeof t.id === 'string' ? {id:t.id} : numberField(t))}));
  project.hints = readList(input.hints,makeHint,hint => ({...hint,image:imageData(hint.image)}));
  for (const key of ['min','max']) project.domain[key] = numberField(input.domain?.[key]);
  project.final.order = project.final.order.filter(id => typeof id === 'string');
  if (!['number','phone','lock','password','sequence'].includes(project.final.type)) throw new Error('Invalid final challenge type.');
  project.design = readDesign(input.design);
  project.savedThemes = Object.fromEntries(Object.entries(input.savedThemes || {}).map(([name,design]) => [name,readDesign(design)]));
  for (const key of Object.keys(project.audio)) project.audio[key] = soundData(project.audio[key]);
  return project;
}
