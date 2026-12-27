# Monorepo Tools Performance Benchmark: Nx vs Turbo vs Lerna vs Lage vs Moon

**Comprehensive Performance Comparison of Popular JavaScript Monorepo Build Tools and Task Runners**

This repository contains an extensive, unbiased performance benchmark comparing the most popular monorepo management tools in the JavaScript ecosystem: **Nx**, **Turbo (Turborepo)**, **Lerna**, **Lage**, and **Moon**. Our benchmark focuses on real-world scenarios with cache restoration performance using a enterprise-scale codebase.

## 🏗️ Benchmark Repository Architecture

Our test repository simulates a **medium-to-large enterprise monorepo** with:

### **Codebase Scale & Complexity**

- **5 shared buildable libraries** - Each containing 250 reusable components
- **5 Next.js applications** - Each built from 20 app-specific libraries
- **100 total libraries** - Each library contains 250 components
- **~26,000 total components** - Representing realistic enterprise scale

### **Real-World Enterprise Scenario**

This benchmark represents a **medium-sized enterprise repository**. Many organizations operate monorepos that are **10x larger** than this test case, making performance differences even more critical at scale.

## **Monorepo Tools Tested**

### **Nx - Extensible Build Framework**

[Nx](https://nx.dev) is a powerful, extensible dev tool that helps you develop, test, build, and scale with React, Vue, Node, and more. Key features:

- **Smart rebuilds** with computation caching
- **Distributed task execution** across multiple machines
- **Code generation** and automated migrations
- **Integrated tooling** for testing, linting, and building
- **Workspace analysis** and visualization

### **Turbo (Turborepo) - High-Performance Build System**

[Turborepo](https://turbo.build) is a high-performance build system for JavaScript and TypeScript codebases. Features include:

- **Remote caching** for fast CI/CD pipelines
- **Incremental bundling** and building
- **Task parallelization** and dependency management
- **Zero runtime overhead** and minimal configuration
- **Built in Rust** for maximum performance

### **Lerna - Multi-Package Repository Manager**

[Lerna](https://lerna.js.org) is a fast, modern build system for managing and publishing multiple JavaScript/TypeScript packages. Capabilities:

- **Independent versioning** of packages
- **Automated publishing** workflows
- **Task caching** powered by Nx
- **Workspace management** and linking
- **Conventional commits** integration

### **Lage - Task Runner for JavaScript Monorepos**

[Lage](https://microsoft.github.io/lage/) is a task runner for JavaScript monorepos built by Microsoft. Features:

- **Pipeline-based task execution**
- **Efficient caching mechanisms**
- **Parallel task processing**
- **TypeScript-first approach**
- **Integration with npm workspaces**

### **Moon - Rust-Based Build System**

[Moon](https://moonrepo.dev/) is a Rust-based build system and monorepo management tool focusing on performance and developer experience:

- **Rust performance** for maximum speed and efficiency
- **Smart caching** with advanced cache mechanisms and remote caching support
- **Task pipeline** with efficient orchestration and dependency management
- **Multi-language support** including Node.js, Python, Rust, and more
- **YAML configuration** with intelligent defaults
- **Incremental building** - only builds what's changed for faster development cycles

## Benchmark & Results (2025-06-24 06:55 UTC)

The [raw results for this example](https://github.com/ImBIOS/monorepo-benchmarks/blob/5a8d317de25e508da8af23736aafcdf0d00f0c97/previous-benchmark-results.json)
cover ten cache restoration runs per tool. This run predates the addition of Moon.

| Tool | Mean time (ms) | Time relative to Nx |
| --- | ---: | ---: |
| Nx | 1849.4 | 1.0x |
| Lerna (Nx) | 3407.0 | 1.8x |
| Turbo | 9992.2 | 5.4x |
| Lage | 11830.6 | 6.4x |

## Citing a benchmark run

Use **Cite this repository** on GitHub to credit the software.
To quote a measurement, open the [release for that run](https://github.com/ImBIOS/monorepo-benchmarks/releases)
and copy its **raw results** link. The link includes the commit ID, so readers
can check the exact timing samples and the code that produced them.

Older releases used one tag per set of tool versions. If a release has no
raw results link, include the UTC measurement timestamp and the JSON from
its release notes. The notes could change between runs that used the same versions.

Reverting code leaves published tags and releases in place. To correct a
measurement, publish a new run under a new tag. Add a correction to the original
release notes that explains the error and links to the replacement. Keep the
original tag and raw data intact so existing citations still work.

## 🚀 Performance Implications for Enterprise Development

### **Cache Restoration Speed Matters**

The benchmark measures **cache restoration performance** - how quickly each tool can:

1. **Analyze dependencies** and determine what needs to be rebuilt
2. **Restore cached artifacts** from previous builds
3. **Skip unnecessary work** and maximize development velocity

### **Real-World Impact**

For small to medium repositories, the performance differences may be acceptable across all tools. However, the **true performance benefits** emerge when:

- **Scaling to larger codebases** (10x+ the size of this benchmark)
- **Implementing distributed builds** across multiple machines
- **Optimizing CI/CD pipeline performance** for faster deployments
- **Improving developer experience** with faster local builds

## 🎯 Developer Experience & Tool Integration

### **Terminal Output & User Interface**

A critical but often overlooked aspect of monorepo tools is **preserving the native development experience**:

**Test the difference yourself:**

- Run: `nx build crew --skip-nx-cache`
- Compare with: `turbo run build --scope=crew --force`

## How the workflow records a run

The [benchmark workflow](.github/workflows/daily-benchmark.yml) collects
results for all five tools. A skipped run, a failed command or a missing
result stops publication.

Each completed run on `main` gets a new tag with the tool versions, GitHub
Actions run ID and attempt number. The tag points to a commit containing
the measured source, the updated README, `benchmark-results.json` and a
copy of [CITATION.cff](CITATION.cff) with the tag as its version.
The workflow leaves earlier releases and the example on `main` unchanged.

The comparison uses the previous tagged results, or the checked-in baseline
for the first run. A regression above the configured threshold can open an issue.

## 🛠️ Running Benchmarks

### **Manual Benchmark Execution**

```bash
# Standard benchmark with console output
pnpm run benchmark

# JSON output for automation and analysis
pnpm run benchmark:json

# TypeScript development mode (direct execution)
pnpm run benchmark:json:ts
```

### **TypeScript Development Environment**

All automation scripts use **TypeScript** for enhanced developer experience:

**Development Commands:**

```bash
# Direct TypeScript execution
pnpm run benchmark:json:ts      # Run benchmark
pnpm run test:automation        # Test result comparison and release metadata
pnpm run compare:results:ts     # Compare results
pnpm run create:release:ts      # Prepare release notes from BENCHMARK_RESULTS

# Compilation and build
pnpm run build:scripts          # Compile to JavaScript
pnpm run build:scripts:watch    # Watch mode compilation
```

**Script Architecture:**

- **`scripts/benchmark-json.ts`** - Main benchmark execution with strict typing
- **`scripts/compare-and-update-readme.ts`** - Result analysis and README updates
- **`scripts/create-release.ts`** - Release metadata and per-run tags
- **`scripts/test-compare.ts`** and **`scripts/test-release.ts`** - Comparison and release tests
- **`scripts/types.ts`** - Shared TypeScript interfaces and type definitions

## 🔧 Repository Configuration

### **Tool Configuration**

All monorepo tools are configured independently and **do not interfere** with each other:

- Each tool can be removed without affecting others
- Configurations are optimized for fair comparison
- Setup favors scenarios where each tool should perform well

### **Dependency Management**

- **Package Manager**: pnpm for optimal performance
- **Automated Updates**: Dependabot + daily workflow for latest versions
- **Compatibility Testing**: Benchmarks run after updates to ensure stability

## 🤝 Contributing & Feedback

### **Found an Issue? We Welcome Contributions**

This benchmark aims to be **completely fair and unbiased**. If you discover:

- **Configuration issues** that disadvantage any tool
- **Edge cases** that don't represent realistic usage
- **Setup problems** that affect benchmark accuracy
- **Missing optimizations** for any tool

**Please submit a Pull Request!** Our goal is accurate, representative benchmarking that helps the community make informed decisions.

### **Benchmark Methodology**

We've specifically chosen:

- **Next.js applications** (favorable for Turborepo)
- **Cache restoration scenarios** (core strength of all tools)
- **No incremental builds**
- **Realistic enterprise scale** (26k components)

This ensures a **fair comparison** focused on each tool's core caching capabilities.

## 🏆 Conclusion

This benchmark provides **objective performance data** to help teams choose the right monorepo tool for their needs. Consider:

1. **Repository scale** - larger codebases amplify performance differences
2. **Team requirements** - distributed builds, DX, ecosystem integration
3. **Tool maturity** - community support, documentation, plugin ecosystem
4. **Long-term strategy** - migration paths, vendor support, development roadmap

**Performance is just one factor** in selecting monorepo tooling. Evaluate based on your team's specific requirements, existing infrastructure, and long-term architectural goals.

---

*Keywords: monorepo tools, JavaScript build systems, Nx vs Turbo, build tool performance, cache restoration benchmark, enterprise monorepo, TypeScript build tools, CI/CD optimization, developer experience*
