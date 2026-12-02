function mountRather(host, project, start) {
  const {settings, cards} = project;
  const make = (tag, text, className) => {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    if (className) node.className = className;
    return node;
  };
  const button = (text, action, className) => {
    const node = make('button', text, className);
    node.type = 'button';
    node.addEventListener('click', action);
    return node;
  };
  const game = make('section', '', 'rather-game');
  game.dataset.theme = settings.theme;
  game.dataset.font = settings.font;

  const header = make('header', '', 'rather-header');
  header.append(make('h1', settings.title || 'Would You Rather?'));
  if (settings.subtitle) header.append(make('p', settings.subtitle));
  const stage = make('div', '', 'rather-stage');
  game.append(stage);
  host.replaceChildren(game);
  function refreshDesign() {
    game.removeAttribute('style');
    delete game.dataset.custom;
    delete game.dataset.arrangement;
    delete game.dataset.progress;
    if (project.design) applyRatherDesign(game, project.design);
    if (project.design?.layout.header === false) header.remove();
    else if (!header.isConnected) game.prepend(header);
    const navigation = stage.querySelector('nav');
    if (navigation) {
      if (project.design?.buttons.placement === 'top') stage.querySelector('.rather-choices').before(navigation);
      else stage.append(navigation);
    }
  }
  refreshDesign();
  if (!cards.length) {
    stage.append(make('p', 'Add a dilemma to preview the game.'));
    return refreshDesign;
  }

  let order, index;
  function reset() {
    order = cards.map((_, i) => i);
    if (settings.shuffle) {
      for (let i = order.length - 1; i > 0; i--) {
        const pick = Math.floor(Math.random() * (i + 1));
        [order[i], order[pick]] = [order[pick], order[i]];
      }
    }
    index = 0;
  }

  function draw(focusHeading = false) {
    const card = cards[order[index]];
    const title = make('h2', card.title.trim() ? card.title : 'Choose a dilemma');
    title.tabIndex = -1;
    const options = make('div', '', 'rather-choices');
    const choices = [card.a, card.b].map((text, i) => {
      const letter = i === 0 ? 'A' : 'B';
      const choice = button('', () => {
        for (const item of choices) item.setAttribute('aria-pressed', String(item === choice));
      }, 'rather-choice');
      choice.setAttribute('aria-pressed', 'false');
      choice.setAttribute('aria-label', 'Choice ' + letter + ': ' + text);
      choice.append(make('span', letter, 'rather-letter'), make('span', text || 'Choice ' + letter));
      return choice;
    });
    options.append(...choices);
    const tools = make('div', '', 'rather-tools');
    const panels = make('div', '', 'rather-panels');
    function disclosure(name, caption, content, open) {
      const panel = make('section', '', 'rather-disclosure');
      panel.id = 'rather-' + name.toLowerCase().replaceAll(' ', '-');
      panel.hidden = !open;
      panel.append(make('h3', caption), content);
      const toggle = button('', () => {
        panel.hidden = !panel.hidden;
        sync();
      });
      toggle.setAttribute('aria-controls', panel.id);
      function sync() {
        toggle.textContent = (panel.hidden ? 'Reveal ' : 'Hide ') + name;
        toggle.setAttribute('aria-expanded', String(!panel.hidden));
      }
      sync();
      tools.append(toggle);
      panels.append(panel);
    }
    const list = make('ul');
    for (const expression of card.expressions.filter(value => value.trim())) list.append(make('li', expression));
    disclosure('Expressions', 'You must use', list, settings.showExpressions);
    if (card.bonus.trim()) disclosure('Bonus Challenge', 'Bonus challenge', make('p', card.bonus), settings.showBonus);

    const navigation = make('nav', '', 'rather-navigation');
    navigation.setAttribute('aria-label', 'Game navigation');
    const go = target => { index = target; draw(true); };
    const previous = button('Previous', () => go(index - 1));
    const next = button('Next', () => go(index + 1));
    previous.disabled = index === 0;
    next.disabled = index === order.length - 1;
    navigation.append(previous, next);
    if (settings.randomCard) {
      const random = button('Random Card', () => {
        const pick = Math.floor(Math.random() * (order.length - 1));
        go(pick >= index ? pick + 1 : pick);
      });
      random.disabled = order.length < 2;
      navigation.append(random);
    }
    navigation.append(button('Restart Game', () => { reset(); draw(true); }));
    const count = make('p', 'Card ' + (index + 1) + ' of ' + order.length, 'rather-count');
    const above = project.design?.buttons.placement === 'top';
    stage.replaceChildren(...(settings.cardNumbers ? [count] : []), title, ...(above ? [navigation] : []),
      options, tools, panels, ...(above ? [] : [navigation]));
    if (focusHeading) title.focus();
  }

  reset();
  if (order.includes(start)) index = order.indexOf(start);
  draw();
  return refreshDesign;
}

