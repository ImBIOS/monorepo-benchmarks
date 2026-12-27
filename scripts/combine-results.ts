import * as fs from 'node:fs';
import type { BenchmarkResults, ToolName, ToolResults } from './types';

// Global flag for output mode
let isJsonOutput = false;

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

interface SingleToolResult {
  tool: ToolName;
  timestamp: string;
  date: string;
  runs: number;
  results: ToolResults;
}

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

function combineResults(): BenchmarkResults {
  const names: ToolName[] = ['nx', 'turbo', 'lerna', 'lage', 'moon'];
  const measurements = names.map((tool) => {
    const file = `benchmark-results-${tool}.json`;
    const measurement: SingleToolResult = JSON.parse(
      fs.readFileSync(file, 'utf8')
    );
    const { results, runs, timestamp } = measurement;
    if (
      measurement.tool !== tool ||
      !Number.isFinite(Date.parse(timestamp)) ||
      !Number.isInteger(runs) ||
      runs < 1 ||
      !Array.isArray(results.runs) ||
      results.runs.length !== runs ||
      results.runs.some((ms) => !Number.isFinite(ms) || ms < 0) ||
      !Number.isFinite(results.average) ||
      results.average <= 0
    ) {
      throw new Error(`Invalid benchmark result in ${file}`);
    }
    log(`Loaded ${tool}: ${formatTime(results.average)}`);
    return measurement;
  });

  const latest = measurements.reduce((a, b) =>
    Date.parse(a.timestamp) > Date.parse(b.timestamp) ? a : b
  );
  if (measurements.some(({ runs }) => runs !== latest.runs)) {
    throw new Error('Benchmark tools have different run counts');
  }
  const results: BenchmarkResults = {
    timestamp: latest.timestamp,
    date: latest.date,
    runs: latest.runs,
    tools: Object.fromEntries(
      measurements.map(({ tool, results }) => [tool, results])
    ) as BenchmarkResults['tools'],
    comparisons: {},
  };

  // Calculate comparisons against fastest tool
  const toolNames = Object.keys(results.tools) as ToolName[];
  const toolStats = toolNames
    .map((name) => ({
      name,
      stats: results.tools[name],
    }))
    .filter((tool) => tool.stats.average > 0); // Only include tools with results

  if (toolStats.length > 1) {
    const fastestToolStats = toolStats.reduce((fastest, current) =>
      current.stats.average < fastest.stats.average ? current : fastest
    );

    results.comparisons = {};
    toolNames.forEach((toolName) => {
      if (
        toolName !== fastestToolStats.name &&
        results.tools[toolName].average > 0
      ) {
        const key = `${fastestToolStats.name}Vs${
          toolName.charAt(0).toUpperCase() + toolName.slice(1)
        }`;
        results.comparisons[key] =
          results.tools[toolName].average / fastestToolStats.stats.average;
      }
    });

    log(`\n🏆 COMBINED RANKINGS (by average time):`);
    const sortedTools = toolStats.sort(
      (a, b) => a.stats.average - b.stats.average
    );

    sortedTools.forEach(({ name, stats }, index) => {
      const rank = index + 1;
      const medal =
        rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : '  ';
      log(
        `  ${medal} ${rank}. ${name.toUpperCase()}: ${formatTime(
          stats.average
        )}`
      );
    });

    // Calculate relative performance
    const fastestTime = sortedTools[0].stats.average;
    log(`\n📈 RELATIVE PERFORMANCE (vs ${sortedTools[0].name.toUpperCase()}):`);

    sortedTools.forEach(({ name, stats }) => {
      const ratio = stats.average / fastestTime;
      const percentage = ((ratio - 1) * 100).toFixed(1);
      const indicator = ratio > 1 ? '🔴' : ratio === 1 ? '🥇' : '🟢';

      if (ratio === 1) {
        log(`  ${indicator} ${name}: fastest`);
      } else {
        const change = `${percentage}% slower`;
        log(`  ${indicator} ${name}: ${ratio.toFixed(2)}x (${change})`);
      }
    });
  }

  return results;
}

// Main execution
if (require.main === module) {
  const args = process.argv.slice(2);

  // Check for --output json flag
  if (
    args.includes('--output') &&
    args[args.indexOf('--output') + 1] === 'json'
  ) {
    isJsonOutput = true;
  }

  try {
    log('🔄 Combining benchmark results...\n');

    const combinedResults = combineResults();

    if (isJsonOutput) {
      // Output only JSON to stdout for clean redirection
      console.log(JSON.stringify(combinedResults, null, 2));
    } else {
      // Output header and JSON for human-readable format
      log('\n' + '='.repeat(60));
      log('  COMBINED JSON RESULTS');
      log('='.repeat(60));
      log('Raw combined benchmark data:');
      console.log(JSON.stringify(combinedResults, null, 2));
    }
  } catch (error) {
    logError('\n❌ Failed to combine results:');
    console.error(error);
    process.exit(1);
  }
}
