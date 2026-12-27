import * as fs from 'node:fs';
import * as path from 'node:path';
import { formatMeasuredAt, formatTimings } from './format-results';
import type { BenchmarkResults, PackageVersions, ReleaseInfo } from './types';

function getPackageVersions(): PackageVersions {
  const readPackageJson = (dir: string) =>
    JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8'));
  const installed = (name: string): string =>
    readPackageJson(path.join('node_modules', name)).version;

  return {
    nx: installed('nx'),
    turbo: installed('turbo'),
    lerna: installed('lerna'),
    lage: installed('lage'),
    moon: installed('@moonrepo/cli'),
    node: process.version.replace('v', ''),
    pnpm:
      readPackageJson('.').packageManager?.replace('pnpm@', '') || 'unknown',
  };
}

function runSuffix(env: NodeJS.ProcessEnv, measured: Date): string {
  const { GITHUB_RUN_ID: runId, GITHUB_RUN_ATTEMPT: attempt } = env;
  if (runId === undefined && attempt === undefined) {
    return measured.toISOString().replace(/[-:.]/g, '');
  }
  if (!/^\d+$/.test(runId ?? '') || !/^\d+$/.test(attempt ?? '')) {
    throw new Error(
      `GITHUB_RUN_ID and GITHUB_RUN_ATTEMPT must both be numeric, got ${runId} and ${attempt}`
    );
  }
  return `run${runId}-${attempt}`;
}

function generateReleaseInfo(
  results: BenchmarkResults,
  versions: PackageVersions,
  env: NodeJS.ProcessEnv
): ReleaseInfo {
  if (!results?.tools) throw new Error('No benchmark data to release');
  const when = formatMeasuredAt(results);
  const { nx, turbo, lerna, lage, moon } = versions;

  const description = `# Monorepo benchmark results for ${when}

${formatTimings(results)}

## Tool versions

| Tool | Version |
|------|---------|
| Nx | ${nx} |
| Turbo | ${turbo} |
| Lerna | ${lerna} |
| Lage | ${lage} |
| Moon | ${moon} |
| Node.js | ${versions.node} |
| PNPM | ${versions.pnpm} |

Each mean covers ${results.runs} cache restoration runs on GitHub Actions.

## Raw results

\`\`\`json
${JSON.stringify(results, null, 2)}
\`\`\``;

  return {
    tagName: `benchmark-nx${nx}-turbo${turbo}-lerna${lerna}-lage${lage}-moon${moon}-${runSuffix(
      env,
      new Date(results.timestamp)
    )}`,
    releaseName: `Benchmark results for ${when}`,
    description,
  };
}

function main(): void {
  const resultsJson = process.env.BENCHMARK_RESULTS;

  if (!resultsJson) {
    console.error('No benchmark results provided');
    process.exit(1);
  }

  try {
    const releaseInfo = generateReleaseInfo(
      JSON.parse(resultsJson),
      getPackageVersions(),
      process.env
    );
    fs.writeFileSync('release-description.md', releaseInfo.description);
    console.log(`tag-name=${releaseInfo.tagName}`);
    console.log(`release-name=${releaseInfo.releaseName}`);
  } catch (error) {
    console.error('Failed to create release info:', error);
    process.exit(1);
  }
}

if (require.main === module) {
  main();
}
