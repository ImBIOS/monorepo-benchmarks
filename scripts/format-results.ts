import type { BenchmarkResults, ToolName } from './types';

const labels: Record<ToolName, string> = {
  nx: 'Nx',
  turbo: 'Turbo',
  lerna: 'Lerna (Nx)',
  lage: 'Lage',
  moon: 'Moon',
};

export function formatMeasuredAt(results: BenchmarkResults): string {
  const iso = new Date(results.timestamp).toISOString();
  return `${iso.slice(0, 16).replace('T', ' ')} UTC`;
}

export function formatTimings(results: BenchmarkResults): string {
  const ranked = (Object.keys(labels) as ToolName[])
    .filter((name) => results.tools[name])
    .map((name) => ({
      name: labels[name],
      average: results.tools[name].average,
    }))
    .sort((a, b) => a.average - b.average);
  const fastest = ranked[0];
  if (!fastest || !(fastest.average > 0)) {
    throw new Error('No valid benchmark times');
  }
  return [
    `| Tool | Mean time (ms) | Time relative to ${fastest.name} |`,
    '| --- | ---: | ---: |',
    ...ranked.map(
      ({ name, average }) =>
        `| ${name} | ${average.toFixed(1)} | ${(
          average / fastest.average
        ).toFixed(1)}x |`
    ),
  ].join('\n');
}
