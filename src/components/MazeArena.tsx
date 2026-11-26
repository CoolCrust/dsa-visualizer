import { useState, useEffect, useMemo } from "react";
import { ALGORITHMS, AlgorithmId } from "../engine/sortingEngine";
import {
  MAZE_ROWS,
  MAZE_COLS,
  CellTerrain,
  MazePresetId,
  HeuristicType,
  GridCoord,
  keyOf,
  cellStepCost,
  generateMazePreset,
  runMazeAlgorithm,
  runMazeBenchmark,
} from "../engine/mazeEngine";

type BrushTool = "wall" | "mud" | "erase" | "move-start" | "move-goal";

export default function MazeArena() {
  const initMaze = useMemo(() => generateMazePreset("mud-utrap"), []);

  const [algoId, setAlgoId] = useState<AlgorithmId>("astar");
  const [presetId, setPresetId] = useState<MazePresetId>("mud-utrap");
  const [grid, setGrid] = useState<CellTerrain[][]>(initMaze.grid);
  const [start, setStart] = useState<GridCoord>(initMaze.start);
  const [goal, setGoal] = useState<GridCoord>(initMaze.goal);
  const [heuristic, setHeuristic] = useState<HeuristicType>("manhattan");

  // Interactive Brush & Human Playable State
  const [brush, setBrush] = useState<BrushTool>("wall");
  const [isPainting, setIsPainting] = useState<boolean>(false);
  const [humanMode, setHumanMode] = useState<boolean>(false);
  const [humanPos, setHumanPos] = useState<GridCoord>(initMaze.start);
  const [humanTrail, setHumanTrail] = useState<string[]>([
    keyOf(initMaze.start.r, initMaze.start.c),
  ]);
  const [humanCost, setHumanCost] = useState<number>(0);

  // Playback Sequencer
  const [stepIdx, setStepIdx] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [speedMs, setSpeedMs] = useState<number>(40);
  const [showAllBench, setShowAllBench] = useState<boolean>(false);

  const loadMaze = (id: MazePresetId) => {
    const next = generateMazePreset(id);
    setPresetId(id);
    setGrid(next.grid);
    setStart(next.start);
    setGoal(next.goal);
    setHumanPos(next.start);
    setHumanTrail([keyOf(next.start.r, next.start.c)]);
    setHumanCost(0);
    setIsPlaying(false);
  };

  const resetHuman = (origin: GridCoord = start) => {
    setHumanPos(origin);
    setHumanTrail([keyOf(origin.r, origin.c)]);
    setHumanCost(0);
  };

  const runOut = useMemo(
    () => runMazeAlgorithm(algoId, grid, start, goal, heuristic, true),
    [algoId, grid, start, goal, heuristic]
  );

  const benchmark = useMemo(
    () => runMazeBenchmark(grid, start, goal, heuristic),
    [grid, start, goal, heuristic]
  );

  const frames = runOut.frames;

  useEffect(() => {
    if (!isPlaying) {
      setStepIdx(Math.max(0, frames.length - 1));
    }
  }, [frames, isPlaying]);

  useEffect(() => {
    if (!isPlaying) return;
    if (stepIdx >= frames.length - 1) {
      setIsPlaying(false);
      return;
    }
    const t = setTimeout(() => setStepIdx((s) => s + 1), speedMs);
    return () => clearTimeout(t);
  }, [isPlaying, stepIdx, frames.length, speedMs]);

  // Playable WASD / Arrow Keys Handler
  useEffect(() => {
    if (!humanMode) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const map: Record<string, [number, number]> = {
        ArrowUp: [-1, 0],
        w: [-1, 0],
        W: [-1, 0],
        ArrowDown: [1, 0],
        s: [1, 0],
        S: [1, 0],
        ArrowLeft: [0, -1],
        a: [0, -1],
        A: [0, -1],
        ArrowRight: [0, 1],
        d: [0, 1],
        D: [0, 1],
      };
      const delta = map[e.key];
      if (!delta) return;
      e.preventDefault();

      setHumanPos((prev) => {
        const nr = prev.r + delta[0];
        const nc = prev.c + delta[1];
        if (
          nr < 0 ||
          nr >= MAZE_ROWS ||
          nc < 0 ||
          nc >= MAZE_COLS ||
          grid[nr][nc] === "wall"
        ) {
          return prev;
        }
        const nk = keyOf(nr, nc);
        setHumanTrail((tr) => [...tr, nk]);
        setHumanCost((c) => c + cellStepCost(grid[nr][nc]));
        return { r: nr, c: nc };
      });
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [humanMode, grid]);

  const applyCellBrush = (r: number, c: number) => {
    const isStart = r === start.r && c === start.c;
    const isGoal = r === goal.r && c === goal.c;

    if (brush === "move-start" && !isGoal && grid[r][c] !== "wall") {
      const ns = { r, c };
      setStart(ns);
      resetHuman(ns);
      return;
    }
    if (brush === "move-goal" && !isStart && grid[r][c] !== "wall") {
      setGoal({ r, c });
      return;
    }
    if (isStart || isGoal) return;

    setGrid((prev) =>
      prev.map((row, ri) =>
        ri === r
          ? row.map((cell, ci) => {
              if (ci !== c) return cell;
              if (brush === "wall") return "wall";
              if (brush === "mud") return "mud";
              return "empty";
            })
          : row
      )
    );
  };

  const activeFrame = frames[Math.min(stepIdx, frames.length - 1)] || frames[0];
  const visitedLookup = useMemo(
    () => new Set(activeFrame.visitedKeys),
    [activeFrame]
  );
  const frontierLookup = useMemo(
    () => new Set(activeFrame.frontierKeys),
    [activeFrame]
  );
  const pathLookup = useMemo(
    () => new Set(activeFrame.pathKeys),
    [activeFrame]
  );
  const humanLookup = useMemo(() => new Set(humanTrail), [humanTrail]);

  const humanReachedGoal = humanPos.r === goal.r && humanPos.c === goal.c;

  return (
    <div
      className="te-maze-wrapper"
      onMouseUp={() => setIsPainting(false)}
      onMouseLeave={() => setIsPainting(false)}
    >
      {/* Ruled Maze Control Bar */}
      <section className="te-container te-control-grid">
        {/* Col 1: Maze Generator & Heuristic */}
        <div className="te-grid-cell">
          <label className="te-label">maze / trap generator</label>
          <div className="te-inline-pair">
            <select
              className="te-select"
              value={presetId}
              onChange={(e) => loadMaze(e.target.value as MazePresetId)}
            >
              <option value="mud-utrap">
                01 · concave u-trap + mud (cost 5)
              </option>
              <option value="dfs-maze">
                02 · procedural dfs winding maze
              </option>
              <option value="prims-maze">
                03 · procedural prim&apos;s branching maze
              </option>
            </select>
            <button className="te-btn" onClick={() => loadMaze(presetId)}>
              new seed
            </button>
          </div>

          <label className="te-label">solver &amp; distance metric</label>
          <div className="te-inline-pair">
            <select
              className="te-select"
              value={algoId}
              onChange={(e) => setAlgoId(e.target.value as AlgorithmId)}
            >
              {ALGORITHMS.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.shortName.toLowerCase()} ({a.category.toLowerCase()})
                </option>
              ))}
            </select>
            <select
              className="te-select"
              value={heuristic}
              onChange={(e) => setHeuristic(e.target.value as HeuristicType)}
            >
              <option value="manhattan">h: manhattan</option>
              <option value="euclidean">h: euclidean</option>
              <option value="chebyshev">h: chebyshev</option>
            </select>
          </div>
        </div>

        {/* Col 2: Terrain Brush & Playable Human Mode */}
        <div className="te-grid-cell">
          <label className="te-label">terrain brush (drag on grid)</label>
          <div className="te-btn-row">
            {(
              [
                { id: "wall", label: "wall" },
                { id: "mud", label: "mud (5)" },
                { id: "erase", label: "floor" },
                { id: "move-start", label: "start" },
                { id: "move-goal", label: "goal" },
              ] as const
            ).map((b) => (
              <button
                key={b.id}
                className={`te-btn ${brush === b.id ? "te-btn-solid" : ""}`}
                onClick={() => setBrush(b.id)}
              >
                {b.label}
              </button>
            ))}
          </div>

          <div className="te-inline-pair">
            <button
              className={`te-btn ${humanMode ? "te-btn-solid" : ""}`}
              onClick={() => {
                setHumanMode((m) => !m);
                resetHuman();
              }}
            >
              {humanMode ? "play mode: active (wasd)" : "play maze yourself"}
            </button>
            {humanMode && (
              <button className="te-btn" onClick={() => resetHuman()}>
                reset player
              </button>
            )}
          </div>

          <p className="te-hint">
            {humanMode
              ? `use arrow keys or w/a/s/d to reach goal · your cost: ${humanCost} vs optimal: ${
                  benchmark.trueOptimalCost ?? "∞"
                }`
              : "paint walls or heavy mud (cost 5) to test if bfs or greedy gets baited."}
          </p>
        </div>

        {/* Col 3: Playback & Benchmark Toggle */}
        <div className="te-grid-cell te-cell-last">
          <div className="te-inline-pair">
            <label className="te-label">
              wavefront · frame {stepIdx + 1} / {frames.length}
            </label>
            <button
              className={`te-btn ${showAllBench ? "te-btn-solid" : ""}`}
              onClick={() => setShowAllBench((v) => !v)}
            >
              {showAllBench ? "show grid" : "compare all 12"}
            </button>
          </div>

          <div className="te-btn-row">
            <button
              className="te-btn te-btn-solid"
              onClick={() => {
                setShowAllBench(false);
                if (!isPlaying && stepIdx >= frames.length - 1) setStepIdx(0);
                setIsPlaying((p) => !p);
              }}
            >
              {isPlaying ? "pause" : "animate"}
            </button>
            <button
              className="te-btn"
              onClick={() => {
                setIsPlaying(false);
                setStepIdx(0);
              }}
            >
              clear wave
            </button>
            <button
              className="te-btn"
              onClick={() => {
                setIsPlaying(false);
                setStepIdx(Math.max(0, frames.length - 1));
              }}
            >
              instant solve
            </button>
          </div>

          <div className="te-mini-field">
            <span className="te-label">wave speed: {speedMs}ms / step</span>
            <input
              type="range"
              min={10}
              max={250}
              step={10}
              value={speedMs}
              onChange={(e) => setSpeedMs(Number(e.target.value))}
              className="te-range"
            />
          </div>
        </div>
      </section>

      {/* Dark Carbon Vitrine */}
      <main className="te-carbon-band">
        <div className="te-carbon-inner">
          <div className="te-vitrine-meta">
            <span>
              {humanMode && humanReachedGoal
                ? `player reached goal! your cost: ${humanCost} · optimal ai cost: ${benchmark.trueOptimalCost}`
                : activeFrame.statusText}
            </span>
            <span>
              expanded: {activeFrame.expandedCount} · frontier:{" "}
              {activeFrame.frontierSize} · optimal cost:{" "}
              {benchmark.trueOptimalCost ?? "∞"}
            </span>
          </div>

          {showAllBench ? (
            <div className="te-benchmark-panel">
              <div className="te-verdict-strip">
                <div>
                  <div className="te-inverted-label">maze solver ranking</div>
                  <p className="te-verdict-main">{benchmark.summaryText}</p>
                </div>
              </div>
              <div className="te-bench-grid">
                {benchmark.results.map((r) => (
                  <div
                    key={r.algoId}
                    className={`te-bench-tile ${
                      benchmark.bestAlgo?.algoId === r.algoId ? "winner" : ""
                    }`}
                    onClick={() => {
                      setAlgoId(r.algoId);
                      setShowAllBench(false);
                    }}
                  >
                    <div className="te-tile-head">
                      <span>{r.shortName.toLowerCase()}</span>
                      <span
                        className={
                          r.isOptimal ? "te-status-opt" : "te-amber-text"
                        }
                      >
                        {r.isOptimal
                          ? "optimal"
                          : r.found
                          ? "suboptimal"
                          : "▲ failed"}
                      </span>
                    </div>
                    <div className="te-tile-stats">
                      <span>cost: {r.pathCost ?? "—"}</span>
                      <span>steps: {r.found ? r.stepCount : "—"}</span>
                      <span>expanded: {r.nodesExpanded}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="te-maze-grid-container">
              {grid.map((row, r) =>
                row.map((terrain, c) => {
                  const k = keyOf(r, c);
                  const isStart = r === start.r && c === start.c;
                  const isGoal = r === goal.r && c === goal.c;
                  const isHuman = humanMode && r === humanPos.r && c === humanPos.c;
                  const isHumanTrail = humanMode && humanLookup.has(k);
                  const isPath = pathLookup.has(k);
                  const isCurrent = activeFrame.currentKey === k;
                  const isStuck = activeFrame.stuckKey === k;
                  const isFrontier = frontierLookup.has(k);
                  const isVisited = visitedLookup.has(k);

                  let cellClass = "mz-cell";
                  if (terrain === "wall") cellClass += " mz-wall";
                  else if (terrain === "mud") cellClass += " mz-mud";

                  if (isStuck || isCurrent || isHuman) cellClass += " mz-amber";
                  else if (isStart || isGoal || isPath) cellClass += " mz-path";
                  else if (isHumanTrail) cellClass += " mz-human-trail";
                  else if (isFrontier) cellClass += " mz-frontier";
                  else if (isVisited) cellClass += " mz-visited";

                  return (
                    <div
                      key={k}
                      className={cellClass}
                      onMouseDown={() => {
                        setIsPainting(true);
                        applyCellBrush(r, c);
                      }}
                      onMouseEnter={() => {
                        if (isPainting) applyCellBrush(r, c);
                      }}
                    >
                      {isStart ? "S" : isGoal ? "G" : isHuman ? "P" : terrain === "mud" ? "5" : ""}
                    </div>
                  );
                })
              )}
            </div>
          )}

          <div className="te-vitrine-footer">
            <span className="te-inverted-label">
              19×35 MATRIX · S = START · G = GOAL · 5 = MUD TERRAIN · SOLID = WALL
            </span>
            <span className="te-inverted-label">
              {benchmark.summaryText}
            </span>
          </div>
        </div>
      </main>
    </div>
  );
}