const ratherCSS = `
.rather-game{--bg:#17111f;--lift:#2a1b33;--surface:#281f31;--gold:#ffda91;--ink:#fff8eb;--soft:#e1d1e6;--a:#542637;--b:#173f49;--a-line:#df91a7;--b-line:#82c7cb;
  box-sizing:border-box;min-height:100dvh;padding:clamp(16px,4vw,38px);color:var(--ink);background:radial-gradient(ellipse at top,var(--lift),var(--bg) 65%);font:1rem/1.5 system-ui,sans-serif;overflow-wrap:anywhere;color-scheme:dark}
.rather-game[data-theme=midnight]{--bg:#101827;--lift:#293e65;--surface:#24324a;--a:#4b3558;--b:#164348;--a-line:#d8abe7;--b-line:#9be1d8}
.rather-game[data-theme=velvet]{--bg:#25151a;--lift:#482932;--surface:#3d2530;--a:#673944;--b:#344332;--a-line:#f0a4a9;--b-line:#aacda0}
.rather-game[data-font=editorial] :is(h1,h2,h3),.rather-game[data-font=classic]{font-family:Georgia,'Times New Roman',serif}
.rather-game *{box-sizing:border-box}
.rather-game [hidden]{display:none}
.rather-header,.rather-stage{max-width:980px;margin-inline:auto}
.rather-header{border-bottom:1px solid #ffda914d;padding-bottom:clamp(10px,2vw,19px);margin-bottom:clamp(10px,2vw,19px)}
.rather-header h1,.rather-stage h2,.rather-disclosure h3{margin:0;line-height:1.14}
.rather-header h1{color:var(--gold);font-size:clamp(1.6rem,4.5vw,3rem)}
.rather-header p,.rather-count{color:var(--soft);margin:.35rem 0 0}
.rather-count{font-size:.85rem;margin:0 0 .3rem}
.rather-stage h2{font-size:clamp(1.4rem,3.8vw,2.6rem);margin-bottom:.8rem}
.rather-choices,.rather-panels{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
.rather-game button{font:inherit;color:inherit;cursor:pointer}
.rather-choice{display:flex;align-items:flex-start;gap:.7rem;min-height:5.2rem;min-width:0;text-align:left;white-space:pre-wrap;border:1px solid var(--a-line);border-radius:14px;background:var(--a);padding:clamp(12px,2.6vw,21px);font-size:clamp(1rem,2.4vw,1.28rem)!important;transition:box-shadow .15s,background-color .15s}
.rather-choice span:last-child{min-width:0;overflow-wrap:anywhere}
.rather-choice:nth-child(2){border-color:var(--b-line);background:var(--b)}
.rather-letter{display:grid;place-items:center;flex:none;width:1.8em;height:1.8em;border-radius:50%;color:#241527;background:var(--a-line);font-weight:bold}
.rather-choice:nth-child(2) .rather-letter{background:var(--b-line)}
.rather-choice[aria-pressed=true]{border-color:var(--gold);box-shadow:inset 0 0 0 2px var(--gold)}
.rather-choice[aria-pressed=true] .rather-letter{background:var(--gold)}
.rather-tools,.rather-navigation{display:flex;flex-wrap:wrap;gap:8px;margin-top:14px}
.rather-tools button,.rather-navigation button{min-height:44px;border:1px solid #ffda9164;border-radius:8px;background:var(--surface);padding:.45rem .9rem}
.rather-tools button:hover,.rather-navigation button:hover{border-color:var(--gold)}
.rather-game button:disabled{opacity:.48;cursor:default}
.rather-game :focus-visible{outline:3px solid var(--gold);outline-offset:3px}
.rather-disclosure{padding:14px 16px;border-radius:12px;margin-top:12px;background:var(--surface);border-top:2px solid var(--gold)}
.rather-disclosure h3{color:var(--gold)}
.rather-disclosure p,.rather-disclosure li,.rather-header p,.rather-stage h2{white-space:pre-wrap}
.rather-disclosure p,.rather-disclosure ul{margin:.45rem 0 0}
.rather-disclosure ul{padding-inline-start:1.25rem}
@media(max-width:480px){.rather-choices,.rather-panels{grid-template-columns:minmax(0,1fr)}.rather-choice{min-height:0}}
@media(prefers-reduced-motion:reduce){.rather-game *{transition:none!important}}
`;

