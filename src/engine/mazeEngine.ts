import { ALGORITHMS, AlgorithmId, SearchCategory } from "./sortingEngine";

export const MAZE_ROWS = 19;
export const MAZE_COLS = 35;

export type CellTerrain = "empty" | "wall" | "mud";
export type MazePresetId = "dfs-maze" | "prims-maze" | "mud-utrap";
export type HeuristicType = "manhattan" | "euclidean" | "chebyshev";

export interface GridCoord {
  r: number;
  c: number;
}

export interface MazeFrame {
  visitedKeys: string[];
  frontierKeys: string[];
  currentKey: string | null;
  pathKeys: string[];
  stuckKey: string | null;
  expandedCount: number;
  frontierSize: number;
  statusText: string;
  codeLine: number;
}

export interface MazeMetrics {
  algoId: AlgorithmId;
  shortName: string;
  category: SearchCategory;
  found: boolean;
  failureReason: string;
  nodesExpanded: number;
  maxFrontierSize: number;
  pathCost: number | null;
  stepCount: number;
  isOptimal: boolean;
}

export interface MazeBenchmarkReport {
  results: MazeMetrics[];
  trueOptimalCost: number | null;
  bestAlgo: MazeMetrics | null;
  summaryText: string;
}

export const keyOf = (r: number, c: number) => `${r},${c}`;

export function createEmptyGrid(): CellTerrain[][] {
  return Array.from({ length: MAZE_ROWS }, () =>
    Array.from({ length: MAZE_COLS }, () => "empty" as CellTerrain)
  );
}

export function generateMazePreset(preset: MazePresetId): {
  grid: CellTerrain[][];
  start: GridCoord;
  goal: GridCoord;
} {
  const start: GridCoord = { r: 9, c: 3 };
  const goal: GridCoord = { r: 9, c: 31 };

  if (preset === "mud-utrap") {
    const grid = createEmptyGrid();

    // Concave U-shaped wall trap facing Start (baits Greedy BFS & traps Hill Climbing)
    for (let r = 4; r <= 14; r++) {
      grid[r][17] = "wall";
    }
    for (let c = 11; c <= 17; c++) {
      grid[4][c] = "wall";
      grid[14][c] = "wall";
    }

    // High-cost mud patches (cost = 5) flanking the trap
    for (let r = 1; r <= 3; r++) {
      for (let c = 12; c <= 21; c++) {
        grid[r][c] = "mud";
      }
    }
    for (let r = 15; r <= 17; r++) {
      for (let c = 13; c <= 20; c++) {
        if (r !== 16 || c !== 16) grid[r][c] = "mud";
      }
    }

    return { grid, start, goal };
  }

  // Procedural Spanning-Tree Mazes (odd cell coordinates)
  const grid: CellTerrain[][] = Array.from({ length: MAZE_ROWS }, () =>
    Array.from({ length: MAZE_COLS }, () => "wall" as CellTerrain)
  );

  const inBounds = (r: number, c: number) =>
    r > 0 && r < MAZE_ROWS - 1 && c > 0 && c < MAZE_COLS - 1;

  const dirs = [
    [-2, 0],
    [2, 0],
    [0, -2],
    [0, 2],
  ];

  if (preset === "dfs-maze") {
    const carve = (r: number, c: number) => {
      grid[r][c] = "empty";
      const shuffled = [...dirs].sort(() => Math.random() - 0.5);
      for (const [dr, dc] of shuffled) {
        const nr = r + dr;
        const nc = c + dc;
        if (inBounds(nr, nc) && grid[nr][nc] === "wall") {
          grid[r + dr / 2][c + dc / 2] = "empty";
          carve(nr, nc);
        }
      }
    };
    carve(1, 1);
  } else {
    // Randomized Prim's Maze (higher branching factor, many short dead ends)
    grid[1][1] = "empty";
    const walls: { r: number; c: number; pr: number; pc: number }[] = [];

    const addFrontiers = (r: number, c: number) => {
      for (const [dr, dc] of dirs) {
        const nr = r + dr;
        const nc = c + dc;
        if (inBounds(nr, nc) && grid[nr][nc] === "wall") {
          walls.push({ r: nr, c: nc, pr: r + dr / 2, pc: c + dc / 2 });
        }
      }
    };

    addFrontiers(1, 1);

    while (walls.length > 0) {
      const idx = Math.floor(Math.random() * walls.length);
      const [cell] = walls.splice(idx, 1);
      if (grid[cell.r][cell.c] === "wall") {
        grid[cell.pr][cell.pc] = "empty";
        grid[cell.r][cell.c] = "empty";
        addFrontiers(cell.r, cell.c);
      }
    }
  }

  // Braid ~12% of dead-end walls so multiple routes exist to compare optimality
  for (let r = 2; r < MAZE_ROWS - 2; r += 2) {
    for (let c = 2; c < MAZE_COLS - 2; c += 2) {
      if (grid[r][c] === "wall" && Math.random() < 0.12) {
        grid[r][c] = "empty";
      }
    }
  }

  grid[start.r][start.c] = "empty";
  grid[goal.r][goal.c] = "empty";

  return { grid, start, goal };
}

