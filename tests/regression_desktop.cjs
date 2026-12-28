// Exercise the installer with browser and process launches intercepted, including on CI.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const script = path.resolve(__dirname, '../scripts/regression_install.cjs');
const code = fs.readFileSync(script, 'utf8');

async function inspect(platform, args = [], env = {}, server = 'Xvfb') {
  const launches = [], commands = [];
  let report;
  const mocks = {
    'node:fs': {
      mkdirSync() {},
      mkdtempSync: () => '/tmp/fake-test',
      rmSync() {},
      readFileSync(file) {
        if (file.endsWith('/comm')) return server;
        if (file.endsWith('-lock')) return '1234';
        return Buffer.from('test archive');
      },
      writeFileSync(file, data) {
        if (file.endsWith('install.json')) report = JSON.parse(data);
      },
    },
    'node:child_process': {
      execFileSync(cmd) { commands.push(cmd); },
      execFile(cmd, ...rest) { commands.push(cmd); rest.at(-1)(null, {}); },
    },
    '../outputs/PageHop/manifest.json': {version: '1'},
    '../work/regression-tools/node_modules/playwright-core': {
      chromium: {async launchPersistentContext(profile, options) {
        launches.push(options.headless);
        throw new Error('test stops before a real launch');
      }},
    },
  };
  await vm.runInNewContext(code, {
    __dirname: path.dirname(script),
    process: {platform, argv: ['node', script, '/tmp/fake-output', ...args], env},
    console: {log() {}, error() {}},
    require(name) {
      if (Object.hasOwn(mocks, name)) return mocks[name];
      assert(['node:path', 'node:assert/strict', 'node:os', 'node:crypto',
        'node:util', 'node:timers/promises'].includes(name), name);
      return require(name);
    },
  });
  assert.equal(report.results.length, 6);
  return {launches, commands, report};
}

(async () => {
  const legacy = {PAGEHOP_NATIVE_DRAG: '1', PAGEHOP_XVFB: '1', DISPLAY: ':99'};
  for (const result of [
    await inspect('darwin'),
    await inspect('darwin', [], legacy),
    await inspect('darwin', ['--xvfb'], legacy),
    await inspect('linux', [], legacy),
    await inspect('linux', ['--xvfb'], legacy, 'Xorg'),
  ]) {
    assert.deepEqual(result.launches, [true, true], 'only one headless unpacked run per browser');
    assert.deepEqual(result.commands, ['python3', 'python3'], 'no native desktop helpers');
    assert(result.report.results.every(r => r.status === 'blocked'));
  }
  const cloud = await inspect('linux', ['--xvfb'], legacy);
  assert.deepEqual(cloud.launches, [false, false, true, false, false, true]);
  assert.equal(cloud.report.desktop, 'Xvfb');
  console.log('Desktop isolation checks passed. Default regressions never open visible windows.');
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