function applyRatherDesign(game, design) {
  const fonts = {
    modern:'system-ui, sans-serif', serif:'Georgia, Times New Roman, serif',
    typewriter:'Courier New, monospace', comic:'Comic Sans MS, Chalkboard SE, system-ui, sans-serif',
    storybook:'Palatino, Book Antiqua, Georgia, serif', editorial:'Baskerville, Georgia, serif'
  };
  const {background, layout, buttons} = design;
  const style = game.style;
  const set = (name, value) => style.setProperty('--rather-' + name, value);
  const px = number => number + 'px';
  const asset = value => value ? 'url("' + value + '")' : 'none';
  game.dataset.custom = '';
  game.dataset.arrangement = layout.arrangement;
  game.dataset.progress = buttons.progress;
  const compact = layout.density === 'compact';
  set('base', background.color);
  set('atmosphere', background.mode === 'gradient' ? 'linear-gradient(145deg,' + background.second + ',' + background.color + ')' : background.color);
  set('page-image', asset(background.image));
  set('container-image', asset(background.container));
  set('image-fit', background.fit === 'stretch' ? '100% 100%' : background.fit);
  set('image-position', background.position);
  set('overlay', 'color-mix(in srgb,' + background.overlay + ' ' + background.opacity + '%, transparent)');
  set('blur', px(background.blur));
  set('width', px(layout.width));
  set('padding', px(layout.padding * (compact ? .65 : 1)));
  set('gap', px(layout.spacing * (compact ? .75 : 1)));
  set('header-align', layout.alignment);

  for (const [key, id] of Object.entries({title:'title',dilemma:'dilemma',choice:'choice',expressions:'expressions',bonus:'bonus',buttonType:'controls'})) {
    const type = design[key];
    set(id + '-font', fonts[type.family]);
    set(id + '-size', 'clamp(' + px(Math.min(type.size, 16)) + ', calc(' + px(type.size * .68) + ' + 1.8vw), ' + px(type.size) + ')');
    set(id + '-weight', type.weight);
    set(id + '-ink', type.text);
    set(id + '-line', type.line);
    set(id + '-align', type.align);
  }
  for (const [key, id] of Object.entries({a:'a',b:'b',expressionPanel:'expressions',bonusPanel:'bonus',buttons:'controls'})) {
    const item = design[key === 'b' && design.links.cards ? 'a' : key];
    const alpha = colour => 'color-mix(in srgb,' + colour + ' ' + (item.opacity ?? 100) + '%, transparent)';
    set(id + '-surface',alpha(item.color));
    set(id + '-image',asset(item.image));
    set(id + '-border',item.border);
    set(id + '-thickness',px(item.thickness));
    set(id + '-radius',px(item.radius));
    set(id + '-pad',px(item.padding * (compact ? .75 : 1)));
    if (item.useText) set(id + '-local-ink',item.text);
    if (key === 'a' || key === 'b') {
      set(id + '-alpha',item.opacity / 100);
      set(id + '-gradient',item.gradient ? 'linear-gradient(155deg,' + alpha(item.second) + ',transparent)' : 'none');
      set(id + '-shadow',item.shadow ? '0 5px ' + px(item.shadow) + ' #0007' : 'none');
      set(id + '-hover', 'color-mix(in srgb,' + item.hover + ' ' + item.hoverAmount + '%, transparent)');
      set(id + '-selected',alpha(item.selected));
      set(id + '-selected-border',item.selectedBorder);
    }
  }
  set('controls-border-style',buttons.borderStyle);
  set('controls-hover',buttons.hover);
  set('progress-ink',buttons.progressText);
  set('progress-bg',buttons.progressBg);
  set('nav-align', {left:'start',center:'center',right:'end'}[buttons.justify]);
}

