const RatherDesign = (() => {
  const color = (label, value) => ({label, value, type:'color'});
  const range = (label, value, min, max, step = 1) => ({label, value, type:'range', min, max, step});
  const toggle = (label, value = false) => ({label, value, type:'checkbox'});
  const select = (label, value, choices) => ({label, value, choices});
  const image = label => ({label, value:'', type:'image'});
  const families = {modern:'Modern Sans', serif:'Classic Serif', typewriter:'Typewriter', comic:'Comic', storybook:'Storybook', editorial:'Elegant Editorial'};
  const align = {left:'Left',center:'Centre',right:'Right'};
  const surface = (value, ink = '#fff8eb', border = '#ffda91', padding = 16) => ({
    color:color('Background colour',value), image:image('Background image'), text:color('Text colour',ink), useText:toggle('Override typography colour'),
    border:color('Border colour',border), thickness:range('Border thickness',1,0,8), radius:range('Corner radius',14,0,40),
    padding:range('Padding',padding,4,36)
  });
  const choice = (value, border) => ({
    ...surface(value,'#fff8eb',border,20), opacity:range('Background opacity',100,0,100), gradient:toggle('Use a gradient'),
    second:color('Second gradient colour', '#30223c'), shadow:range('Shadow intensity',0,0,30),
    hover:color('Hover colour','#ffffff'), hoverAmount:range('Hover tint',10,0,50),
    selected:color('Selected colour',value), selectedBorder:color('Selected border','#ffda91')
  });
  const type = (family, size, weight, text, line) => ({
    family:select('Font family',family,families), size:range('Font size',size,12,62),
    weight:select('Font weight',weight,{'400':'Normal','500':'Medium','600':'Semibold','700':'Bold','900':'Heavy'}),
    text:color('Text colour',text), line:range('Line height',line,1,2,.05), align:select('Text alignment','left',align)
  });
  const schema = {
    background:{
      mode:select('Background style','gradient',{solid:'Solid colour',gradient:'Two-colour gradient'}),
      color:color('Background colour','#17111f'), second:color('Second gradient colour','#2a1b33'), image:image('Page background image'),
      fit:select('Image fit','cover',{cover:'Cover',contain:'Contain',stretch:'Stretch'}),
      position:select('Image position','center',{center:'Centre',top:'Top',bottom:'Bottom',left:'Left',right:'Right','top left':'Top left','top right':'Top right','bottom left':'Bottom left','bottom right':'Bottom right'}),
      overlay:color('Overlay colour','#17111f'), opacity:range('Overlay opacity',0,0,100), blur:range('Background blur',0,0,20),
      container:image('Main game container image')
    },
    a:choice('#542637','#df91a7'), b:choice('#173f49','#82c7cb'),
    title:type('editorial',46,'700','#ffda91',1.15), dilemma:type('editorial',38,'700','#fff8eb',1.2),
    choice:type('modern',21,'400','#fff8eb',1.45), expressions:type('modern',17,'400','#fff8eb',1.5),
    bonus:type('modern',17,'400','#fff8eb',1.5), buttonType:type('modern',16,'600','#fff8eb',1.4),
    expressionPanel:surface('#281f31'), bonusPanel:surface('#281f31'),
    buttons:{...surface('#281f31','#fff8eb','#aa9165',10), hover:color('Hover colour','#4a3655'),
      borderStyle:select('Border style','solid',{solid:'Solid',dashed:'Dashed',dotted:'Dotted',none:'None'}),
      placement:select('Navigation position','bottom',{bottom:'Below the card',top:'Above the card'}),
      justify:select('Navigation alignment','left',align), progressText:color('Progress text colour','#dfcce7'),
      progressBg:color('Progress badge colour','#281f31'), progress:select('Progress style','plain',{plain:'Text',badge:'Badge'})},
    layout:{ arrangement:select('Choice layout','side',{side:'Side by side',stack:'Stacked'}),
      density:select('Density','spacious',{compact:'Compact',spacious:'Spacious'}),
      width:range('Container width',980,400,1440,10), spacing:range('Card spacing',12,4,32),
      padding:range('Inner padding',24,8,48), header:toggle('Show game header',true),
      alignment:select('Header alignment','left',align)},
    links:{ cards:toggle('Link A/B Styles') }
  };
  const groups = {
    'Background':[['background','Game background']], 'Cards A/B':[['links','Linked styling'],['a','Choice A'],['b','Choice B']],
    'Typography':[['title','Game title'],['dilemma','Dilemma title'],['choice','Choice text'],['expressions','Target expressions'],['bonus','Bonus challenge'],['buttonType','Buttons and navigation']],
    'Reveal Panels':[['expressionPanel','Target Expressions Panel'],['bonusPanel','Bonus Challenge Panel']],
    'Buttons':[['buttons','Buttons and progress']], 'Layout':[['layout','Game layout']], 'Themes':[]
  };
  const presets = {
    'Midnight Mystery':['#12182c','#25304f','#542638','#273b61','#ffdb9b','#fff6e4','#262d48','editorial'],
    'Vintage Detective':['#d9c49f','#f3e6c9','#f6e8cd','#ddc8a0','#6d3d26','#322319','#f2e2c5','typewriter'],
    'Winter Wonderland':['#daebfa','#f4fbff','#ecf8ff','#cce4fa','#224d71','#172d46','#f6fbff','storybook'],
    'Woodland Christmas':['#102a23','#214234','#642c36','#215141','#ffe1a1','#fff6df','#273d34','serif'],
    'Retro Comic':['#ffdf81','#fdad8f','#ffa6bb','#93d5f1','#601c44','#22132a','#fff2ba','comic'],
    'Minimal Classroom':['#eef2f6','#ffffff','#e4effb','#e5f1e8','#22486a','#18283a','#ffffff','modern']
  };
  const defaultDesign = settings => {
    const design = Object.fromEntries(Object.entries(schema).map(([group, entries]) => [group,
      Object.fromEntries(Object.entries(entries).map(([key, spec]) => [key,spec.value]))]));
    if (settings?.theme === 'midnight') paint(design,presets['Midnight Mystery']);
    if (settings?.theme === 'velvet') paint(design,['#25151a','#482932','#673944','#344332','#ffd29d','#fff8eb','#3d2530','editorial']);
    if (settings?.font === 'modern' || settings?.font === 'classic') {
      for (const key of typographyKeys) design[key].family = settings.font === 'classic' ? 'serif' : 'modern';
    }
    return design;
  };
  const typographyKeys = ['title','dilemma','choice','expressions','bonus','buttonType'];
  function paint(d,[base,gradient,a,b,accent,ink,panel,font]) {
    Object.assign(d.background,{color:base,second:gradient,overlay:base});
    for (const [key,value] of [['a',a],['b',b],['expressionPanel',panel],['bonusPanel',panel],['buttons',panel]]) {
      Object.assign(d[key],{color:value, text:ink, border:accent});
      if (key === 'a' || key === 'b') Object.assign(d[key],{selected:value,selectedBorder:accent});
    }
    d.buttons.hover = gradient;
    d.buttons.progressText = ink;
    d.buttons.progressBg = panel;
    for (const key of typographyKeys) Object.assign(d[key],{family:font,text:key === 'title' ? accent : ink});
  }
  const preset = name => {
    const design = defaultDesign();
    paint(design,presets[name]);
    if (name === 'Retro Comic') design.a.thickness = design.b.thickness = 4;
    return design;
  };
  const validImage = value => typeof value === 'string' && /^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(value);
  function read(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('Invalid visual design.');
    const design = defaultDesign();
    for (const [group, entries] of Object.entries(schema)) {
      for (const [key, spec] of Object.entries(entries)) {
        const value = raw[group]?.[key];
        if (value === undefined) continue;
        const valid = spec.choices ? Object.hasOwn(spec.choices,value) && typeof value === 'string' :
          spec.type === 'color' ? typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value) :
          spec.type === 'image' ? value === '' || validImage(value) :
          spec.type === 'checkbox' ? typeof value === 'boolean' :
          typeof value === 'number' && Number.isFinite(value) && value >= spec.min && value <= spec.max;
        if (!valid) throw new Error('Invalid design setting: ' + spec.label);
        design[group][key] = value;
      }
    }
    return design;
  }
  return {schema,groups,presets,defaultDesign,preset,read};
})();
