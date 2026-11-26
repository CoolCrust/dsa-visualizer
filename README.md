# dsa-visualizer

A desktop application for visualizing and benchmarking state-space search algorithms on interactive graphs and 2D grids. Built with React, TypeScript, Vite, and Tauri v2.

## Implemented Algorithms

**Uninformed (Blind)**
- Breadth-First Search (BFS)
- Depth-First Search (DFS)
- Uniform Cost Search (UCS / Dijkstra)
- Depth-Limited Search (DLS)
- Iterative Deepening DFS (IDDFS)
- Bidirectional BFS

**Informed (Heuristic)**
- Greedy Best-First Search
- A* Search
- Weighted A* Search
- Memory-Bounded Beam Search
- Steepest-Ascent Hill Climbing
- Iterative Deepening A* (IDA*)

## Features

- **Deterministic Frame Playback:** Algorithms execute to completion in memory and emit immutable state snapshots (`SearchFrame`), allowing step-by-step forward/backward inspection, timeline scrubbing, and live frontier queue/stack visualization without blocking the UI thread.
- **Interactive Graph Editor:** Drag nodes to recalculate Euclidean heuristics in real time, double-click to spawn nodes, wire custom edges, and left/right-click edge weights to increment or decrement costs.
- **Live Complexity Telemetry:** Computes graph topology stats (`|V|`, `|E|`, branching factor `b`), substitutes parameters into worst-case Big-O bounds, counts primitive operations, and solves for Russell and Norvig's effective branching factor (`b*`) using numerical bisection.
- **Automated Benchmark and Admissibility Check:** Runs all 12 algorithms on the active graph simultaneously and performs a reverse Dijkstra pass from the goal node to verify whether `h(n) <= h*(n)` holds across every vertex.
- **2D Maze Lab:** Generates braided mazes via Recursive Backtracker (DFS) and Randomized Prim's algorithms alongside preset traps with weighted mud terrain (cost 5 vs. floor cost 1), selectable heuristics (Manhattan, Euclidean, Chebyshev), and a keyboard-controlled manual mode.

## Project Structure

```text
src/
├── components/
│   └── MazeArena.tsx          # 2D grid visualizer, terrain editor, and manual mode
├── engine/
│   ├── sortingEngine.ts       # Graph presets, 12 search solvers, and reverse-Dijkstra check
│   ├── complexityEngine.ts    # Topology metrics, Big-O substitution, and b* solver
│   └── mazeEngine.ts          # Procedural maze generation and grid pathfinding
├── App.tsx                    # Main SVG stage, playback controls, and benchmark matrix
└── App.css                    # Layout and styling
src-tauri/                     # Rust backend and Tauri v2 build configuration