const ratherDesignCSS = `
.rather-game[data-custom]{isolation:isolate;position:relative;background:var(--rather-atmosphere);padding:clamp(8px,4vw,var(--rather-padding));color:var(--rather-dilemma-ink)}
.rather-game[data-custom]::before,.rather-game[data-custom]::after{content:'';position:absolute;inset:0;z-index:-1;pointer-events:none;border-radius:inherit}
.rather-game[data-custom]::before{background:var(--rather-page-image) var(--rather-image-position)/var(--rather-image-fit) no-repeat;filter:blur(var(--rather-blur));clip-path:inset(0)}
.rather-game[data-custom]::after{background:var(--rather-overlay)}
.rather-game[data-custom] :is(.rather-header,.rather-stage){max-width:var(--rather-width)}
.rather-game[data-custom] .rather-header{text-align:var(--rather-header-align);border-color:var(--rather-title-ink)}
.rather-game[data-custom] .rather-header p{color:var(--rather-dilemma-ink)}
.rather-game[data-custom] .rather-stage{background:var(--rather-container-image) center/cover no-repeat;border-radius:14px;min-width:0}
.rather-game[data-custom] .rather-header h1{font:var(--rather-title-weight) var(--rather-title-size)/var(--rather-title-line) var(--rather-title-font);color:var(--rather-title-ink);text-align:var(--rather-title-align)}
.rather-game[data-custom] .rather-stage h2{font:var(--rather-dilemma-weight) var(--rather-dilemma-size)/var(--rather-dilemma-line) var(--rather-dilemma-font);color:var(--rather-dilemma-ink);text-align:var(--rather-dilemma-align)}
.rather-game[data-custom] :is(.rather-choices,.rather-panels){gap:var(--rather-gap)}
.rather-game[data-arrangement=stack] .rather-choices{grid-template-columns:minmax(0,1fr)}
.rather-game[data-custom] .rather-choice{
  --surface:var(--rather-a-surface);--picture:var(--rather-a-image);--border:var(--rather-a-border);--thickness:var(--rather-a-thickness);
  --radius:var(--rather-a-radius);--pad:var(--rather-a-pad);--local-ink:var(--rather-a-local-ink,var(--rather-choice-ink));
  --alpha:var(--rather-a-alpha);--gradient:var(--rather-a-gradient);--shadow:var(--rather-a-shadow);--hover:var(--rather-a-hover);
  --selected:var(--rather-a-selected);--selected-border:var(--rather-a-selected-border);
  position:relative;isolation:isolate;min-height:44px;background:none;color:var(--local-ink);border:var(--thickness) solid var(--border);
  border-radius:var(--radius);padding:var(--pad);box-shadow:var(--shadow);
  font:var(--rather-choice-weight) var(--rather-choice-size)/var(--rather-choice-line) var(--rather-choice-font)!important;text-align:var(--rather-choice-align)}
.rather-game[data-custom] .rather-choice:nth-child(2){
  --surface:var(--rather-b-surface);--picture:var(--rather-b-image);--border:var(--rather-b-border);--thickness:var(--rather-b-thickness);
  --radius:var(--rather-b-radius);--pad:var(--rather-b-pad);--local-ink:var(--rather-b-local-ink,var(--rather-choice-ink));
  --alpha:var(--rather-b-alpha);--gradient:var(--rather-b-gradient);--shadow:var(--rather-b-shadow);--hover:var(--rather-b-hover);
  --selected:var(--rather-b-selected);--selected-border:var(--rather-b-selected-border)}
.rather-game[data-custom] .rather-choice span:last-child{flex:1}
.rather-game[data-custom] .rather-choice::before,.rather-game[data-custom] .rather-choice::after{content:'';position:absolute;inset:0;z-index:-1;pointer-events:none;border-radius:inherit}
.rather-game[data-custom] .rather-choice::before{background:var(--surface)}
.rather-game[data-custom] .rather-choice::after{background:var(--gradient),var(--picture) center/cover no-repeat;opacity:var(--alpha)}
.rather-game[data-custom] .rather-choice:hover::after{background:linear-gradient(var(--hover),var(--hover)),var(--gradient),var(--picture) center/cover no-repeat}
.rather-game[data-custom] .rather-choice[aria-pressed=true]{border-color:var(--selected-border);outline:2px solid var(--selected-border);outline-offset:-2px;box-shadow:var(--shadow)}
.rather-game[data-custom] .rather-choice[aria-pressed=true]::before{background:var(--selected);z-index:0}
.rather-game[data-custom] .rather-choice[aria-pressed=true] span{position:relative}
.rather-game[data-custom] .rather-choice:focus-visible{outline:3px solid #258fea;outline-offset:3px}
.rather-game[data-custom] .rather-letter{background:var(--border);color:#110d19}
.rather-game[data-custom] #rather-expressions{
  --panel-font:var(--rather-expressions-font);--panel-size:var(--rather-expressions-size);--panel-weight:var(--rather-expressions-weight);
  --panel-line:var(--rather-expressions-line);--panel-align:var(--rather-expressions-align);
  --panel-ink:var(--rather-expressions-local-ink,var(--rather-expressions-ink));--panel-surface:var(--rather-expressions-surface);
  --panel-image:var(--rather-expressions-image);--panel-border:var(--rather-expressions-border);--panel-thickness:var(--rather-expressions-thickness);
  --panel-radius:var(--rather-expressions-radius);--panel-pad:var(--rather-expressions-pad)}
.rather-game[data-custom] #rather-bonus-challenge{
  --panel-font:var(--rather-bonus-font);--panel-size:var(--rather-bonus-size);--panel-weight:var(--rather-bonus-weight);
  --panel-line:var(--rather-bonus-line);--panel-align:var(--rather-bonus-align);
  --panel-ink:var(--rather-bonus-local-ink,var(--rather-bonus-ink));--panel-surface:var(--rather-bonus-surface);
  --panel-image:var(--rather-bonus-image);--panel-border:var(--rather-bonus-border);--panel-thickness:var(--rather-bonus-thickness);
  --panel-radius:var(--rather-bonus-radius);--panel-pad:var(--rather-bonus-pad)}
.rather-game[data-custom] .rather-disclosure{font:var(--panel-weight) var(--panel-size)/var(--panel-line) var(--panel-font);text-align:var(--panel-align);color:var(--panel-ink);
  background:var(--panel-image) center/cover no-repeat var(--panel-surface);border:var(--panel-thickness) solid var(--panel-border);border-radius:var(--panel-radius);padding:var(--panel-pad)}
.rather-game[data-custom] .rather-disclosure h3{color:inherit;font:inherit;font-weight:700}
.rather-game[data-custom] :is(.rather-tools,.rather-navigation) button{
  color:var(--rather-controls-local-ink,var(--rather-controls-ink));font:var(--rather-controls-weight) var(--rather-controls-size)/var(--rather-controls-line) var(--rather-controls-font);
  text-align:var(--rather-controls-align);background:var(--rather-controls-image) center/cover no-repeat var(--rather-controls-surface);
  border:var(--rather-controls-thickness) var(--rather-controls-border-style) var(--rather-controls-border);border-radius:var(--rather-controls-radius);padding:var(--rather-controls-pad);
  max-inline-size:100%;overflow-wrap:anywhere}
.rather-game[data-custom] :is(.rather-tools,.rather-navigation) button:hover{background-color:var(--rather-controls-hover)}
.rather-game[data-custom] .rather-navigation{justify-content:var(--rather-nav-align);margin-block:var(--rather-gap)}
.rather-game[data-custom] .rather-tools{margin-top:var(--rather-gap)}
.rather-game[data-custom] .rather-count{color:var(--rather-progress-ink)}
.rather-game[data-progress=badge] .rather-count{background:var(--rather-progress-bg);padding:.2rem .6rem;border-radius:999px;width:fit-content}
`;
