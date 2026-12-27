(() => {
  'use strict';

  const points = ['A', 'B', 'C'];

  function summarize(entries) {
    const probes = Object.fromEntries(points.map(point => [point, { correct: 0, predictions: 0 }]));
    let solvedBoards = 0;
    let firstFixCount = 0;
    for (const entry of entries.slice(0, 20)) {
      if (entry?.actual?.lit !== true || !Array.isArray(entry.attempts) ||
          entry.attempts.length === 0 || entry.attempts.at(-1) !== entry.fault ||
          !Array.isArray(entry.tests)) continue;
      solvedBoards++;
      if (entry.attempts.length === 1) firstFixCount++;
      for (const point of points) {
        const reading = entry.tests.find(test => test?.node === point &&
          Number.isFinite(test.predict) && Number.isFinite(test.actual));
        if (!reading) continue;
        probes[point].predictions++;
        if (reading.predict === reading.actual) probes[point].correct++;
      }
    }
    return { solved_boards: solvedBoards, first_fix_count: firstFixCount, probes };
  }

  function request(summary) {
    return [
      'Make a 10-minute BoloCircuit study plan from these aggregate simulation counts.',
      'The circuit runs from supply through A, jumper, B, resistor, C and LED to ground.',
      'Compare correct predictions with attempts. Treat untested probes as unknown.',
      'Give three short steps: pick a probe and predict, measure on a fresh board, and explain one disagreement.',
      'Focus on the weakest tested probe. If all predictions were right, suggest an untested probe or a blind challenge.',
      'Keep the plan on the virtual board. Use no connected apps or external actions.',
      JSON.stringify(summary),
    ].join('\n');
  }

  globalThis.StudyPlan = { summarize, request };
})();
