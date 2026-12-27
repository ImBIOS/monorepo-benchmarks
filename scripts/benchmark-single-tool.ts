import * as cp from 'node:child_process';
import * as os from 'node:os';
import type { SpawnResult, ToolName, ToolResults } from './types';

// Global flag for output mode
let isJsonOutput = false;

const NUMBER_OF_RUNS = 10;
const NUMBER_OF_PREP_RUNS = 2;

// Helper functions for conditional logging
function log(message: string) {
  if (!isJsonOutput) {
    console.log(message);
  }
}

function logError(message: string) {
  if (!isJsonOutput) {
    console.error(message);
  }
}

/**
 * Nx-specific environment variables for consistent benchmarking
 */
const NX_ENV_VARS = {
  NX_TASKS_RUNNER_DYNAMIC_OUTPUT: 'false',
  NX_DAEMON: 'false',
  NX_DB_PATH: '/tmp/nx-cache',
  NX_SKIP_DB: 'true',
} as const;

function formatTime(ms: number): string {
  const seconds = Math.floor(ms / 1000);
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;
  const remainingMs = ms % 1000;

  if (minutes > 0) {
    return `${minutes}m ${remainingSeconds}.${remainingMs
      .toString()
      .padStart(3, '0')}s`;
  } else {
    return `${remainingSeconds}.${remainingMs.toString().padStart(3, '0')}s`;
  }
}

function getOptimalConcurrency(): { prep: number; benchmark: number } {
  const cpuCount = os.cpus().length;
  const isCI = process.env.CI === 'true';
  const override = process.env.BENCHMARK_CONCURRENCY;

  if (override) {
    const overrideValue = parseInt(override, 10);
    if (!isNaN(overrideValue) && overrideValue > 0) {
      return { prep: overrideValue, benchmark: overrideValue };
    }
  }

  if (isCI) {
    const prep = Math.max(1, Math.floor(cpuCount * 0.5) - 1);
    const benchmark = Math.max(1, cpuCount - 1);
    return { prep, benchmark };
  } else {
    const prep = Math.max(1, Math.floor(cpuCount * 0.5));
    const benchmark = Math.max(1, cpuCount - 1);
    return { prep, benchmark };
  }
}

function spawnSync(cmd: string, args: string[]): SpawnResult {
  const result = cp.spawnSync(cmd, args, {
    stdio: 'pipe',
    encoding: 'utf8',
    env: cmd === 'nx' ? { ...process.env, ...NX_ENV_VARS } : process.env,
  });

  return {
    status: result.status,
    signal: result.signal,
    error: result.error,
    stdout: result.stdout?.toString() || '',
    stderr: result.stderr?.toString() || '',
  };
}

function cleanNxCache(): void {
  try {
    const result = spawnSync('nx', ['reset']);
    if (result.status !== 0) {
      logError('Failed to reset Nx cache, continuing...');
    }
  } catch (error) {
    logError('Failed to reset Nx cache, continuing...');
  }
}

function calculateStats(runs: number[]): Pick<ToolResults, 'min' | 'max'> {
  return {
    min: Math.min(...runs),
    max: Math.max(...runs),
  };
}

function runToolBenchmark(
  prepCommand: { cmd: string; args: string[] },
  runCommand: { cmd: string; args: string[] },
  toolName: string
): ToolResults {
  function measure(command: typeof runCommand): number {
    const start = Date.now();
    const result = spawnSync(command.cmd, command.args);
    if (result.error) throw result.error;
    if (result.status !== 0) {
      throw new Error(
        `${command.cmd} failed (${
          result.signal ?? result.status
        }): ${result.stderr.toString().slice(0, 500)}`
      );
    }
    return Date.now() - start;
  }

  log(`Preparing ${toolName} with ${NUMBER_OF_PREP_RUNS} warmup runs`);
  for (let i = 0; i < NUMBER_OF_PREP_RUNS; i++) {
    const duration = measure(prepCommand);
    log(`  Warmup ${i + 1}: ${formatTime(duration)}`);
  }

  const runs: number[] = [];
  for (let i = 0; i < NUMBER_OF_RUNS; i++) {
    const duration = measure(runCommand);
    runs.push(duration);
    log(`  Run ${i + 1}: ${formatTime(duration)}`);
  }

  const total = runs.reduce((sum, duration) => sum + duration, 0);
  const average = total / runs.length;
  log(`${toolName} average: ${formatTime(average)}`);
  return { average, total, runs, ...calculateStats(runs) };
}

