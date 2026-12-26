// Same circuit model in the browser and in Node tests. See docs/PHYSICS.md.
(() => {
  'use strict';
  const faults = Object.freeze(['supply', 'link', 'resistor', 'led']);
  const nodes = ['A', 'B', 'C'];
  const forwardDrop = 2; // volts
  const supplies = [3.3, 3.6, 4.5, 5];
  const resistances = [220, 330, 470, 680];

  function validate({ fault, supply, resistance }) {
    if (fault !== 'ok' && !faults.includes(fault)) {
      throw new RangeError('Unknown circuit fault');
    }
    if (!Number.isFinite(supply) || supply < 0) {
      throw new RangeError('Supply must be a nonnegative voltage');
    }
    if (!Number.isFinite(resistance) || resistance <= 0) {
      throw new RangeError('Resistance must be positive in ohms');
    }
  }

  function make(fault, supply = 5, resistance = 330) {
    const board = { fault, supply, resistance };
    validate(board);
    return board;
  }

  function round(value) {
    // Keep decimal half-steps such as 8.125 mA from slipping below the tie.
    const scaled = value * 100;
    return Math.round(scaled + scaled * Number.EPSILON) / 100;
  }

  function solve(board) {
    validate(board);
    const { fault, supply, resistance } = board;
    // Weak pull-downs hold disconnected test points at ground.
    const A = fault === 'supply' ? 0 : supply;
    const B = fault === 'link' ? 0 : A;
    const drive = fault === 'resistor' ? 0 : B;
    // Only a conducting LED clamps C. With zero current the resistor drops 0 V.
    const C = fault === 'led' ? drive : Math.min(drive, forwardDrop);
    const current = (drive * 1000 - C * 1000) / resistance;
    return { A: round(A), B: round(B), C: round(C), current: round(current), lit: current > 0 };
  }

  function repair(board, id) {
    validate(board);
    return { ...board, fault: id === board.fault ? 'ok' : board.fault };
  }

  function remaining(board, readings = {}) {
    validate(board);
    // Infer candidates only from measured evidence, never from the hidden fault.
    const measured = nodes.filter(node => readings[node] != null);
    return faults.filter(fault => {
      const predicted = solve({ ...board, fault });
      return measured.every(node => predicted[node] === readings[node]);
    });
  }

  function different(values, previous) {
    const choices = values.filter(value => value !== previous);
    return choices[Math.floor(Math.random() * choices.length)];
  }

  function next(board) {
    validate(board);
    return make(
      different(faults, board.fault),
      different(supplies, board.supply),
      different(resistances, board.resistance)
    );
  }

  globalThis.Bench = Object.freeze({ faults, make, solve, repair, remaining, next });
})();
