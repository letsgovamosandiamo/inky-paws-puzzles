const Projects = (() => {
  const version = 1;
  const clone = value => structuredClone(value);
  const id = () => globalThis.crypto?.randomUUID?.() || Date.now().toString(36) + Math.random().toString(36).slice(2);
  const families = ['Georgia', 'Arial', 'Verdana', 'Trebuchet MS', 'Courier New', 'serif', 'sans-serif', 'monospace'];
  const roles = {title:'Puzzle title', message:'Encrypted message', grid:'Cipher grid', instructions:'Instructions', buttons:'Buttons', hints:'Hints', completion:'Completion'};
  const themes = {
    'Christmas Detective':['#183e38','#ffefd1','#b03145','#163731','evergreen'],
    'Easter Adventure':['#453359','#fff3e2','#8d519b','#b6a9cb','petals'],
    'Royal Secret':['#392547','#ffedc3','#8d4d23','#402d59','royal'],
    'Pirate Treasure':['#403322','#f5d8a6','#87512a','#324641','sea'],
    'Vintage Mystery':['#392d25','#f1e3c8','#795338','#493b32','archive'],
    'Minimal Classroom':['#233858','#ffffff','#365ca0','#d0dded','plain']
  };
  const modes = {
    junior:{pairs:true, replace:true, progress:true, hints:true, autoHint:false},
    detective:{pairs:true, replace:false, progress:true, hints:true, autoHint:false},
    master:{pairs:false, replace:false, progress:false, hints:false, autoHint:false}
  };
  function layer(kind, name, x, y, w, h) {
    return {id:id(), kind, name, x, y, w, h, rotation:0, opacity:1, visible:true, locked:false, src:''};
  }
  function layout() {
    return [
      layer('title','Puzzle title',6,6,88,11),
      layer('instructions','Instructions',6,18,88,11),
      layer('letter','Encrypted letter',5,30,48,61),
      layer('decoder','Decoder board',56,30,39,61)
    ];
  }
  function theme(design, name) {
    const [ink,paper,accent,backgroundColor,pattern] = themes[name];
    Object.assign(design,{ink,paper,accent,backgroundColor,pattern,background:'',theme:name});
    for (const style of Object.values(design.type)) style.color = ink;
    Object.assign(design.grid,{background:paper,border:accent});
  }
  function fresh(demo = false) {
    const design = {
      theme:'', ink:'#392d25', paper:'#f1e3c8', accent:'#795338', backgroundColor:'#493b32', pattern:'archive',
      background:'', fit:'cover', position:'center', opacity:1, animation:'none',
      layers:layout(), fonts:[], text:{x:9,y:13,w:82,h:75,rotation:0},
      grid:{size:52,spacing:5,borderWidth:1,border:'#795338',background:'#f1e3c8',radius:7,keyword:true,coordinates:false},
      type:Object.fromEntries(Object.keys(roles).map((role,i) => [role,{
        family:['Georgia','Courier New','Arial','Georgia','Arial','Arial','Georgia'][i],
        size:[34,23,21,17,14,16,20][i], weight:[700,700,700,400,600,400,400][i],
        color:'#392d25', leading:1.4, tracking:0, align:i === 0 || i === 3 || i === 6 ? 'center' : 'left'
      }]))
    };
    theme(design, demo ? 'Christmas Detective' : 'Vintage Mystery');
    return {
      version, id:id(), name:demo ? 'Christmas Detective demo' : 'Untitled project',
      title:demo ? 'The Mysterious Letter' : 'Secret Message', instructions:'',
      cipher:{message:demo ? 'Look under the red mitten.\nA silver bell marks the next clue.' : 'Your next clue is here.', keyword:demo ? 'PEAR' : 'CLUE',
        mode:'original', language:'English', custom:'', fold:false, columns:0, rows:0, manual:false, manualOrder:''},
      design, play:{mode:'detective',...modes.detective, gridCompletion:demo ? 'full' : 'manual', revealGridHint:false},
      hints:[
        {id:id(),enabled:true,kind:'keyword',text:demo ? 'Think of a green fruit with a narrow neck.' : 'Look for the keyword in the clues.',value:demo ? 'PEAR' : '',image:''},
        {id:id(),enabled:true,kind:'grid',text:'One square in your decoder has been filled.',value:'',image:''},
        {id:id(),enabled:true,kind:demo ? 'keyword-answer' : 'text',text:demo ? '' : 'Read the grid from the opposite end to find each partner.',value:'',image:''}
      ],
      audio:{ambience:'',click:'',paper:'',success:'',failure:'',volume:0.65},
      completion:{title:'Case cracked!',message:'You deciphered the secret message.',image:'',animation:true,reveal:true,continue:false,continueLabel:'Continue',url:'',restart:true},
      templates:[]
    };
  }

  const media = {
    image:/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/,
    audio:/^data:audio\/(?:mpeg|wav|ogg);base64,[A-Za-z0-9+/=]+$/,
    font:/^data:font\/(?:ttf|otf|woff2?);base64,[A-Za-z0-9+/=]+$/
  };
  function data(value, kind) { return typeof value === 'string' && media[kind].test(value) ? value : ''; }
  function shape(defaults, source) {
    if (!source || typeof source !== 'object') return clone(defaults);
    return Object.fromEntries(Object.entries(defaults).map(([key, value]) => [
      key,
      Array.isArray(value) ? clone(value) :
        typeof value === 'object' ? shape(value, source[key]) :
          typeof source[key] === typeof value && (typeof value !== 'number' || Number.isFinite(source[key])) ? source[key] : value
    ]));
  }
  function fontsFrom(source) {
    if (!Array.isArray(source)) return [];
    const fonts = source.map(item => shape({id:id(),name:'Custom font',src:''},item))
      .filter(font => /^[a-zA-Z0-9-]+$/.test(font.id) && data(font.src,'font'));
    return [...new Map(fonts.map(font => [font.id,font])).values()];
  }
  const bound = (n,min,max) => Math.min(max, Math.max(min,n));
  function safeDesign(source) {
    const defaults = fresh().design;
    const result = shape(defaults,source);
    const color = (value, fallback) => /^#[0-9a-f]{6}$/i.test(value) ? value : fallback;
    for (const key of ['ink','paper','accent','backgroundColor']) result[key] = color(result[key],defaults[key]);
    for (const key of ['border','background']) result.grid[key] = color(result.grid[key],defaults.grid[key]);
    for (const [role, style] of Object.entries(result.type)) style.color = color(style.color,defaults.type[role].color);
    result.background = data(result.background,'image');
    result.opacity = bound(result.opacity,0,1);
    result.fonts = fontsFrom(source?.fonts);
    const knownFonts = new Set([...families,...result.fonts.map(font => fontFamily(font))]);
    for (const style of Object.values(result.type)) if (!knownFonts.has(style.family)) style.family = 'Georgia';
    if (Array.isArray(source?.layers)) {
      result.layers = source.layers.filter(item => ['title','instructions','letter','decoder','decoration'].includes(item?.kind))
        .map(item => {
          const result = shape(layer(item.kind,'Layer',0,0,20,20),item);
          if (!/^[a-zA-Z0-9-]+$/.test(result.id)) result.id = id();
          result.opacity = bound(result.opacity,0,1);
          result.src = data(result.src,'image');
          return result;
        });
      for (const base of layout()) {
        const first = result.layers.find(item => item.kind === base.kind);
        result.layers = result.layers.filter(item => item.kind !== base.kind || item === first);
        if (!first) result.layers.push(base);
      }
      const ids = new Set();
      for (const layer of result.layers) {
        if (ids.has(layer.id)) layer.id = id();
        ids.add(layer.id);
      }
    }
    return result;
  }
  function templateFrom(item, keepId = false) {
    if (item?.version !== version || item.kind !== 'keyword-cipher-template' || !item.design) throw new Error('Unsupported template format.');
    return {version,kind:'keyword-cipher-template',id:keepId && typeof item.id === 'string' && /^[a-zA-Z0-9-]+$/.test(item.id) ? item.id : id(),
      name:typeof item.name === 'string' && item.name ? item.name : 'Imported template',design:safeDesign(item.design)};
  }
  function read(source) {
    if (source?.version !== version || !source.cipher || !source.design) throw new Error('Unsupported project format.');
    const result = shape(fresh(),source);
    result.design = safeDesign(source.design);
    result.templates = Array.isArray(source.templates) ? source.templates.filter(t => t?.version === version && t.kind === 'keyword-cipher-template' && t.design).map(item => templateFrom(item, true)) : [];
    result.cipher.columns = Math.round(bound(result.cipher.columns,0,144));
    result.cipher.rows = Math.round(bound(result.cipher.rows,0,144));
    if (!Object.hasOwn(modes,result.play.mode)) result.play.mode = 'detective';
    if (!['manual','top','full'].includes(source.play?.gridCompletion)) {
      result.play.gridCompletion = source.play?.autoGrid === true ? 'full' :
        source.play?.completeGridOnKeyword === true ? 'top' : 'manual';
    }
    const cipher = Cipher.build(result.cipher);
    result.hints = Array.isArray(source.hints) ? source.hints.map(item => {
      const hint = shape({id:id(),enabled:true,kind:'text',text:'',value:'',image:''},item);
      if (hint.kind === 'letter') {
        hint.kind = 'plaintext-letter';
        hint.value = cipher.mapping.get(cipher.normalize(hint.value.trim())) || hint.value;
      }
      hint.image = data(hint.image,'image');
      return hint;
    }) : result.hints;
    result.completion.image = data(result.completion.image,'image');
    for (const key of ['ambience','click','paper','success','failure']) result.audio[key] = data(result.audio[key],'audio');
    result.audio.volume = bound(result.audio.volume,0,1);
    return result;
  }
  const fontFamily = font => 'InkyFont-' + font.id;
  function fontCSS(fonts) {
    return fontsFrom(fonts).map(font => '@font-face{font-family:"'+fontFamily(font)+'";src:url("'+font.src+'");font-display:swap}').join('\n');
  }
  const types = {
    png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',webp:'image/webp',
    ttf:'font/ttf',otf:'font/otf',woff:'font/woff',woff2:'font/woff2',
    mp3:'audio/mpeg',wav:'audio/wav',ogg:'audio/ogg'
  };
  async function fileData(file, kind) {
    const type = types[file.name.split('.').pop().toLowerCase()];
    if (!type?.startsWith(kind+'/')) throw new Error('Choose a supported '+kind+' file.');
    const encoded = await new Promise((resolve,reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error('The file could not be read.'));
      reader.readAsDataURL(new Blob([file],{type}));
    });
    if (!data(encoded,kind)) throw new Error('The file is empty or invalid.');
    if (kind === 'image') {
      const image = new Image();
      image.src = encoded;
      try { await image.decode(); } catch { throw new Error('The browser could not decode this image.'); }
    }
    if (kind === 'font') {
      try { await new FontFace('UploadCheck','url("'+encoded+'")').load(); } catch { throw new Error('The browser could not load this font.'); }
    }
    return encoded;
  }
  return {version,clone,id,fresh,layer,layout,themes,theme,modes,families,roles,read,templateFrom,fontsFrom,fontFamily,fontCSS,fileData};
})();
