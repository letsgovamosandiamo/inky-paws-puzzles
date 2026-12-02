'use strict';
const SymbolMath = (() => {
  const integer = value => /^[-+]?\d+$/.test(String(value).trim()) && Number.isSafeInteger(Number(value));
  const failure = message => { throw new Error(message); };
  function compile(tokens, ids) {
    let index = 0;
    const dependencies = new Set();
    function atom() {
      const token = tokens[index++];
      if (token === '(') {
        const node = expression();
        if (tokens[index++] !== ')') failure('Close the parenthesis.');
        return node;
      }
      if (typeof token === 'object' && token && ids.has(token.id)) {
        dependencies.add(token.id);
        return values => [BigInt(values[token.id]), 1n];
      }
      if (integer(token)) return () => [BigInt(token), 1n];
      failure('Expected a known symbol, integer or opening parenthesis.');
    }
    function product() {
      let left = atom();
      while (['×', '÷'].includes(tokens[index])) {
        const op = tokens[index++];
        const previous = left;
        const right = atom();
        left = values => {
          const [a, b] = previous(values);
          const [c, d] = right(values);
          if (op === '×') return [a * c, b * d];
          if (c === 0n) failure('Division by zero.');
          return [a * d, b * c];
        };
      }
      return left;
    }
    function expression() {
      let left = product();
      while (['+', '−'].includes(tokens[index])) {
        const op = tokens[index++];
        const previous = left;
        const right = product();
        left = values => {
          const [a, b] = previous(values);
          const [c, d] = right(values);
          return [a * d + (op === '+' ? c * b : -c * b), b * d];
        };
      }
      return left;
    }
    if (tokens.length > 100) failure('Equations support up to 100 terms and operators.');
    const evaluate = expression();
    if (index !== tokens.length) failure('Expected an operator between terms.');
    return { evaluate, dependencies: [...dependencies] };
  }

  function finalCode(project, values = Object.fromEntries(project.symbols.map(s => [s.id, s.value]))) {
    const { type, source, order, custom, zeros } = project.final;
    if (type === 'sequence') {
      if (!order.length || order.some(id => !Object.hasOwn(values, id))) failure('Choose a valid symbol sequence.');
      return order;
    }
    let code = custom.trim();
    if (source === 'symbols') {
      if (!order.length || order.some(id => !Object.hasOwn(values, id) || !integer(values[id]))) failure('Choose symbols with integer values for the code.');
      code = order.map(id => String(Number(values[id]))).join('');
    }
    if (!code) failure('Enter a final answer.');
    if (['phone', 'lock'].includes(type) && !/^\d+$/.test(code)) failure('This challenge requires digits only.');
    if (type === 'number' && !/^-?\d+$/.test(code)) failure('Enter a whole number.');
    if (type !== 'password' && !zeros && /^-?0\d/.test(code)) failure('Enable leading zeros or change the code.');
    return code;
  }

  function validate(project, budget = 200000) {
    const { symbols, equations, domain } = project;
    const ids = new Set(symbols.map(s => s.id));
    const messages = [];
    if (!ids.size || ids.size !== symbols.length || !integer(domain.min) || !integer(domain.max) || +domain.min > +domain.max)
      return { status: 'unsupported', messages: ['Add symbols and set a valid integer domain.'] };
    const fixed = new Set(symbols.filter(s => s.hidden === false && integer(s.value) && +s.value >= +domain.min && +s.value <= +domain.max).map(s => s.id));
    const assigned = Object.fromEntries(symbols.map(s => [s.id, s.value]));
    for (const s of symbols) {
      if (!integer(s.value)) messages.push(`Set an integer value for ${s.name}.`);
      else if (+s.value < +domain.min || +s.value > +domain.max) messages.push(`${s.name} is outside the domain.`);
    }
    try { finalCode(project); } catch (error) { messages.push(error.message); }
    const rules = [];
    let unsupported = false;
    for (const [index, equation] of equations.entries()) {
      try {
        const { evaluate, dependencies } = compile(equation.tokens, ids);
        if (!integer(equation.result)) failure('Set an integer result.');
        const matches = values => {
          const [a, b] = evaluate(values);
          return a === BigInt(equation.result) * b;
        };
        if (equation.visible) rules.push({ matches, dependencies });
        if (dependencies.every(id => integer(assigned[id])) && !matches(assigned)) failure('Result differs from the assigned values.');
      } catch (error) {
        messages.push(`Equation ${index + 1}: ${error.message}`);
        if (!/Result differs|Division by zero/.test(error.message)) unsupported = true;
      }
    }
    if (unsupported || ids.size > 40) return { status: 'unsupported', messages: [...messages, 'Verification supports up to 40 symbols and requires well-formed equations.'] };
    const pending = [...ids];
    const order = [];
    const groups = [[]];
    const known = new Set();
    for (const rule of rules) if (!rule.dependencies.length) groups[0].push(rule);
    const remaining = rules.filter(rule => rule.dependencies.length);
    while (pending.length) {
      const priority = id => remaining.reduce((score, rule) => score + (rule.dependencies.includes(id) ? 1 / (rule.dependencies.filter(key => !known.has(key)).length ** 3) : 0), 0);
      pending.sort((a, b) => priority(b) - priority(a));
      const id = pending.shift();
      known.add(id);
      order.push(id);
      groups.push(remaining.filter(rule => rule.dependencies.includes(id) && rule.dependencies.every(key => known.has(key))));
    }
    const values = Object.create(null);
    let count = 0;
    let exhausted = false;
    function search(depth) {
      if (--budget < 0) { exhausted = true; return; }
      for (const rule of groups[depth]) {
        try { if (!rule.matches(values)) return; } catch { return; }
      }
      if (depth === order.length) { count++; return; }
      const id = order[depth];
      const min = fixed.has(id) ? +assigned[id] : +domain.min;
      const max = fixed.has(id) ? +assigned[id] : +domain.max;
      for (let value = min; value <= max && count < 2 && !exhausted; value++) {
        values[id] = value;
        search(depth + 1);
      }
    }
    search(0);
    const status = count > 1 ? 'ambiguous' : exhausted ? 'unsupported' : count ? 'unique' : 'contradictory';
    return { status, messages };
  }

  function generate(options, makeSymbol) {
    const { count, rows, min, max, difficulty, operators } = options;
    if (![count, rows, min, max].every(integer) || count < 1 || count > 12 || rows < count || rows > 40 || min > max || min < -100 || max > 100 || !operators.length)
      failure('Use 1–12 symbols, at least as many equations (up to 40), a domain within −100 to 100, and at least one operator.');
    const pick = items => items[Math.floor(Math.random() * items.length)];
    const symbols = Array.from({ length: count }, (_, i) => ({ ...makeSymbol(i), value: min + Math.floor(Math.random() * (max - min + 1)) }));
    const equations = Array.from({ length: rows }, (_, i) => {
      const symbol = symbols[i % count];
      const prior = i === 0 || difficulty === 'junior' ? null : symbols[(i - 1) % count];
      const op = pick(operators);
      const divisionFactor = difficulty === 'master' ? 3 : 2;
      const constant = prior && ['+', '−'].includes(op) ? prior.value : difficulty === 'master' ? 7 : 2;
      const operand = prior && ['+', '−'].includes(op) ? { id: prior.id } : constant;
      const unknown = { id: symbol.id };
      let tokens = [unknown, op, operand];
      let result = { '+': symbol.value + constant, '−': symbol.value - constant, '×': symbol.value * constant, '÷': symbol.value }[op];
      if (op === '÷') tokens = ['(', unknown, '+', unknown, ...(divisionFactor === 3 ? ['+', unknown] : []), ')', '÷', divisionFactor];
      else if (difficulty === 'master' && (op === '+' || op === '−')) {
        tokens = ['(', ...tokens, ')', op, 2];
        result += op === '+' ? 2 : -2;
      }
      return { tokens, result, visible: true, id: globalThis.crypto?.randomUUID?.() || makeSymbol(i + count).id };
    });
    return { symbols, equations };
  }
  return { integer, compile, validate, finalCode, generate };
})();
if (typeof module !== 'undefined') module.exports = SymbolMath;
