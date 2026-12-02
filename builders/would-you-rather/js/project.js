const RatherProject = (() => {
  const themes = ['theatre', 'midnight', 'velvet'];
  const fonts = ['editorial', 'modern', 'classic'];
  const blank = () => ({title:'', a:'', b:'', expressions:[], bonus:''});
  const fields = ['title', 'a', 'b', 'expressions', 'bonus'];
  const defaults = {title:'Would You Rather?', subtitle:'', theme:'theatre', font:'editorial',
    shuffle:false, randomCard:false, showExpressions:false, showBonus:false, cardNumbers:true};
  const examples = [
    ['The Hotel from Hell', 'Pay $800 for a hotel room that smells of boiled cabbage.', 'Spend the night in your car outside a five-star hotel.', ['for an exorbitant price', 'masquerading as the Ritz'], 'Write a brutally honest one-sentence review of your accommodation.'],
    ['The Social Disaster', 'Accidentally insult your boss.', 'Deliver a speech at the wrong wedding.', ['feel a right arse', 'break the ice'], 'Explain how you would recover.'],
    ['The Wedding Cake Crime', 'Reveal that you dropped the wedding cake.', 'Serve the surviving half and pretend it was always that shape.', ['come clean', 'make the best of it'], 'Give a toast that distracts everyone from the cake.'],
    ['The Reception Desk Scandal', 'Admit that you booked the right hotel in the wrong city.', 'Ask a stranger to share their hotel room.', ['a mix-up', 'put someone on the spot'], 'Explain the booking error in your most professional voice.'],
    ["Grandma's Dinner", 'Ask for seconds of a dish you dislike.', 'Tell Grandma you would rather cook dinner yourself.', ['put on a brave face', 'take offence'], 'Decline a second helping as politely as you can.'],
    ['The Fashion Fraud', 'Wear a counterfeit designer jacket to an awards dinner.', 'Wear your oldest jumper and explain why.', ['a cheap imitation', 'dress to impress'], 'Describe the jumper as if you were selling it on a runway.'],
    ['The Family Reunion', 'Get stuck discussing a cousin’s stamp collection.', 'Give a speech about relatives you barely remember.', ['make small talk', 'draw a blank'], 'Invent an opening line for the speech.'],
    ['The Suspicious Return', 'Return a coat with a mysterious stain.', 'Keep it and insist the stain is part of the design.', ['ask for a refund', 'get away with it'], 'Role-play the first two lines of the shop conversation.'],
    ['The Party Disaster', 'Host a party where nobody comes.', 'Host a party where everyone brings an uninvited guest.', ['show up', 'get out of hand'], 'Leave a short voice message asking a friend for help.'],
    ['The Terrible Portrait', 'Hang a terrible portrait of yourself where everyone can see it.', 'Tell the artist you would prefer a painting of your dog.', ['a striking resemblance', 'spare someone’s feelings'], 'Review the portrait in one carefully worded sentence.'],
    ['The Family Secret', 'Admit you have been buying the famous family pie from a shop.', 'Spend the entire weekend learning to make it.', ['let the secret slip', 'keep up appearances'], 'Explain the secret without mentioning pie.'],
    ['The Worst Apology', 'Apologize in a song in front of the whole class.', 'Write an apology that someone else reads out loud.', ['make amends', 'swallow your pride'], 'Deliver your apology in ten words or fewer.']
  ];
  const example = () => ({version:1, settings:{...defaults, subtitle:'Terrible Decisions Edition · Demonstration deck'},
    cards:examples.map(([title, a, b, expressions, bonus]) => ({title, a, b, expressions:[...expressions], bonus}))});
  const validateCard = card => [
    ...(!card.a.trim() ? ['Choice A is required.'] : []),
    ...(!card.b.trim() ? ['Choice B is required.'] : []),
    ...(!card.expressions.some(item => item.trim()) ? ['Add at least one expression.'] : [])
  ];
  function validate(project) {
    return [
      ...(!project.settings.title.trim() ? ['Enter a game title.'] : []),
      ...(!project.cards.length ? ['Add at least one card.'] : []),
      ...project.cards.flatMap((card, i) => validateCard(card).map(error => 'Card ' + (i + 1) + ' · ' + error))
    ];
  }
  function read(raw) {
    const {settings, cards} = raw || {};
    if (raw?.version !== 1 || !settings || !Array.isArray(cards))
      throw new Error('Choose a Would You Rather? project JSON file.');
    for (const [key, value] of Object.entries(defaults)) {
      if (typeof settings[key] !== typeof value) throw new Error('Invalid setting: ' + key);
    }
    if (!themes.includes(settings.theme) || !fonts.includes(settings.font)) throw new Error('Unknown theme or font preset.');
    return {version:1, ...(raw.design == null ? {} : {design:RatherDesign.read(raw.design)}), settings:Object.fromEntries(Object.keys(defaults).map(key => [key, settings[key]])), cards:cards.map((card, i) => {
      if (!card || fields.some(key => key === 'expressions' ? !Array.isArray(card[key]) ||
        card[key].some(value => typeof value !== 'string') : typeof card[key] !== 'string'))
        throw new Error('Invalid card ' + (i + 1) + '.');
      return Object.fromEntries(fields.map(key => [key, card[key]]));
    })};
  }

  // Keep escapes intact until both delimiter levels have been parsed.
  function split(value, delimiter) {
    const parts = [''];
    for (let i = 0; i < value.length; i++) {
      const char = value[i];
      if (char === '\\' && /[\\|;n]/.test(value[i + 1] || '')) parts[parts.length - 1] += char + value[++i];
      else if (char === delimiter) parts.push('');
      else parts[parts.length - 1] += char;
    }
    return parts;
  }
  const decode = value => value.trim().replace(/\\([\\|;n])/g, (_, char) => char === 'n' ? '\n' : char);
  const expressions = value => split(value, ';').map(decode).filter(item => item.trim());
  function parse(text) {
    const lines = text.replace(/^\uFEFF/, '').split(/\r\n?|\n/);
    const cards = [], errors = [];
    const error = (line, message) => errors.push('Line ' + line + ' · ' + message);
    const add = (line, raw) => {
      const card = Object.fromEntries(fields.map(key => [key, key === 'expressions' ? expressions(raw[key]) : decode(raw[key])]));
      for (const problem of validateCard(card)) error(line, problem);
      cards.push(card);
    };
    const box = /^BOX\s+\d+\s*:\s*(.*)$/i;
    const first = lines.find(line => line.trim()) || '';
    if (split(first, '|').length !== 5 && lines.some(line => box.test(line.trim()))) {
      const tags = {'A':'a', 'B':'b', 'YOU MUST USE':'expressions', 'BONUS':'bonus', 'CHALLENGE':'bonus'};
      let current, start, last;
      lines.forEach((source, i) => {
        const line = source.trim();
        if (!line) return;
        const heading = box.exec(line);
        const field = /^(A|B|YOU MUST USE|BONUS|CHALLENGE)\s*:\s*(.*)$/i.exec(line);
        if (heading) {
          if (current) add(start, {...blank(), expressions:'', ...current});
          current = {title:heading[1]};
          start = i + 1;
          last = null;
        } else if (!current) error(i + 1, 'Start each card with BOX and a number.');
        else if (field) {
          last = tags[field[1].toUpperCase()];
          if (Object.hasOwn(current, last)) error(i + 1, 'Repeated ' + field[1] + ' field.');
          else current[last] = field[2];
        } else if (last && /^\s/.test(source)) current[last] += '\n' + line;
        else error(i + 1, 'Expected A:, B:, YOU MUST USE:, BONUS:, or CHALLENGE:.');
      });
      if (current) add(start, {...blank(), expressions:'', ...current});
    } else {
      lines.forEach((line, i) => {
        if (!line.trim()) return;
        const values = split(line, '|');
        if (values.length !== 5) error(i + 1, 'Expected five fields separated by |. Leave optional fields blank.');
        else add(i + 1, Object.fromEntries(fields.map((key, j) => [key, values[j]])));
      });
    }
    if (!cards.length && !errors.length) errors.push('Enter at least one card.');
    return {cards, errors};
  }
  const encode = value => value.replace(/[\\|;\r\n]/g, char => char === '\r' ? '' : '\\' + (char === '\n' ? 'n' : char));
  const toText = cards => cards.map(card => fields.map(key => key === 'expressions' ?
    card[key].map(encode).join('; ') : encode(card[key])).join(' | ')).join('\n');
  return {blank, example, read, validate, parse, toText};
})();
