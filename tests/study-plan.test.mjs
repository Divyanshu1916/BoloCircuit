import { test } from 'node:test';
import assert from 'node:assert/strict';
import '../public/study-plan.js';

test('a Cowork request includes prediction and repair counts only', () => {
  const personal = 'Private worksheet note and name';
  const records = [
    {
      fault: 'led', actual: { lit: true }, attempts: ['led'], explanation: personal, date: personal,
      tests: [
        { node: 'B', predict: 0, actual: 5 },
        { node: 'C', predict: 5, actual: 5 },
        { node: 'C', predict: 5, actual: 5 },
        { node: personal, predict: 5, actual: 5 },
      ],
    },
    { fault: 'link', actual: { lit: true }, attempts: ['led', 'link'],
      tests: [{ node: 'B', predict: 0, actual: 0 }] },
    { fault: 'led', actual: { lit: false }, attempts: ['led'],
      tests: [{ node: 'A', predict: 0, actual: 0 }] },
  ];
  const summary = StudyPlan.summarize(records);
  assert.deepEqual(summary, {
    solved_boards: 2, first_fix_count: 1,
    probes: { A: { correct: 0, predictions: 0 }, B: { correct: 1, predictions: 2 },
      C: { correct: 1, predictions: 1 } },
  });
  const request = StudyPlan.request(summary);
  assert.ok(!request.includes(personal));
  assert.match(request, /10-minute BoloCircuit study plan/);
  assert.deepEqual(JSON.parse(request.split('\n').at(-1)), summary);
});

test('a study-plan summary uses at most the twenty latest completed boards', () => {
  const board = { fault: 'led', actual: { lit: true }, attempts: ['led'], tests: [] };
  assert.equal(StudyPlan.summarize(Array(25).fill(board)).solved_boards, 20);
  assert.equal(StudyPlan.summarize([null, {}, { ...board, attempts: [] }]).solved_boards, 0);
});
