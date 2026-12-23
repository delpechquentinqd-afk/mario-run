const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { execFileSync } = require('node:child_process');
const { gunzipSync } = require('node:zlib');
const path = require('node:path');
const { BASE_COMMIT } = require('../scripts/build.cjs');

const root = path.resolve(__dirname, '..');
const published = '2da654a2ea50ee7f0f1d8ae6ae3c715afd3ff10d';
const baseline = name => execFileSync('git', ['show', `${published}:${name}`], {
  cwd: root, maxBuffer: 40 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'],
});
const currentParts = [1, 2, 3].map(i => readFileSync(path.join(root, `app-part-${i}.gz`)));
const oldParts = [1, 2, 3].map(i => baseline(`app-part-${i}.gz`));
const html = Buffer.concat(currentParts.map(part => gunzipSync(part))).toString('utf8');
const original = Buffer.concat(oldParts.map(part => gunzipSync(part))).toString('utf8');
const source = name => readFileSync(path.join(root, 'src', name), 'utf8');

const visualFixes = [
  ['</style>\n\n\\n<style id="v131-47-modern-ui">', '</style>\n\n<style id="v131-47-modern-ui">'],
  ['</style>\\n\n<style id="v131-50-ipad-fixed-navigation">', '</style>\n<style id="v131-50-ipad-fixed-navigation">'],
];

test('V131.60 retains the immutable V131.57 reconstruction baseline and layers the validated V131.58 changes', () => {
  assert.equal(BASE_COMMIT, published);
  assert.match(html, /PWA V131\.63 alpha 2/);
  assert.doesNotMatch(html, /PWA V131\.57/);
  assert.equal(JSON.parse(readFileSync(path.join(root, 'package.json'))).version, '131.63.0-alpha.2');
});

test('the first fragment changes only the reviewed write function and the two stray text nodes', () => {
  let expected = gunzipSync(oldParts[0]).toString('utf8');
  const from = original.indexOf('function writePrimaryRecord(');
  const to = original.indexOf('function parseStorageCandidate(', from);
  assert.ok(from >= 0 && to > from);
  const oldWrite = original.slice(from, to);
  const nextWrite = source('primary-storage-write.js').trimEnd() + '\n';
  assert.equal(expected.split(oldWrite).length - 1, 1);
  expected = expected.replace(oldWrite, nextWrite).replace('function save(touchData=true) {', "function save(touchData=true) {\n  if(typeof v159RestoreBusy!=='undefined'&&v159RestoreBusy)return;");
  const followupStyle='<style id="v13160-pedagogical-followup">\n'+readFileSync(path.join(root,'src/pedagogical-followup.css'),'utf8').trimEnd()+'\n</style>\n';
  expected=expected.replace('</head>',followupStyle+'</head>');
  for (const [before, after] of visualFixes) {
    assert.equal(expected.split(before).length - 1, 1, 'The published unwanted node has one exact, reviewed location.');
    expected = expected.replace(before, after);
    assert.ok(!html.includes(before));
    assert.ok(html.includes(after));
  }
  let timerDelta=0;
  for(const [a,b,file] of [['function freezeTimerAfterLoad(','function migrate(','timer-freeze.js'],['function pauseActiveTimers()','function autoSave()','timer-pause.js']]){
    const from=expected.indexOf(a),to=expected.indexOf(b,from+a.length);assert.ok(from>=0&&to>from);
    const old=expected.slice(from,to),next=source(file).trimEnd()+'\n';expected=expected.replace(old,next);timerDelta+=Buffer.byteLength(next)-Buffer.byteLength(old);
  }
  const first = gunzipSync(currentParts[0]);
  assert.equal(first.length, gunzipSync(oldParts[0]).length - 4 + Buffer.byteLength(nextWrite) - Buffer.byteLength(oldWrite) + Buffer.byteLength("\n  if(typeof v159RestoreBusy!=='undefined'&&v159RestoreBusy)return;")+Buffer.byteLength(followupStyle)+timerDelta);
  assert.ok(first.equals(Buffer.from(expected)), 'No other byte in the first fragment may change.');
  assert.ok(currentParts[1].equals(oldParts[1]), 'Adjusting the boundary preserves the entire middle archive byte for byte.');
});

test('all original CSS blocks and their 47 literal escapes remain exactly unchanged', () => {
  const styles = document => [...document.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/g)].map(match => match[0]);
  const before = styles(original), after = styles(html).filter(style=>!style.startsWith('<style id="v13160-pedagogical-followup">'));
  assert.equal(styles(html).length,before.length+1);
  assert.equal(before.length, 12);
  assert.deepEqual(after, before, 'Removing text outside style elements must not rewrite CSS.');
  assert.equal(before.join('\n').split('\\n').length - 1, 47);
  assert.equal(after.join('\n').split('\\n').length - 1, 47);
});

test('the delivered boot and worker are exactly the separately reviewed sources', () => {
  const loader = readFileSync(path.join(root, 'index.html'), 'utf8');
  const script = [...loader.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)];
  assert.equal(script.length, 1);
  assert.equal(script[0][1].trim(), source('boot-loader.js').trim());
  assert.equal(readFileSync(path.join(root, 'sw.js'), 'utf8').trim(), source('service-worker.js').trim());
  assert.equal(readFileSync(path.join(root, 'manifest.json'), 'utf8'), baseline('manifest.json').toString('utf8'));
});

for (const name of ['primary-storage-write.js', 'header-layout.js', 'session-render.js', 'pwa-updates.js']) {
  test(`the delivered application includes the reviewed ${name} without another inline script`, () => {
    const code = source(name).replace(/^\/\*[\s\S]*?\*\/\s*/, '').trim();
    assert.ok(html.includes(code), `The tested source must be delivered: ${name}`);
    assert.equal([...html.matchAll(/<script\b[^>]*>/g)].length, 3);
  });
}
