const { test } = require('node:test');
const assert = require('node:assert/strict');
const { compile, finalCode, validate, generate } = require('../js/math.js');

const sym = id => ({id});
const equation = (tokens,result,visible=true) => ({tokens,result,visible});
const project = (symbols,equations,min=-6,max=9,final={}) => ({
  symbols:symbols.map(([id,value,hidden=true]) => ({id,name:id,value,hidden})),
  equations,domain:{min,max},final:{type:'lock',source:'custom',custom:'01',zeros:true,order:[],...final}
});

test('evaluation uses precedence, parentheses, negative integers and exact fractions', () => {
  const evaluate = tokens => compile(tokens,new Set(['x'])).evaluate({x:-4});
  assert.deepEqual(evaluate([2,'+',sym('x'),'×',3]),[-10n,1n]);
  assert.deepEqual(evaluate(['(',2,'+',sym('x'),')','×',3]),[-6n,1n]);
  assert.deepEqual(evaluate([1,'÷',3,'+',2,'÷',3]),[9n,9n]);
  assert.throws(() => evaluate([1,'÷','(',sym('x'),'+',4,')']), /Division by zero/);
  assert.throws(() => evaluate([sym('x'),2]), /operator/);
  assert.throws(() => evaluate([sym('y'),'+',1]), /known symbol/);
});

test('verification distinguishes unique, ambiguous, contradictory and complexity limits', () => {
  const x = sym('x'), y = sym('y');
  const sum = equation([x,'+',y],1);
  const fix = equation([x,'×',2],-4);
  assert.deepEqual(validate(project([['x',-2],['y',3]],[sum,fix])),{status:'unique',messages:[]});
  assert.equal(validate(project([['x',-2],['y',3]],[sum,{...fix,visible:false}])).status,'ambiguous');
  assert.equal(validate(project([['x',-2],['y',3]],[sum,fix,equation([x],0)])).status,'contradictory');
  assert.equal(validate(project([['x',-2],['y',3]],[sum,fix]),1).status,'unsupported');
  assert.equal(validate(project([['x',-2,false],['y',3]],[sum])).status,'unique');
});

test('verification catches missing assignments, incorrect results, malformed rules and division by zero', () => {
  const x = sym('x');
  assert.match(validate(project([['x','']],[equation([x],1)])).messages.join(' '),/Set an integer/);
  assert.match(validate(project([['x',2]],[equation([x],1)])).messages.join(' '),/Result differs/);
  assert.match(validate(project([['x',0]],[equation([1,'÷',x],1)])).messages.join(' '),/Division by zero/);
  assert.equal(validate(project([['x',0]],[equation(['(',x],1)])).status,'unsupported');
  assert.equal(validate(project([['x',0]],[equation([1,'÷',0],1)])).status,'contradictory');
});

test('codes preserve leading zeros, support repeated symbols and reject unreachable digit codes', () => {
  const data = project([['a',0],['b',4],['c',-1]],[],0,9,{type:'phone',source:'symbols',order:['a','b','a','b','b']});
  assert.equal(finalCode(data),'04044');
  data.final.zeros = false;
  assert.throws(() => finalCode(data),/leading zeros/);
  Object.assign(data.final,{zeros:true,order:['c','b']});
  assert.throws(() => finalCode(data),/digits only/);
  Object.assign(data.final,{source:'custom',custom:'001260'});
  assert.equal(finalCode(data),'001260');
  Object.assign(data.final,{type:'sequence',order:['b','a','b']});
  assert.deepEqual(finalCode(data),['b','a','b']);
});

test('all generation modes produce verifiably unique puzzles with editable records', () => {
  for (const difficulty of ['junior','detective','master']) {
    for (const operators of [['+'],['−'],['×'],['÷'],['+','−','×','÷']]) {
      for (let i=0;i<5;i++) {
        const data = generate({count:12,rows:16,min:-100,max:100,difficulty,operators},j => ({id:'s'+j,name:'Symbol '+j,hidden:true}));
        assert.deepEqual(validate({...data,domain:{min:-100,max:100},final:{type:'lock',source:'custom',custom:'123',zeros:true}}),{status:'unique',messages:[]});
      }
    }
  }
});

test('invalid generation constraints return clear errors', () => {
  assert.throws(() => generate({count:4,rows:2,min:0,max:9,difficulty:'junior',operators:['+']},()=>{}),/at least as many equations/);
});