export function gridHeuristic(
  r: number,
  c: number,
  goal: GridCoord,
  type: HeuristicType
): number {
  const dr = Math.abs(r - goal.r);
  const dc = Math.abs(c - goal.c);
  if (type === "euclidean") return Number(Math.hypot(dr, dc).toFixed(2));
  if (type === "chebyshev") return Math.max(dr, dc);
  return dr + dc;
}

export function cellStepCost(terrain: CellTerrain): number {
  return terrain === "mud" ? 5 : 1;
}

export function runMazeAlgorithm(
  algoId: AlgorithmId,
  grid: CellTerrain[][],
  start: GridCoord,
  goal: GridCoord,
  heuristicType: HeuristicType,
  recordFrames: boolean = true
): { frames: MazeFrame[]; metrics: MazeMetrics } {
  const meta = ALGORITHMS.find((a) => a.id === algoId)!;
  const frames: MazeFrame[] = [];
  const visitedSet = new Set<string>();
  const frontierSet = new Set<string>();
  let expandedCount = 0;
  let maxFrontierSize = 1;

  const startKey = keyOf(start.r, start.c);
  const goalKey = keyOf(goal.r, goal.c);

  const getNeighbors = (r: number, c: number): GridCoord[] => {
    const out: GridCoord[] = [];
    const deltas = [
      [-1, 0],
      [0, 1],
      [1, 0],
      [0, -1],
    ];
    for (const [dr, dc] of deltas) {
      const nr = r + dr;
      const nc = c + dc;
      if (
        nr >= 0 &&
        nr < MAZE_ROWS &&
        nc >= 0 &&
        nc < MAZE_COLS &&
        grid[nr][nc] !== "wall"
      ) {
        out.push({ r: nr, c: nc });
      }
    }
    return out;
  };

  const pushFrame = (
    currentKey: string | null,
    statusText: string,
    codeLine: number,
    pathKeys: string[] = [],
    stuckKey: string | null = null
  ) => {
    if (frontierSet.size > maxFrontierSize) {
      maxFrontierSize = frontierSet.size;
    }
    if (!recordFrames) return;
    // Cap frame buffer at 900 snapshots so scrubbing stays instantaneous
    if (frames.length > 900 && pathKeys.length === 0 && stuckKey === null) {
      if (expandedCount % 3 !== 0) return;
    }
    frames.push({
      visitedKeys: Array.from(visitedSet),
      frontierKeys: Array.from(frontierSet),
      currentKey,
      pathKeys,
      stuckKey,
      expandedCount,
      frontierSize: frontierSet.size,
      statusText,
      codeLine,
    });
  };

  const reconstructPath = (
    parent: Record<string, string | null>,
    endKey: string
  ): string[] => {
    const path: string[] = [];
    let curr: string | null | undefined = endKey;
    const guard = new Set<string>();
    while (curr && !guard.has(curr)) {
      guard.add(curr);
      path.unshift(curr);
      curr = parent[curr];
    }
    return path;
  };

  const computeGridPathCost = (pathKeys: string[]): number => {
    let cost = 0;
    for (let i = 1; i < pathKeys.length; i++) {
      const [r, c] = pathKeys[i].split(",").map(Number);
      cost += cellStepCost(grid[r][c]);
    }
    return cost;
  };

  const finish = (
    found: boolean,
    pathKeys: string[],
    failureReason: string = ""
  ) => ({
    frames,
    metrics: {
      algoId,
      shortName: meta.shortName,
      category: meta.category,
      found,
      failureReason,
      nodesExpanded: expandedCount,
      maxFrontierSize,
      pathCost: found ? computeGridPathCost(pathKeys) : null,
      stepCount: found ? Math.max(0, pathKeys.length - 1) : 0,
      isOptimal: false,
    },
  });

  pushFrame(null, "maze ready. press play or steer manually with wasd / arrows.", 0);

  // 1. BFS
  if (algoId === "bfs") {
    const queue: GridCoord[] = [start];
    const seen = new Set<string>([startKey]);
    const parent: Record<string, string | null> = { [startKey]: null };
    frontierSet.add(startKey);

    while (queue.length > 0) {
      maxFrontierSize = Math.max(maxFrontierSize, queue.length);
      const curr = queue.shift()!;
      const cKey = keyOf(curr.r, curr.c);
      frontierSet.delete(cKey);
      visitedSet.add(cKey);
      expandedCount++;

      if (cKey === goalKey) {
        const path = reconstructPath(parent, cKey);
        const cost = computeGridPathCost(path);
        pushFrame(
          cKey,
          `goal reached in ${path.length - 1} steps (terrain cost: ${cost}).`,
          3,
          path
        );
        return finish(true, path);
      }

      pushFrame(cKey, `bfs expanding cell (${curr.r}, ${curr.c}).`, 2);

      for (const nb of getNeighbors(curr.r, curr.c)) {
        const nKey = keyOf(nb.r, nb.c);
        if (!seen.has(nKey)) {
          seen.add(nKey);
          parent[nKey] = cKey;
          queue.push(nb);
          frontierSet.add(nKey);
        }
      }
    }
    pushFrame(null, "bfs exhausted maze — goal is walled off.", 1);
    return finish(false, [], "goal unreachable");
  }

  // 2. DFS
  if (algoId === "dfs") {
    const stack: GridCoord[] = [start];
    const parent: Record<string, string | null> = { [startKey]: null };
    frontierSet.add(startKey);

    while (stack.length > 0) {
      maxFrontierSize = Math.max(maxFrontierSize, stack.length);
      const curr = stack.pop()!;
      const cKey = keyOf(curr.r, curr.c);
      frontierSet.delete(cKey);
      if (visitedSet.has(cKey)) continue;
      visitedSet.add(cKey);
      expandedCount++;

      if (cKey === goalKey) {
        const path = reconstructPath(parent, cKey);
        const cost = computeGridPathCost(path);
        pushFrame(cKey, `dfs found exit! steps: ${path.length - 1}, cost: ${cost}.`, 3, path);
        return finish(true, path);
      }

      pushFrame(cKey, `dfs probing corridor at (${curr.r}, ${curr.c}).`, 2);

      for (const nb of getNeighbors(curr.r, curr.c).reverse()) {
        const nKey = keyOf(nb.r, nb.c);
        if (!visitedSet.has(nKey)) {
          if (parent[nKey] === undefined) parent[nKey] = cKey;
          stack.push(nb);
          frontierSet.add(nKey);
        }
      }
    }
    pushFrame(null, "dfs finished — goal unreachable.", 1);
    return finish(false, [], "goal unreachable");
  }

  // 3. UCS / GREEDY BFS / A* / WEIGHTED A*
  if (
    algoId === "ucs" ||
    algoId === "greedy-bfs" ||
    algoId === "astar" ||
    algoId === "weighted-astar"
  ) {
    const w = algoId === "weighted-astar" ? 2.0 : 1.0;
    const gScore: Record<string, number> = { [startKey]: 0 };
    const parent: Record<string, string | null> = { [startKey]: null };
    const closed = new Set<string>();

    const evalF = (r: number, c: number, g: number) => {
      const h = gridHeuristic(r, c, goal, heuristicType);
      if (algoId === "ucs") return g;
      if (algoId === "greedy-bfs") return h;
      return g + w * h;
    };

    const open: { r: number; c: number; g: number; f: number }[] = [
      { r: start.r, c: start.c, g: 0, f: evalF(start.r, start.c, 0) },
    ];
    frontierSet.add(startKey);

    while (open.length > 0) {
      open.sort(
        (a, b) =>
          a.f - b.f ||
          gridHeuristic(a.r, a.c, goal, heuristicType) -
            gridHeuristic(b.r, b.c, goal, heuristicType)
      );
      maxFrontierSize = Math.max(maxFrontierSize, open.length);
      const curr = open.shift()!;
      const cKey = keyOf(curr.r, curr.c);
      frontierSet.delete(cKey);

      if (closed.has(cKey)) continue;
      closed.add(cKey);
      visitedSet.add(cKey);
      expandedCount++;

      if (cKey === goalKey) {
        const path = reconstructPath(parent, cKey);
        const cost = computeGridPathCost(path);
        pushFrame(
          cKey,
          `${meta.shortName.toLowerCase()} reached goal! cost: ${cost} (${path.length - 1} steps).`,
          3,
          path
        );
        return finish(true, path);
      }

      pushFrame(
        cKey,
        `${meta.shortName.toLowerCase()} expanding (${curr.r}, ${curr.c}) · g=${curr.g}, f=${curr.f.toFixed(1)}.`,
        2
      );

      for (const nb of getNeighbors(curr.r, curr.c)) {
        const nKey = keyOf(nb.r, nb.c);
        if (closed.has(nKey)) continue;
        const tentativeG = curr.g + cellStepCost(grid[nb.r][nb.c]);
        const better =
          algoId === "greedy-bfs"
            ? parent[nKey] === undefined
            : tentativeG < (gScore[nKey] ?? Infinity);

        if (better) {
          gScore[nKey] = tentativeG;
          parent[nKey] = cKey;
          open.push({
            r: nb.r,
            c: nb.c,
            g: tentativeG,
            f: evalF(nb.r, nb.c, tentativeG),
          });
          frontierSet.add(nKey);
        }
      }
    }
    pushFrame(null, `${meta.shortName.toLowerCase()} failed — goal unreachable.`, 1);
    return finish(false, [], "goal unreachable");
  }

  // 4. BIDIRECTIONAL BFS
  if (algoId === "bidirectional") {
    const qS: GridCoord[] = [start];
    const qG: GridCoord[] = [goal];
    const parS: Record<string, string | null> = { [startKey]: null };
    const parG: Record<string, string | null> = { [goalKey]: null };
    frontierSet.add(startKey);
    frontierSet.add(goalKey);

    const stitch = (meetKey: string) => {
      const left = reconstructPath(parS, meetKey);
      const right: string[] = [];
      let curr = parG[meetKey];
      while (curr) {
        right.push(curr);
        curr = parG[curr];
      }
      return [...left, ...right];
    };

    while (qS.length > 0 && qG.length > 0) {
      maxFrontierSize = Math.max(maxFrontierSize, qS.length + qG.length);

      const uS = qS.shift()!;
      const kS = keyOf(uS.r, uS.c);
      frontierSet.delete(kS);
      visitedSet.add(kS);
      expandedCount++;

      for (const nb of getNeighbors(uS.r, uS.c)) {
        const nk = keyOf(nb.r, nb.c);
        if (parS[nk] === undefined) {
          parS[nk] = kS;
          if (parG[nk] !== undefined) {
            const path = stitch(nk);
            const cost = computeGridPathCost(path);
            pushFrame(nk, `bidirectional frontiers met! cost: ${cost}.`, 3, path);
            return finish(true, path);
          }
          qS.push(nb);
          frontierSet.add(nk);
        }
      }

      const uG = qG.shift()!;
      const kG = keyOf(uG.r, uG.c);
      frontierSet.delete(kG);
      visitedSet.add(kG);
      expandedCount++;
      pushFrame(kG, `dual frontiers expanding (${uS.r},${uS.c}) & (${uG.r},${uG.c}).`, 4);

      for (const nb of getNeighbors(uG.r, uG.c)) {
        const nk = keyOf(nb.r, nb.c);
        if (parG[nk] === undefined) {
          parG[nk] = kG;
          if (parS[nk] !== undefined) {
            const path = stitch(nk);
            const cost = computeGridPathCost(path);
            pushFrame(nk, `bidirectional frontiers collided! cost: ${cost}.`, 5, path);
            return finish(true, path);
          }
          qG.push(nb);
          frontierSet.add(nk);
        }
      }
    }
    pushFrame(null, "bidirectional search exhausted — goal unreachable.", 1);
    return finish(false, [], "goal unreachable");
  }

  // 5. BEAM SEARCH (k = 6 on 2D grid)
  if (algoId === "beam") {
    const k = 6;
    let beam: GridCoord[] = [start];
    const seen = new Set<string>([startKey]);
    const parent: Record<string, string | null> = { [startKey]: null };

    while (beam.length > 0) {
      maxFrontierSize = Math.max(maxFrontierSize, beam.length);
      const candidates: GridCoord[] = [];

      for (const u of beam) {
        const uk = keyOf(u.r, u.c);
        frontierSet.delete(uk);
        visitedSet.add(uk);
        expandedCount++;

        if (uk === goalKey) {
          const path = reconstructPath(parent, uk);
          const cost = computeGridPathCost(path);
          pushFrame(uk, `beam search reached goal! cost: ${cost}.`, 2, path);
          return finish(true, path);
        }

        for (const nb of getNeighbors(u.r, u.c)) {
          const nk = keyOf(nb.r, nb.c);
          if (!seen.has(nk)) {
            seen.add(nk);
            parent[nk] = uk;
            candidates.push(nb);
          }
        }
      }

      candidates.sort(
        (a, b) =>
          gridHeuristic(a.r, a.c, goal, heuristicType) -
          gridHeuristic(b.r, b.c, goal, heuristicType)
      );
      beam = candidates.slice(0, k);
      frontierSet.clear();
      for (const b of beam) frontierSet.add(keyOf(b.r, b.c));
      pushFrame(
        beam[0] ? keyOf(beam[0].r, beam[0].c) : null,
        `beam kept top ${beam.length} cells closest to goal.`,
        5
      );
    }
    pushFrame(null, "beam search pruned all valid corridors (width k=6).", 5);
    return finish(false, [], "pruned by beam width");
  }

  // 6. HILL CLIMBING (STEEPEST ASCENT)
  if (algoId === "hill-climbing") {
    let curr = start;
    const path: string[] = [startKey];
    const seen = new Set<string>([startKey]);

    while (true) {
      const ck = keyOf(curr.r, curr.c);
      visitedSet.add(ck);
      expandedCount++;

      if (ck === goalKey) {
        const cost = computeGridPathCost(path);
        pushFrame(ck, `hill climbing reached goal! cost: ${cost}.`, 2, path);
        return finish(true, path);
      }

      const currH = gridHeuristic(curr.r, curr.c, goal, heuristicType);
      let best: GridCoord | null = null;
      let bestH = currH;

      for (const nb of getNeighbors(curr.r, curr.c)) {
        const nk = keyOf(nb.r, nb.c);
        if (seen.has(nk)) continue;
        const h = gridHeuristic(nb.r, nb.c, goal, heuristicType);
        if (h < bestH) {
          bestH = h;
          best = nb;
        }
      }

      if (!best) {
        pushFrame(
          ck,
          `local optimum trap at (${curr.r}, ${curr.c})! all neighbors have higher h(n).`,
          4,
          [],
          ck
        );
        return finish(false, [], "trapped at local optimum");
      }

      curr = best;
      const nextKey = keyOf(curr.r, curr.c);
      seen.add(nextKey);
      path.push(nextKey);
      pushFrame(nextKey, `hill climb stepped to (${curr.r}, ${curr.c}) · h=${bestH}.`, 5);
    }
  }

  // 7. DLS / IDDFS / IDA*
  const manhattanDist = gridHeuristic(start.r, start.c, goal, "manhattan");
  const maxIter = algoId === "dls" ? 1 : 28;
  let threshold =
    algoId === "dls"
      ? Math.max(35, manhattanDist + 10)
      : algoId === "iddfs"
      ? 4
      : Math.floor(gridHeuristic(start.r, start.c, goal, heuristicType));

  for (let pass = 0; pass < maxIter; pass++) {
    visitedSet.clear();
    frontierSet.clear();
    const pathStack: string[] = [startKey];
    const bestG: Record<string, number> = { [startKey]: 0 };
    let foundPath: string[] | null = null;

    const dfsBound = (r: number, c: number, g: number, depth: number): number => {
      const ck = keyOf(r, c);
      const f =
        algoId === "idastar"
          ? g + gridHeuristic(r, c, goal, heuristicType)
          : depth;

      if (f > threshold) return f;

      expandedCount++;
      visitedSet.add(ck);
      if (expandedCount % 4 === 0) {
        pushFrame(
          ck,
          `${meta.shortName.toLowerCase()} (limit ${threshold.toFixed(0)}): exploring (${r}, ${c}).`,
          2
        );
      }

      if (ck === goalKey) {
        foundPath = [...pathStack];
        return -1;
      }

      let minNext = Infinity;
      const nbs = getNeighbors(r, c).sort(
        (a, b) =>
          gridHeuristic(a.r, a.c, goal, heuristicType) -
          gridHeuristic(b.r, b.c, goal, heuristicType)
      );

      for (const nb of nbs) {
        const nk = keyOf(nb.r, nb.c);
        if (pathStack.includes(nk)) continue;
        const ng = g + cellStepCost(grid[nb.r][nb.c]);
        if (bestG[nk] !== undefined && bestG[nk] <= ng) continue;
        bestG[nk] = ng;

        pathStack.push(nk);
        frontierSet.add(nk);
        const res = dfsBound(nb.r, nb.c, ng, depth + 1);
        if (res === -1) return -1;
        if (res < minNext) minNext = res;
        pathStack.pop();
        frontierSet.delete(nk);
      }
      return minNext;
    };

    const nextLimit = dfsBound(start.r, start.c, 0, 0);
    if (nextLimit === -1 && foundPath) {
      const cost = computeGridPathCost(foundPath);
      pushFrame(
        goalKey,
        `${meta.shortName.toLowerCase()} solved maze! cost: ${cost}.`,
        3,
        foundPath
      );
      return finish(true, foundPath);
    }

    if (algoId === "dls") {
      pushFrame(null, `dls cutoff (${threshold} steps) reached before exit.`, 2);
      return finish(false, [], `cutoff at ${threshold} steps`);
    }

    if (nextLimit === Infinity) {
      pushFrame(null, "goal is unreachable.", 4);
      return finish(false, [], "goal unreachable");
    }

    threshold = algoId === "iddfs" ? threshold + 4 : nextLimit;
  }

  return finish(false, [], "search budget exceeded");
}

export function runMazeBenchmark(
  grid: CellTerrain[][],
  start: GridCoord,
  goal: GridCoord,
  heuristicType: HeuristicType
): MazeBenchmarkReport {
  const results = ALGORITHMS.map(
    (a) => runMazeAlgorithm(a.id, grid, start, goal, heuristicType, false).metrics
  );

  const ucs = results.find((r) => r.algoId === "ucs");
  const trueOptimalCost = ucs && ucs.found ? ucs.pathCost : null;

  for (const r of results) {
    r.isOptimal =
      r.found && trueOptimalCost !== null && r.pathCost === trueOptimalCost;
  }

  const bestAlgo =
    results
      .filter((r) => r.isOptimal)
      .sort((a, b) => a.nodesExpanded - b.nodesExpanded)[0] ||
    results.find((r) => r.found) ||
    null;

  const summaryText = bestAlgo
    ? `${bestAlgo.shortName.toLowerCase()} wins this maze — optimal terrain cost ${bestAlgo.pathCost} in ${bestAlgo.nodesExpanded} cell expansions.`
    : "no valid path exists — clear a wall corridor between start and goal.";

  return { results, trueOptimalCost, bestAlgo, summaryText };
}
