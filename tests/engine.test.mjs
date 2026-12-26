import test from 'node:test';
import assert from 'node:assert/strict';
import '../public/engine.js';

const { faults, make, solve, repair, remaining, next } = globalThis.Bench;
const voltages = [3.3, 3.6, 4.5, 5];
const resistors = [220, 330, 470, 680];
// Reference values in mA computed separately for the four resistor columns.
const currents = [
  [5.91, 3.94, 2.77, 1.91],
  [7.27, 4.85, 3.40, 2.35],
  [11.36, 7.58, 5.32, 3.68],
  [13.64, 9.09, 6.38, 4.41]
];

function truth(V) {
  return {
    supply: { A: 0, B: 0, C: 0 },
    link: { A: V, B: 0, C: 0 },
    resistor: { A: V, B: V, C: 0 },
    led: { A: V, B: V, C: V }
  };
}

test('the original case survives a round trip through JSON', () => {
  assert.deepEqual(faults, ['supply', 'link', 'resistor', 'led']);
  assert.ok(Object.isFrozen(globalThis.Bench) && Object.isFrozen(faults));
  const board = JSON.parse(JSON.stringify(make('led')));
  assert.deepEqual(board, { fault: 'led', supply: 5, resistance: 330 });
  assert.deepEqual(solve(board), { A: 5, B: 5, C: 5, current: 0, lit: false });
  assert.deepEqual(solve(repair(board, 'led')), { A: 5, B: 5, C: 2, current: 9.09, lit: true });
});

test('all 64 broken and 16 working boards match the reference table', () => {
  for (const [row, supply] of voltages.entries()) {
    for (const [column, resistance] of resistors.entries()) {
      for (const fault of faults) {
        assert.deepEqual(solve(make(fault, supply, resistance)),
          { ...truth(supply)[fault], current: 0, lit: false });
      }
      assert.deepEqual(solve(make('ok', supply, resistance)),
        { A: supply, B: supply, C: 2, current: currents[row][column], lit: true });
    }
  }
});

test('each possible repair creates a fresh board and only the right repair lights the LED', () => {
  for (const fault of faults) {
    const original = Object.freeze(make(fault, 3.3, 470));
    for (const id of faults) {
      const fixed = repair(original, id);
      assert.notStrictEqual(fixed, original);
      assert.deepEqual(fixed, make(id === fault ? 'ok' : fault, 3.3, 470));
      assert.equal(solve(fixed).lit, id === fault);
    }
  }
  const healthy = make('ok');
  assert.deepEqual(repair(healthy, 'led'), healthy);
});

test('all 512 partial evidence sets give exactly the faults consistent with the readings', () => {
  for (const supply of voltages) {
    const table = truth(supply);
    for (const resistance of resistors) {
      for (const fault of faults) {
        const board = make(fault, supply, resistance);
        for (let mask = 0; mask < 8; mask++) {
          const selected = ['A', 'B', 'C'].filter((_, i) => mask & (1 << i));
          const readings = Object.fromEntries(selected.map(key => [key, table[fault][key]]));
          const expected = faults.filter(id => selected.every(key => table[id][key] === readings[key]));
          assert.deepEqual(remaining(board, readings), expected);
        }
      }
    }
  }
});

test('evidence can contradict the hidden case, or be impossible', () => {
  const board = make('led');
  assert.deepEqual(remaining(board), faults);
  assert.deepEqual(remaining(board, { A: null, B: 0 }), ['supply', 'link']);
  assert.deepEqual(remaining(board, { A: 5, B: 0 }), ['link']);
  assert.deepEqual(remaining(board, { A: 0, C: 5 }), []);
  assert.deepEqual(remaining(board, { C: 2 }), []);
  assert.deepEqual(remaining(board, { B: NaN }), []);
});

test('a new challenge can reach every alternative and never repeats a parameter', t => {
  let choice;
  t.mock.method(Math, 'random', () => choice);
  for (const fault of faults) {
    for (const supply of voltages) {
      for (const resistance of resistors) {
        const board = Object.freeze(make(fault, supply, resistance));
        const alternatives = [];
        for (choice of [0, 0.5, 1 - Number.EPSILON]) alternatives.push(next(board));
        for (const [key, pool] of Object.entries({ fault: faults, supply: voltages, resistance: resistors })) {
          assert.deepEqual(alternatives.map(item => item[key]), pool.filter(value => value !== board[key]));
        }
      }
    }
  }
});

test('a supply at or below the LED threshold does not create a negative current', () => {
  for (const V of [0, 1.5, 2]) {
    assert.deepEqual(solve(make('ok', V)), { A: V, B: V, C: V, current: 0, lit: false });
  }
});

test('meter rounds voltage and current to hundredths only after calculation', () => {
  assert.deepEqual(solve(make('ok', 3.334, 200)), { A: 3.33, B: 3.33, C: 2, current: 6.67, lit: true });
  assert.equal(solve(make('ok', 3.3, 160)).current, 8.13);
});

test('invalid state is rejected even when it came from serialized storage', () => {
  assert.throws(() => make('unknown'), RangeError);
  assert.throws(() => solve({ ...make('led'), fault: 'unknown' }), RangeError);
  for (const value of [null, NaN, Infinity, -1, '5']) {
    assert.throws(() => make('ok', value), RangeError);
    assert.throws(() => make('led', 5, value), RangeError);
  }
  assert.throws(() => make('ok', 5, 0), RangeError);
});
