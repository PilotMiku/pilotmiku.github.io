const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = ['globe-data.js', 'globe.js']
  .map(file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8')).join('\n');
const { globeData, decodeGlobeLand, globeView } = vm.runInNewContext(
  source + '\n({ globeData, decodeGlobeLand, globeView })');
const { width, runs, cities } = globeData;
const height = width / 2;
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, a + ' vs ' + b);

test('the land mask covers the full atlas, including lakes and both poles', () => {
  assert.equal(runs.reduce((sum, n) => sum + n, 0), width * height);
  const land = decodeGlobeLand(globeData);
  const at = (lng, lat) => land[Math.floor((90 - lat) * height / 180) * width +
    Math.floor((180 + lng) * width / 360)];
  assert.equal(at(106.55, 29.56), 1); // Chongqing
  assert.equal(at(-58, -7), 1); // Amazon basin
  assert.equal(at(130, -27), 1); // central Australia
  assert.equal(at(0, -89), 1);
  assert.equal(at(0, 89), 0);
  assert.equal(at(-150, 0), 0); // Pacific
  assert.equal(at(32.8, -1), 0); // Lake Victoria
});

test('each light has a valid atlas position and population rank', () => {
  assert.ok(cities.length > 0 && cities.length % 3 === 0);
  for (let i = 0; i < cities.length; i += 3) {
    const [x, y, rank] = cities.slice(i, i + 3);
    assert.ok(Number.isInteger(x) && x >= 0 && x < width);
    assert.ok(Number.isInteger(y) && y >= 0 && y < height);
    assert.ok(Number.isInteger(rank) && rank >= 0);
  }
});

test('a pulse starts under the pointer and rotates behind the globe with its origin', () => {
  const pitch = 21 * Math.PI / 180, radius = 144;
  for (const turn of [-Math.PI, -.91, 0, 2.4, 2 * Math.PI]) {
    const { project, surfacePoint } = globeView(pitch, turn, radius);
    for (const [x,y,roll] of [[0,0,0], [.2,-.44,-.31], [-.76,.4,.2], [1,0,-.25]]) {
      const point = surfacePoint(x, y, roll);
      close(Math.hypot(...point), 1);
      const [u,v,z] = project(point);
      close((u * Math.cos(roll) - v * Math.sin(roll)) / radius, x);
      close((v * Math.cos(roll) + u * Math.sin(roll)) / radius, y);
      close(z, Math.sqrt(1 - x*x - y*y));
    }
    const center = surfacePoint(0, 0, 0);
    assert.ok(globeView(pitch, turn + Math.PI, radius).project(center)[2] < 0);
  }
});
