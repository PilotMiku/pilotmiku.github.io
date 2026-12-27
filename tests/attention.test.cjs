const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'attention.js'), 'utf8');
const { attentionHeads, attentionSurface } = vm.runInNewContext(source + '\n({ attentionHeads, attentionSurface })');
const tokens = ['Attention', 'Is', 'All', 'You', 'Need'];
const heads = attentionHeads(tokens);
const close = (x, y, epsilon = 1e-10) => assert.ok(Math.abs(x - y) < epsilon, x + ' vs ' + y);

test('three independent heads use scaled dot products and row-wise softmax', () => {
  assert.equal(heads.length, 3);
  assert.equal(new Set(heads.map(h => JSON.stringify(h.weights))).size, 3);
  for (const { queries, keys, weights } of heads) {
    assert.equal(weights.length, tokens.length);
    weights.forEach((row, q) => {
      assert.equal(row.length, tokens.length);
      close(row.reduce((a, b) => a + b), 1);
      // The log ratio cancels the normalizer, leaving the scaled score difference.
      row.forEach((weight, k) => {
        assert.ok(weight > 0 && weight < 1);
        const diff = queries[q].reduce((d, value, i) => d + value * (keys[k][i] - keys[0][i]), 0);
        close(Math.log(weight / row[0]), diff / Math.sqrt(queries[q].length));
      });
    });
  }
});

test('every output vector is the weighted sum of the five values', () => {
  for (const { weights, values, output } of heads) {
    assert.equal(output.length, tokens.length);
    output.forEach((vector, q) => {
      assert.equal(vector.length, 4);
      vector.forEach((v, i) => close(v, values.reduce((sum, value, k) => sum + weights[q][k] * value[i], 0)));
    });
  }
});

test('fixed parameters reproduce the same result and repeated words retain position', () => {
  assert.deepEqual(heads, attentionHeads(tokens));
  const repeated = attentionHeads(['All', 'All', 'All', 'All', 'All']);
  for (const head of repeated) assert.notDeepEqual(head.queries[0], head.queries[1]);
});

test('the plotted grid passes through all 75 weights without inventing higher peaks', () => {
  const steps = 8;
  for (const { weights } of heads) {
    const grid = attentionSurface(weights, steps);
    const size = (tokens.length + 1) * steps + 1;
    assert.equal(grid.length, size ** 2);
    weights.forEach((row, i) => row.forEach((weight, j) =>
      close(grid[((i + 1) * size + j + 1) * steps], weight, 1e-6)));
    close(Math.max(...grid), Math.max(...weights.flat()), 1e-6);
    assert.equal(Math.min(...grid), 0);
  }
});