function getToolCommands(
  tool: ToolName,
  concurrency: { prep: number; benchmark: number }
) {
  const commands = {
    nx: {
      prep: {
        cmd: 'nx',
        args: [
          'run-many',
          '--target=build',
          '--all',
          '--parallel',
          `${concurrency.prep}`,
        ],
      },
      run: {
        cmd: 'nx',
        args: [
          'run-many',
          '--target=build',
          '--all',
          '--parallel',
          `${concurrency.benchmark}`,
        ],
      },
    },
    turbo: {
      prep: {
        cmd: 'turbo',
        args: ['run', 'build', `--concurrency=${concurrency.prep}`],
      },
      run: {
        cmd: 'turbo',
        args: ['run', 'build', `--concurrency=${concurrency.benchmark}`],
      },
    },
    lerna: {
      prep: {
        cmd: 'lerna',
        args: ['run', 'build', `--concurrency=${concurrency.prep}`],
      },
      run: {
        cmd: 'lerna',
        args: ['run', 'build', `--concurrency=${concurrency.benchmark}`],
      },
    },
    lage: {
      prep: {
        cmd: 'lage',
        args: ['build', '--concurrency', `${concurrency.prep}`],
      },
      run: {
        cmd: 'lage',
        args: ['build', '--concurrency', `${concurrency.benchmark}`],
      },
    },
    moon: {
      prep: {
        cmd: 'moon',
        args: ['run', ':build', `--concurrency=${concurrency.prep}`],
      },
      run: {
        cmd: 'moon',
        args: ['run', ':build', `--concurrency=${concurrency.benchmark}`],
      },
    },
  };

  return commands[tool];
}

function runSingleToolBenchmark(tool: ToolName): ToolResults {
  const benchmarkStart = Date.now();
  const concurrency = getOptimalConcurrency();

  log('='.repeat(60));
  log(`  BENCHMARKING ${tool.toUpperCase()}`);
  log('='.repeat(60));
  log(`Started at: ${new Date().toLocaleString()}`);
  log(`Number of runs: ${NUMBER_OF_RUNS}`);
  log(`CPU cores detected: ${os.cpus().length}`);
  log(`Environment: ${process.env.CI ? 'CI' : 'Local development'}`);
  log(
    `Concurrency - Prep: ${concurrency.prep}, Benchmark: ${concurrency.benchmark}`
  );

  const commands = getToolCommands(tool, concurrency);
  if (tool === 'lerna') {
    log('Cleaning Nx cache to prevent SQLite issues...');
    cleanNxCache();
  }
  const results = runToolBenchmark(commands.prep, commands.run, tool);

  const totalBenchmarkTime = Date.now() - benchmarkStart;
  log(`\nTotal benchmark time: ${formatTime(totalBenchmarkTime)}`);
  log(`Completed at: ${new Date().toLocaleString()}`);

  return results;
}

// Main execution
if (require.main === module) {
  const args = process.argv.slice(2);
  const tool = args[0] as ToolName;

  // Check for --output json flag
  if (
    args.includes('--output') &&
    args[args.indexOf('--output') + 1] === 'json'
  ) {
    isJsonOutput = true;
  }

  if (!tool || !['nx', 'turbo', 'lerna', 'lage', 'moon'].includes(tool)) {
    logError('Usage: node benchmark-single-tool.js <tool> [--output json]');
    logError('Available tools: nx, turbo, lerna, lage, moon');
    process.exit(1);
  }

  try {
    const results = runSingleToolBenchmark(tool);

    // Output results as JSON
    const output = {
      tool,
      timestamp: new Date().toISOString(),
      date: new Date().toLocaleDateString(),
      runs: NUMBER_OF_RUNS,
      results,
    };

    if (isJsonOutput) {
      // Output only JSON to stdout for clean redirection
      console.log(JSON.stringify(output, null, 2));
    } else {
      // Output header and JSON for human-readable format
      log('\n' + '='.repeat(60));
      log('  JSON RESULTS');
      log('='.repeat(60));
      console.log(JSON.stringify(output, null, 2));
    }
  } catch (error) {
    logError(`\n❌ Benchmark failed for ${tool}:`);
    console.error(error);
    process.exit(1);
  }
}
