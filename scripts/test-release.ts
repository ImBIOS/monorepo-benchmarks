import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { test, type TestContext } from 'node:test';

const timestamp = '2025-06-24T06:55:42.662Z';
const times = { nx: 1500, turbo: 3000, lerna: 4500, lage: 6000, moon: 4500 };
const versions = {
  nx: '21.3.0',
  turbo: '2.5.5',
  lerna: '8.2.3',
  lage: '2.14.6',
  '@moonrepo/cli': '1.38.3',
};

function fixture(t: TestContext) {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'benchmark-results-'));
  t.after(() => fs.rmSync(cwd, { recursive: true, force: true }));
  const write = (file: string, value: object) =>
    fs.writeFileSync(path.join(cwd, file), JSON.stringify(value));

  write('package.json', {
    packageManager: 'pnpm@10.10.0',
    devDependencies: { ...versions, '@moonrepo/cli': '^1.29.0' },
  });
  for (const [name, version] of Object.entries(versions)) {
    const dir = path.join('node_modules', name);
    fs.mkdirSync(path.join(cwd, dir), { recursive: true });
    write(path.join(dir, 'package.json'), { name, version });
  }

  const tools = Object.fromEntries(
    Object.entries(times).map(([tool, average]) => {
      const results = {
        average,
        runs: [average],
        total: average,
        min: average,
        max: average,
      };
      write(`benchmark-results-${tool}.json`, {
        tool,
        results,
        timestamp,
        date: '6/24/2025',
        runs: 1,
      });
      return [tool, results];
    })
  );
  const raw = {
    timestamp,
    date: '6/24/2025',
    runs: 1,
    tools,
    comparisons: { nxVsTurbo: 2, nxVsLerna: 3, nxVsLage: 4, nxVsMoon: 3 },
  };
  fs.writeFileSync(
    path.join(cwd, 'README.md'),
    '## Benchmark & Results (old)\n'
  );
  const run = (
    script: string,
    env: NodeJS.ProcessEnv = {},
    args: string[] = []
  ) =>
    spawnSync(
      process.execPath,
      [path.join(__dirname, script + '.js'), ...args],
      {
        cwd,
        encoding: 'utf8',
        env: { PATH: cwd, TZ: 'Pacific/Honolulu', ...env },
      }
    );
  const release = (id?: string, attempt?: string) => {
    const r = run('create-release', {
      BENCHMARK_RESULTS: JSON.stringify(raw),
      GITHUB_RUN_ID: id,
      GITHUB_RUN_ATTEMPT: attempt,
    });
    assert.equal(r.status, 0, r.stderr);
    const tag = r.stdout.match(/^tag-name=(.+)$/m)?.[1];
    assert.ok(tag, r.stdout);
    return { tag, output: r.stdout };
  };
  return {
    cwd,
    raw,
    run,
    release,
    read: (name: string) => fs.readFileSync(path.join(cwd, name), 'utf8'),
    combine: () => run('combine-results', {}, ['--output', 'json']),
  };
}

test('identical versions produce a unique tag per run and attempt', (t) => {
  const { release } = fixture(t);
  const first = release('123', '1').tag;
  assert.notEqual(first, release('456', '1').tag);
  assert.notEqual(first, release('123', '2').tag);
  assert.equal(first, release('123', '1').tag);
  assert.match(first, /-moon1\.38\.3-run123-1$/);
  assert.match(release().tag, /-20250624T065542662Z$/);
});

test('the README and release identify the same UTC measurement and raw data', (t) => {
  const { raw, run, read, release } = fixture(t);
  const compared = run('compare-and-update-readme', {
    CURRENT_RESULTS: JSON.stringify(raw),
  });
  assert.equal(compared.status, 0, compared.stderr);
  const measured = '2025-06-24 06:55 UTC';
  assert.ok(read('README.md').includes(measured));
  assert.ok(release('123', '1').output.includes(measured));
  const notes = read('release-description.md');
  assert.ok(notes.includes(measured));
  assert.ok(notes.includes(JSON.stringify(raw, null, 2)));
  assert.match(notes, /Time relative to Nx/);
  assert.ok(notes.includes('| Turbo | 3000.0 | 2.0x |'));
  assert.ok(read('README.md').includes('| Turbo | 3000.0 | 2.0x |'));
  assert.doesNotMatch(notes, /undefined|NaN/);
});

test('release notes use the fastest measured tool even when Nx loses', (t) => {
  const { raw, run, read } = fixture(t);
  [raw.tools.nx, raw.tools.turbo] = [raw.tools.turbo, raw.tools.nx];
  const result = run('create-release', {
    BENCHMARK_RESULTS: JSON.stringify({
      ...raw,
      comparisons: { turboVsNx: 2 },
    }),
  });
  assert.equal(result.status, 0, result.stderr);
  const notes = read('release-description.md');
  assert.match(notes, /Time relative to Turbo/);
  assert.ok(notes.includes('| Nx | 3000.0 | 2.0x |'));
});

test('skipped runs and incomplete run IDs cannot create release notes', (t) => {
  const { raw, run } = fixture(t);
  assert.notEqual(run('create-release', { BENCHMARK_RESULTS: '{}' }).status, 0);
  const invalid = run('create-release', {
    BENCHMARK_RESULTS: JSON.stringify(raw),
    GITHUB_RUN_ID: '123',
  });
  assert.notEqual(invalid.status, 0);
});

test('the combiner emits only JSON and rejects a missing result', (t) => {
  const { raw, combine, cwd } = fixture(t);
  const result = combine();
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(JSON.parse(result.stdout).tools, raw.tools);
  fs.unlinkSync(path.join(cwd, 'benchmark-results-moon.json'));
  assert.notEqual(combine().status, 0);
});

test('a missing executable cannot produce a benchmark result', (t) => {
  const { run } = fixture(t);
  for (const tool of ['turbo', 'lerna']) {
    const result = run('benchmark-single-tool', {}, [tool, '--output', 'json']);
    assert.notEqual(result.status, 0, tool);
    assert.equal(result.stdout, '');
  }
});

test('a command failure after warmup cannot become a timing', (t) => {
  const { run, cwd } = fixture(t);
  fs.writeFileSync(
    path.join(cwd, 'turbo'),
    `#!/bin/sh
if [ -e warm ]; then exit 7; fi
if [ -e started ]; then : > warm; fi
: > started
`,
    { mode: 0o755 }
  );
  const result = run('benchmark-single-tool', {}, [
    'turbo',
    '--output',
    'json',
  ]);
  assert.notEqual(result.status, 0);
  assert.ok(result.stderr.includes('turbo failed (7)'));
  assert.equal(result.stdout, '');
});

test('only Nx commands receive the benchmark settings, including cache reset', (t) => {
  const { cwd, read, run } = fixture(t);
  const env = {
    NX_DAEMON: 'true',
    NX_TASKS_RUNNER_DYNAMIC_OUTPUT: 'true',
    NX_DB_PATH: 'ambient',
    NX_SKIP_DB: 'false',
    KEEP_ME: 'preserved',
  };

  for (const tool of ['nx', 'lerna']) {
    fs.writeFileSync(
      path.join(cwd, tool),
      '#!/bin/sh\necho "$1 $NX_DAEMON $NX_TASKS_RUNNER_DYNAMIC_OUTPUT $NX_DB_PATH $NX_SKIP_DB $KEEP_ME" >> commands.log\n',
      { mode: 0o755 }
    );
    const result = run('benchmark-single-tool', env, [
      tool,
      '--output',
      'json',
    ]);
    assert.equal(result.status, 0, result.stderr);
  }

  assert.deepEqual(
    new Set(read('commands.log').trim().split('\n')),
    new Set([
      'run-many false false /tmp/nx-cache true preserved',
      'reset false false /tmp/nx-cache true preserved',
      'run true true ambient false preserved',
    ])
  );
});
