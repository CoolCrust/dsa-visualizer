import {
  TopologyStats,
  ComplexityAnalysis,
  computeTopologyStats,
  evaluateAlgorithmComplexity,
} from "./complexityEngine";

export type NodeStatus =
  | "default"
  | "start"
  | "goal"
  | "current"
  | "frontier"
  | "visited"
  | "path"
  | "stuck";

export interface GraphNode {
  id: number;
  label: string;
  x: number;
  y: number;
}

export interface GraphEdge {
  from: number;
  to: number;
  weight: number;
}

export interface VisualNode extends GraphNode {
  status: NodeStatus;
  gCost?: number;
  hCost: number;
  fCost?: number;
}

export interface VisualEdge extends GraphEdge {
  state: "default" | "active" | "traversed" | "path";
}

export interface SearchFrame {
  nodes: VisualNode[];
  edges: VisualEdge[];
  expandedCount: number;
  frontierList: string[];
  statusText: string;
  codeLine: number;
  currentPathCost: number | null;
}

export type AlgorithmId =
  | "bfs"
  | "dfs"
  | "ucs"
  | "dls"
  | "iddfs"
  | "bidirectional"
  | "greedy-bfs"
  | "astar"
  | "weighted-astar"
  | "beam"
  | "hill-climbing"
  | "idastar";

export type SearchCategory = "Uninformed" | "Informed";

export type PresetId =
  | "heuristic-trap"
  | "weighted-network"
  | "simple-tree"
  | "local-optimum-trap";

export interface AlgorithmMeta {
  id: AlgorithmId;
  title: string;
  shortName: string;
  category: SearchCategory;
  formula: string;
  timeComplexity: string;
  spaceComplexity: string;
  frontierLabel: string;
  pseudocode: string[];
}

export interface SearchConfig {
  depthLimit: number;
  beamWidth: number;
  heuristicWeight: number;
}

export interface RunMetrics {
  algoId: AlgorithmId;
  title: string;
  shortName: string;
  category: SearchCategory;
  found: boolean;
  failureReason: string;
  nodesExpanded: number;
  primitiveOps: number;
  maxFrontierSize: number;
  pathCost: number | null;
  pathLength: number;
  path: number[];
  isOptimal: boolean;
  timeComplexity: string;
  spaceComplexity: string;
  complexity: ComplexityAnalysis;
}

export interface BenchmarkReport {
  results: RunMetrics[];
  topologyStats: TopologyStats;
  trueOptimalCost: number | null;
  isWeightedGraph: boolean;
  isHeuristicAdmissible: boolean;
  bestAlgo: RunMetrics | null;
  verdictHeadline: string;
  verdictReasons: string[];
}

export const ALGORITHMS: AlgorithmMeta[] = [
  {
    id: "bfs",
    title: "Breadth-First Search (BFS)",
    shortName: "BFS",
    category: "Uninformed",
    formula: "FIFO Queue (Level-Order)",
    timeComplexity: "O(b^d)",
    spaceComplexity: "O(b^d)",
    frontierLabel: "Queue",
    pseudocode: [
      "queue = [start], visited = {start}",
      "while queue is not empty:",
      "  u = queue.dequeue()",
      "  if u == goal: return reconstructPath(u)",
      "  for neighbor v of u:",
      "    if v not in visited: visited.add(v); queue.enqueue(v)",
    ],
  },
  {
    id: "dfs",
    title: "Depth-First Search (DFS)",
    shortName: "DFS",
    category: "Uninformed",
    formula: "LIFO Stack (Deepest First)",
    timeComplexity: "O(b^m)",
    spaceComplexity: "O(b·m)",
    frontierLabel: "Stack",
    pseudocode: [
      "stack = [start], visited = {}",
      "while stack is not empty:",
      "  u = stack.pop()",
      "  if u == goal: return reconstructPath(u)",
      "  if u not in visited: visited.add(u)",
      "    for neighbor v of u: stack.push(v)",
    ],
  },
  {
    id: "ucs",
    title: "Uniform Cost Search (UCS / Dijkstra)",
    shortName: "UCS",
    category: "Uninformed",
    formula: "f(n) = g(n)",
    timeComplexity: "O(b^(1 + C*/ε))",
    spaceComplexity: "O(b^(1 + C*/ε))",
    frontierLabel: "Priority Queue",
    pseudocode: [
      "g[start] = 0; pq.push((0, start))",
      "while pq is not empty:",
      "  (cost, u) = pq.extractMin()",
      "  if u == goal: return reconstructPath(u)",
      "  for (v, weight) in neighbors(u):",
      "    if g[u] + weight < g[v]: g[v] = g[u] + weight; pq.push((g[v], v))",
    ],
  },
  {
    id: "dls",
    title: "Depth-Limited Search (DLS)",
    shortName: "DLS",
    category: "Uninformed",
    formula: "DFS with Depth Cutoff L",
    timeComplexity: "O(b^L)",
    spaceComplexity: "O(b·L)",
    frontierLabel: "Stack",
    pseudocode: [
      "function DLS(node, depth, limit):",
      "  if node == goal: return FOUND",
      "  if depth == limit: return CUTOFF",
      "  for neighbor v of node:",
      "    if v not in currentPath:",
      "      DLS(v, depth + 1, limit)",
    ],
  },
  {
    id: "iddfs",
    title: "Iterative Deepening DFS (IDDFS)",
    shortName: "IDDFS",
    category: "Uninformed",
    formula: "Repeat DLS for L = 0, 1, 2...",
    timeComplexity: "O(b^d)",
    spaceComplexity: "O(b·d)",
    frontierLabel: "Depth Stack",
    pseudocode: [
      "for limit = 0 to maxDepth:",
      "  result = DLS(start, 0, limit)",
      "  if result == FOUND: return path",
      "  // increment limit and restart cleanly",
    ],
  },
  {
    id: "bidirectional",
    title: "Bidirectional BFS",
    shortName: "Bi-BFS",
    category: "Uninformed",
    formula: "Dual Queues (Start ↔ Goal)",
    timeComplexity: "O(b^(d/2))",
    spaceComplexity: "O(b^(d/2))",
    frontierLabel: "Dual Queues",
    pseudocode: [
      "qStart = [start], qGoal = [goal]",
      "while qStart and qGoal are non-empty:",
      "  expand one step from qStart",
      "  if node in visitedGoal: return stitchPaths()",
      "  expand one step from qGoal",
      "  if node in visitedStart: return stitchPaths()",
    ],
  },
  {
    id: "greedy-bfs",
    title: "Greedy Best-First Search",
    shortName: "Greedy BFS",
    category: "Informed",
    formula: "f(n) = h(n)",
    timeComplexity: "O(b^m) worst",
    spaceComplexity: "O(b^m)",
    frontierLabel: "Heuristic PQ",
    pseudocode: [
      "pq.push((h(start), start))",
      "while pq is not empty:",
      "  u = pq.extractMinByH()",
      "  if u == goal: return reconstructPath(u)",
      "  for neighbor v of u not in closed:",
      "    pq.push((h(v), v))",
    ],
  },
  {
    id: "astar",
    title: "A* Search (A-Star)",
    shortName: "A*",
    category: "Informed",
    formula: "f(n) = g(n) + h(n)",
    timeComplexity: "O(b^d)",
    spaceComplexity: "O(b^d)",
    frontierLabel: "Open Set",
    pseudocode: [
      "g[start] = 0; open.push((h(start), start))",
      "while open is not empty:",
      "  u = open.extractMinBy(g + h)",
      "  if u == goal: return reconstructPath(u)",
      "  for (v, weight) in neighbors(u):",
      "    if g[u] + weight < g[v]: g[v] = g[u] + weight; open.push((g[v] + h(v), v))",
    ],
  },
  {
    id: "weighted-astar",
    title: "Weighted A* Search",
    shortName: "Weighted A*",
    category: "Informed",
    formula: "f(n) = g(n) + w·h(n)",
    timeComplexity: "O(b^d)",
    spaceComplexity: "O(b^d)",
    frontierLabel: "Open Set",
    pseudocode: [
      "g[start] = 0; open.push((w * h(start), start))",
      "while open is not empty:",
      "  u = open.extractMinBy(g + w * h)",
      "  if u == goal: return reconstructPath(u)",
      "  for (v, weight) in neighbors(u):",
      "    if g[u] + weight < g[v]: open.push((g[v] + w * h(v), v))",
    ],
  },
  {
    id: "beam",
    title: "Beam Search (Memory-Bounded)",
    shortName: "Beam",
    category: "Informed",
    formula: "Top-k by h(n) per Level",
    timeComplexity: "O(k·b·d)",
    spaceComplexity: "O(k)",
    frontierLabel: "Beam (k)",
    pseudocode: [
      "beam = [start]",
      "while beam is not empty:",
      "  if goal in beam: return reconstructPath(goal)",
      "  candidates = all unvisited neighbors of beam",
      "  sort candidates by ascending h(n)",
      "  beam = candidates.slice(0, k)",
    ],
  },
  {
    id: "hill-climbing",
    title: "Hill Climbing (Steepest-Ascent)",
    shortName: "Hill Climb",
    category: "Informed",
    formula: "Pick strictly min h(neighbor)",
    timeComplexity: "O(d·b)",
    spaceComplexity: "O(1)",
    frontierLabel: "Current",
    pseudocode: [
      "curr = start",
      "loop:",
      "  if curr == goal: return FOUND",
      "  best = neighbor of curr with minimum h(n)",
      "  if h(best) >= h(curr): return LOCAL_OPTIMUM_STUCK",
      "  curr = best",
    ],
  },
  {
    id: "idastar",
    title: "IDA* (Iterative Deepening A*)",
    shortName: "IDA*",
    category: "Informed",
    formula: "DFS Contour f(n) ≤ Threshold",
    timeComplexity: "O(b^d)",
    spaceComplexity: "O(b·d)",
    frontierLabel: "Path Stack",
    pseudocode: [
      "threshold = h(start)",
      "loop:",
      "  t = search(start, g=0, threshold)",
      "  if t == FOUND: return path",
      "  if t == ∞: return NOT_FOUND",
      "  threshold = t // smallest pruned f(n)",
    ],
  },
];

// Scale factor ensures auto-generated edge weights are >= Euclidean heuristic h(n)
export const HEURISTIC_SCALE = 50;

export function computeHeuristic(a: GraphNode, goal: GraphNode): number {
  const dx = a.x - goal.x;
  const dy = a.y - goal.y;
  return Math.floor(Math.hypot(dx, dy) / HEURISTIC_SCALE);
}

export function computeAutoWeight(a: GraphNode, b: GraphNode): number {
  const dist = Math.hypot(a.x - b.x, a.y - b.y);
  return Math.max(1, Math.ceil(dist / HEURISTIC_SCALE));
}

export interface GraphPreset {
  nodes: GraphNode[];
  edges: GraphEdge[];
  defaultStart: number;
  defaultGoal: number;
}

export function getPresetGraph(preset: PresetId): GraphPreset {
  if (preset === "heuristic-trap") {
    return {
      defaultStart: 0,
      defaultGoal: 6,
      nodes: [
        { id: 0, label: "S", x: 110, y: 230 },
        { id: 1, label: "1", x: 340, y: 120 },
        { id: 2, label: "2", x: 580, y: 120 },
        { id: 3, label: "3", x: 250, y: 345 },
        { id: 4, label: "4", x: 470, y: 365 },
        { id: 5, label: "5", x: 660, y: 315 },
        { id: 6, label: "G", x: 785, y: 220 },
      ],
      edges: [
        { from: 0, to: 1, weight: 6 },
        { from: 1, to: 2, weight: 6 },
        { from: 2, to: 6, weight: 9 },
        { from: 0, to: 3, weight: 3 },
        { from: 3, to: 4, weight: 3 },
        { from: 4, to: 5, weight: 2 },
        { from: 5, to: 6, weight: 2 },
        { from: 1, to: 4, weight: 7 },
      ],
    };
  }

  if (preset === "local-optimum-trap") {
    return {
      defaultStart: 0,
      defaultGoal: 6,
      nodes: [
        { id: 0, label: "S", x: 115, y: 230 },
        { id: 1, label: "1", x: 290, y: 125 },
        { id: 2, label: "2", x: 560, y: 125 },
        { id: 3, label: "3", x: 230, y: 340 },
        { id: 4, label: "4", x: 430, y: 360 },
        { id: 5, label: "5", x: 630, y: 340 },
        { id: 6, label: "G", x: 780, y: 220 },
      ],
      edges: [
        { from: 0, to: 1, weight: 4 },
        { from: 1, to: 2, weight: 5 },
        { from: 0, to: 3, weight: 3 },
        { from: 3, to: 4, weight: 4 },
        { from: 4, to: 5, weight: 4 },
        { from: 5, to: 6, weight: 4 },
      ],
    };
  }

  if (preset === "simple-tree") {
    return {
      defaultStart: 0,
      defaultGoal: 7,
      nodes: [
        { id: 0, label: "0", x: 450, y: 80 },
        { id: 1, label: "1", x: 280, y: 195 },
        { id: 2, label: "2", x: 620, y: 195 },
        { id: 4, label: "4", x: 185, y: 335 },
        { id: 5, label: "5", x: 365, y: 335 },
        { id: 6, label: "6", x: 535, y: 335 },
        { id: 7, label: "7", x: 715, y: 335 },
      ],
      edges: [
        { from: 0, to: 1, weight: 4 },
        { from: 0, to: 2, weight: 4 },
        { from: 1, to: 4, weight: 4 },
        { from: 1, to: 5, weight: 4 },
        { from: 2, to: 6, weight: 4 },
        { from: 2, to: 7, weight: 4 },
      ],
    };
  }

  return {
    defaultStart: 0,
    defaultGoal: 7,
    nodes: [
      { id: 0, label: "0", x: 110, y: 225 },
      { id: 1, label: "1", x: 270, y: 105 },
      { id: 2, label: "2", x: 270, y: 345 },
      { id: 3, label: "3", x: 450, y: 105 },
      { id: 4, label: "4", x: 450, y: 225 },
      { id: 5, label: "5", x: 450, y: 345 },
      { id: 6, label: "6", x: 630, y: 145 },
      { id: 7, label: "7", x: 785, y: 225 },
    ],
    edges: [
      { from: 0, to: 1, weight: 5 },
      { from: 0, to: 2, weight: 4 },
      { from: 1, to: 3, weight: 4 },
      { from: 1, to: 4, weight: 5 },
      { from: 2, to: 4, weight: 4 },
      { from: 2, to: 5, weight: 4 },
      { from: 3, to: 6, weight: 4 },
      { from: 4, to: 6, weight: 5 },
      { from: 4, to: 5, weight: 3 },
      { from: 5, to: 7, weight: 8 },
      { from: 6, to: 7, weight: 4 },
    ],
  };
}

function buildAdjacency(
  nodes: GraphNode[],
  edges: GraphEdge[]
): Record<number, { to: number; weight: number }[]> {
  const adj: Record<number, { to: number; weight: number }[]> = {};
  for (const n of nodes) adj[n.id] = [];
  for (const e of edges) {
    if (adj[e.from]) adj[e.from].push({ to: e.to, weight: e.weight });
    if (adj[e.to]) adj[e.to].push({ to: e.from, weight: e.weight });
  }
  return adj;
}

function getEdgeWeight(edges: GraphEdge[], u: number, v: number): number {
  const found = edges.find(
    (e) => (e.from === u && e.to === v) || (e.from === v && e.to === u)
  );
  return found ? found.weight : 1;
}

function computePathCost(path: number[], edges: GraphEdge[]): number {
  let total = 0;
  for (let i = 0; i < path.length - 1; i++) {
    total += getEdgeWeight(edges, path[i], path[i + 1]);
  }
  return total;
}

export interface SearchRunOutput {
  frames: SearchFrame[];
  metrics: RunMetrics;
}

export function runSearchAlgorithm(
  algoId: AlgorithmId,
  graphNodes: GraphNode[],
  graphEdges: GraphEdge[],
  startId: number,
  goalId: number,
  config: SearchConfig,
  recordFrames: boolean = true
): SearchRunOutput {
  const meta = ALGORITHMS.find((a) => a.id === algoId)!;
  const goalNode = graphNodes.find((n) => n.id === goalId) || graphNodes[0];
  const adj = buildAdjacency(graphNodes, graphEdges);

  const hMap: Record<number, number> = {};
  for (const n of graphNodes) {
    hMap[n.id] = goalNode ? computeHeuristic(n, goalNode) : 0;
  }

  const labelOf = (id: number) =>
    graphNodes.find((n) => n.id === id)?.label ?? String(id);

  const vNodes: VisualNode[] = graphNodes.map((n) => ({
    ...n,
    status: n.id === startId ? "start" : n.id === goalId ? "goal" : "default",
    hCost: hMap[n.id],
  }));

  const vEdges: VisualEdge[] = graphEdges.map((e) => ({
    ...e,
    state: "default",
  }));

  const frames: SearchFrame[] = [];
  let expandedCount = 0;
  let maxFrontierSize = 1;
  let primitiveOps = 0;
  const topologyStats = computeTopologyStats(graphNodes, graphEdges);

  const getVNode = (id: number) => vNodes.find((n) => n.id === id);

  const highlightEdge = (
    u: number,
    v: number,
    state: VisualEdge["state"]
  ) => {
    for (const e of vEdges) {
      if ((e.from === u && e.to === v) || (e.from === v && e.to === u)) {
        e.state = state;
      } else if (e.state === "active") {
        e.state = "traversed";
      }
    }
  };

  const pushFrame = (
    frontierList: string[],
    statusText: string,
    codeLine: number,
    currentPathCost: number | null = null
  ) => {
    if (frontierList.length > maxFrontierSize) {
      maxFrontierSize = frontierList.length;
    }
    if (!recordFrames) return;
    frames.push({
      nodes: vNodes.map((n) => ({ ...n })),
      edges: vEdges.map((e) => ({ ...e })),
      expandedCount,
      frontierList: [...frontierList],
      statusText,
      codeLine,
      currentPathCost,
    });
  };

  const applyFinalPath = (path: number[]) => {
    for (const id of path) {
      const n = getVNode(id);
      if (n) n.status = "path";
    }
    for (let i = 0; i < path.length - 1; i++) {
      const u = path[i];
      const v = path[i + 1];
      for (const e of vEdges) {
        if ((e.from === u && e.to === v) || (e.from === v && e.to === u)) {
          e.state = "path";
        }
      }
    }
  };

  const buildResult = (
    found: boolean,
    path: number[],
    failureReason: string = ""
  ): SearchRunOutput => {
    const cost = found ? computePathCost(path, graphEdges) : null;
    const hops = found ? Math.max(0, path.length - 1) : 0;
    const totalOps = Math.max(expandedCount, primitiveOps);
    return {
      frames,
      metrics: {
        algoId,
        title: meta.title,
        shortName: meta.shortName,
        category: meta.category,
        found,
        failureReason,
        nodesExpanded: expandedCount,
        primitiveOps: totalOps,
        maxFrontierSize,
        pathCost: cost,
        pathLength: hops,
        path,
        isOptimal: false,
        timeComplexity: meta.timeComplexity,
        spaceComplexity: meta.spaceComplexity,
        complexity: evaluateAlgorithmComplexity(
          algoId,
          topologyStats,
          config,
          expandedCount,
          totalOps,
          hops,
          cost,
          found
        ),
      },
    };
  };

  pushFrame([], "Ready to start. Press Play or step through frames.", 0, null);

  if (!getVNode(startId) || !getVNode(goalId)) {
    return buildResult(false, [], "Invalid start or goal node");
  }

  const reconstructFromParent = (
    parent: Record<number, number | null>,
    endId: number
  ): number[] => {
    const path: number[] = [];
    let curr: number | null | undefined = endId;
    const guard = new Set<number>();
    while (curr !== null && curr !== undefined && !guard.has(curr)) {
      guard.add(curr);
      path.unshift(curr);
      curr = parent[curr];
    }
    return path;
  };

  // 1. BFS
  if (algoId === "bfs") {
    const queue: number[] = [startId];
    const visited = new Set<number>([startId]);
    const parent: Record<number, number | null> = { [startId]: null };
    pushFrame([labelOf(startId)], `Enqueued Start node ${labelOf(startId)}.`, 0);

    while (queue.length > 0) {
      maxFrontierSize = Math.max(maxFrontierSize, queue.length);
      const u = queue.shift()!;
      expandedCount++;
      primitiveOps++;
      const uNode = getVNode(u)!;
      uNode.status = "current";
      pushFrame(
        queue.map(labelOf),
        `Dequeued ${labelOf(u)} (FIFO). Checking if it is Goal ${labelOf(goalId)}.`,
        2
      );

      if (u === goalId) {
        const path = reconstructFromParent(parent, u);
        const cost = computePathCost(path, graphEdges);
        applyFinalPath(path);
        pushFrame(
          queue.map(labelOf),
          `Goal ${labelOf(goalId)} reached! Hops: ${path.length - 1}, Total Cost: ${cost}.`,
          3,
          cost
        );
        return buildResult(true, path);
      }

      for (const edge of adj[u] || []) {
        primitiveOps++;
        if (!visited.has(edge.to)) {
          visited.add(edge.to);
          parent[edge.to] = u;
          queue.push(edge.to);
          const vNode = getVNode(edge.to)!;
          if (edge.to !== goalId) vNode.status = "frontier";
          highlightEdge(u, edge.to, "active");
          pushFrame(
            queue.map(labelOf),
            `Discovered neighbor ${labelOf(edge.to)} from ${labelOf(u)}; appended to Queue.`,
            5
          );
        }
      }
      uNode.status = u === startId ? "start" : "visited";
    }
    pushFrame(
      [],
      `BFS exhausted all reachable nodes. Goal ${labelOf(goalId)} unreachable.`,
      1
    );
    return buildResult(false, [], "Goal unreachable");
  }

  // 2. DFS
  if (algoId === "dfs") {
    const stack: number[] = [startId];
    const visited = new Set<number>();
    const parent: Record<number, number | null> = { [startId]: null };
    pushFrame(
      [labelOf(startId)],
      `Pushed Start node ${labelOf(startId)} onto Stack.`,
      0
    );

    while (stack.length > 0) {
      maxFrontierSize = Math.max(maxFrontierSize, stack.length);
      const u = stack.pop()!;
      if (visited.has(u)) continue;
      visited.add(u);
      expandedCount++;
      primitiveOps++;

      const uNode = getVNode(u)!;
      uNode.status = "current";
      pushFrame(
        stack.map(labelOf),
        `Popped ${labelOf(u)} from LIFO Stack. Inspecting node...`,
        2
      );

      if (u === goalId) {
        const path = reconstructFromParent(parent, u);
        const cost = computePathCost(path, graphEdges);
        applyFinalPath(path);
        pushFrame(
          stack.map(labelOf),
          `Goal ${labelOf(goalId)} found via DFS! Path Cost: ${cost}.`,
          3,
          cost
        );
        return buildResult(true, path);
      }

      const neighbors = [...(adj[u] || [])].reverse();
      for (const edge of neighbors) {
        primitiveOps++;
        if (!visited.has(edge.to)) {
          parent[edge.to] = u;
          stack.push(edge.to);
          const vNode = getVNode(edge.to)!;
          if (edge.to !== goalId) vNode.status = "frontier";
          highlightEdge(u, edge.to, "active");
          pushFrame(
            stack.map(labelOf),
            `Pushed unvisited neighbor ${labelOf(edge.to)} onto Stack.`,
            5
          );
        }
      }
      uNode.status = u === startId ? "start" : "visited";
    }
    pushFrame([], `DFS finished. Goal ${labelOf(goalId)} unreachable.`, 1);
    return buildResult(false, [], "Goal unreachable");
  }

  // 3. UCS / A* / WEIGHTED A* / GREEDY BFS
  if (
    algoId === "ucs" ||
    algoId === "greedy-bfs" ||
    algoId === "astar" ||
    algoId === "weighted-astar"
  ) {
    const w = algoId === "weighted-astar" ? config.heuristicWeight : 1;
    const gScore: Record<number, number> = {};
    for (const n of graphNodes) gScore[n.id] = Infinity;
    gScore[startId] = 0;

    const parent: Record<number, number | null> = { [startId]: null };
    const closed = new Set<number>();

    const evalPriority = (id: number, g: number): number => {
      if (algoId === "ucs") return g;
      if (algoId === "greedy-bfs") return hMap[id];
      return Number((g + w * hMap[id]).toFixed(2));
    };

    const startF = evalPriority(startId, 0);
    const open: { id: number; f: number; g: number }[] = [
      { id: startId, f: startF, g: 0 },
    ];
    const startVN = getVNode(startId)!;
    startVN.gCost = 0;
    startVN.fCost = startF;

    const formatPQ = () =>
      [...open]
        .sort((a, b) => a.f - b.f)
        .map((x) => `${labelOf(x.id)}(${x.f})`);

    pushFrame(
      formatPQ(),
      `Inserted ${labelOf(startId)} into Priority Queue with priority ${startF}.`,
      0
    );

    while (open.length > 0) {
      open.sort((a, b) => a.f - b.f || hMap[a.id] - hMap[b.id]);
      maxFrontierSize = Math.max(maxFrontierSize, open.length);
      const curr = open.shift()!;

      if (closed.has(curr.id)) continue;
      closed.add(curr.id);
      expandedCount++;
      primitiveOps += Math.max(1, Math.ceil(Math.log2(open.length + 2)));

      const uNode = getVNode(curr.id)!;
      uNode.status = "current";
      uNode.gCost = curr.g;
      uNode.fCost = curr.f;

      pushFrame(
        formatPQ(),
        `Extracted min-priority node ${labelOf(curr.id)} (g=${curr.g}, h=${hMap[curr.id]}, f=${curr.f}).`,
        2
      );

      if (curr.id === goalId) {
        const path = reconstructFromParent(parent, curr.id);
        const cost = computePathCost(path, graphEdges);
        applyFinalPath(path);
        pushFrame(
          formatPQ(),
          `Goal ${labelOf(goalId)} reached! Final Path Cost = ${cost} (Expanded ${expandedCount} nodes).`,
          3,
          cost
        );
        return buildResult(true, path);
      }

      for (const edge of adj[curr.id] || []) {
        primitiveOps++;
        if (closed.has(edge.to)) continue;
        const tentativeG = curr.g + edge.weight;

        const shouldUpdate =
          algoId === "greedy-bfs"
            ? parent[edge.to] === undefined
            : tentativeG < gScore[edge.to];

        if (shouldUpdate) {
          gScore[edge.to] = tentativeG;
          parent[edge.to] = curr.id;
          const nextF = evalPriority(edge.to, tentativeG);
          open.push({ id: edge.to, f: nextF, g: tentativeG });

          const vNode = getVNode(edge.to)!;
          vNode.gCost = tentativeG;
          vNode.fCost = nextF;
          if (edge.to !== goalId) vNode.status = "frontier";
          highlightEdge(curr.id, edge.to, "active");

          pushFrame(
            formatPQ(),
            `Relaxed ${labelOf(curr.id)} → ${labelOf(edge.to)} (w=${edge.weight}): g=${tentativeG}, h=${hMap[edge.to]}, f=${nextF}.`,
            5
          );
        }
      }
      uNode.status = curr.id === startId ? "start" : "visited";
    }

    pushFrame(
      [],
      `Priority queue emptied. Goal ${labelOf(goalId)} is unreachable.`,
      1
    );
    return buildResult(false, [], "Goal unreachable");
  }

  // 4. DEPTH-LIMITED SEARCH (DLS) & ITERATIVE DEEPENING DFS (IDDFS)
  if (algoId === "dls" || algoId === "iddfs") {
    const minLimit = algoId === "dls" ? config.depthLimit : 0;
    const maxLimit =
      algoId === "dls" ? config.depthLimit : Math.max(1, graphNodes.length);

    let foundPath: number[] | null = null;
    let hitCutoff = false;

    for (let limit = minLimit; limit <= maxLimit; limit++) {
      if (algoId === "iddfs") {
        for (const n of vNodes) {
          n.status =
            n.id === startId ? "start" : n.id === goalId ? "goal" : "default";
        }
        for (const e of vEdges) e.state = "default";
        pushFrame(
          [`L=${limit}`],
          `IDDFS Iteration: Starting depth-limited pass with cutoff L = ${limit}.`,
          0
        );
      }

      const bestDepthReached: Record<number, number> = {};
      const activeStack: number[] = [];

      const runDLS = (u: number, depth: number, path: number[]): boolean => {
        activeStack.push(u);
        maxFrontierSize = Math.max(maxFrontierSize, activeStack.length);
        expandedCount++;
        primitiveOps++;

        const uNode = getVNode(u)!;
        uNode.status = "current";
        pushFrame(
          activeStack.map((id) => `${labelOf(id)}`),
          `Depth ${depth}/${limit}: Visiting node ${labelOf(u)}.`,
          1
        );

        if (u === goalId) {
          foundPath = [...path];
          return true;
        }

        if (depth >= limit) {
          hitCutoff = true;
          uNode.status = u === startId ? "start" : "visited";
          pushFrame(
            activeStack.map(labelOf),
            `Cutoff reached at node ${labelOf(u)} (depth ${depth} == limit ${limit}). Backtracking.`,
            2
          );
          activeStack.pop();
          return false;
        }

        bestDepthReached[u] = depth;

        for (const edge of adj[u] || []) {
          primitiveOps++;
          if (path.includes(edge.to)) continue;
          if (
            bestDepthReached[edge.to] !== undefined &&
            bestDepthReached[edge.to] <= depth + 1
          ) {
            continue;
          }
          highlightEdge(u, edge.to, "active");
          const vNode = getVNode(edge.to)!;
          if (edge.to !== goalId) vNode.status = "frontier";

          if (runDLS(edge.to, depth + 1, [...path, edge.to])) {
            return true;
          }
        }

        uNode.status = u === startId ? "start" : "visited";
        activeStack.pop();
        return false;
      };

      if (runDLS(startId, 0, [startId]) && foundPath) {
        const finalPath: number[] = foundPath;
        const cost = computePathCost(finalPath, graphEdges);
        applyFinalPath(finalPath);
        pushFrame(
          finalPath.map(labelOf),
          `Goal ${labelOf(goalId)} found at depth ${finalPath.length - 1} (Cost: ${cost})!`,
          1,
          cost
        );
        return buildResult(true, finalPath);
      }
    }

    const reason =
      algoId === "dls" && hitCutoff
        ? `Cutoff reached at L=${config.depthLimit}`
        : "Goal unreachable";
    pushFrame([], `${meta.shortName} stopped: ${reason}.`, 2);
    return buildResult(false, [], reason);
  }

  // 5. BIDIRECTIONAL BFS
  if (algoId === "bidirectional") {
    if (startId === goalId) {
      applyFinalPath([startId]);
      pushFrame([], "Start and Goal are identical.", 3, 0);
      return buildResult(true, [startId]);
    }

    const qStart: number[] = [startId];
    const qGoal: number[] = [goalId];
    const visStart = new Set<number>([startId]);
    const visGoal = new Set<number>([goalId]);
    const parStart: Record<number, number | null> = { [startId]: null };
    const parGoal: Record<number, number | null> = { [goalId]: null };

    const stitch = (meet: number): number[] => {
      const left = reconstructFromParent(parStart, meet);
      const right: number[] = [];
      let curr: number | null | undefined = parGoal[meet];
      const guard = new Set<number>();
      while (curr !== null && curr !== undefined && !guard.has(curr)) {
        guard.add(curr);
        right.push(curr);
        curr = parGoal[curr];
      }
      return [...left, ...right];
    };

    const frontierText = () => [
      ...qStart.map((x) => `S:${labelOf(x)}`),
      ...qGoal.map((x) => `G:${labelOf(x)}`),
    ];

    pushFrame(
      frontierText(),
      `Initialized dual frontiers from Start (${labelOf(startId)}) and Goal (${labelOf(goalId)}).`,
      0
    );

    while (qStart.length > 0 && qGoal.length > 0) {
      maxFrontierSize = Math.max(maxFrontierSize, qStart.length + qGoal.length);

      const uS = qStart.shift()!;
      expandedCount++;
      primitiveOps++;
      const uSNode = getVNode(uS)!;
      uSNode.status = "current";
      pushFrame(
        frontierText(),
        `Forward Frontier expanding ${labelOf(uS)}.`,
        2
      );

      for (const edge of adj[uS] || []) {
        primitiveOps++;
        if (!visStart.has(edge.to)) {
          visStart.add(edge.to);
          parStart[edge.to] = uS;
          highlightEdge(uS, edge.to, "active");

          if (visGoal.has(edge.to)) {
            const path = stitch(edge.to);
            const cost = computePathCost(path, graphEdges);
            applyFinalPath(path);
            pushFrame(
              frontierText(),
              `Frontiers met at node ${labelOf(edge.to)}! Stitched path cost: ${cost}.`,
              3,
              cost
            );
            return buildResult(true, path);
          }

          qStart.push(edge.to);
          getVNode(edge.to)!.status = "frontier";
        }
      }
      uSNode.status = uS === startId ? "start" : "visited";

      if (qGoal.length === 0) break;
      const uG = qGoal.shift()!;
      expandedCount++;
      primitiveOps++;
      const uGNode = getVNode(uG)!;
      uGNode.status = "current";
      pushFrame(
        frontierText(),
        `Backward Frontier expanding ${labelOf(uG)}.`,
        4
      );

      for (const edge of adj[uG] || []) {
        primitiveOps++;
        if (!visGoal.has(edge.to)) {
          visGoal.add(edge.to);
          parGoal[edge.to] = uG;
          highlightEdge(uG, edge.to, "active");

          if (visStart.has(edge.to)) {
            const path = stitch(edge.to);
            const cost = computePathCost(path, graphEdges);
            applyFinalPath(path);
            pushFrame(
              frontierText(),
              `Backward frontier collided with Forward frontier at ${labelOf(edge.to)}! Cost: ${cost}.`,
              5,
              cost
            );
            return buildResult(true, path);
          }

          qGoal.push(edge.to);
          getVNode(edge.to)!.status = "frontier";
        }
      }
      uGNode.status = uG === goalId ? "goal" : "visited";
    }

    pushFrame(
      [],
      "Frontiers exhausted without intersecting. Goal unreachable.",
      1
    );
    return buildResult(false, [], "Goal unreachable");
  }

  // 6. BEAM SEARCH
  if (algoId === "beam") {
    const k = Math.max(1, config.beamWidth);
    let beam: number[] = [startId];
    const visited = new Set<number>([startId]);
    const parent: Record<number, number | null> = { [startId]: null };

    pushFrame(
      beam.map((id) => `${labelOf(id)}(h=${hMap[id]})`),
      `Initialized Beam Search with beam width k = ${k}.`,
      0
    );

    while (beam.length > 0) {
      maxFrontierSize = Math.max(maxFrontierSize, beam.length);
      const candidates: number[] = [];

      for (const u of beam) {
        expandedCount++;
        primitiveOps++;
        const uNode = getVNode(u)!;
        uNode.status = "current";
        pushFrame(
          beam.map((id) => `${labelOf(id)}(h=${hMap[id]})`),
          `Expanding beam member ${labelOf(u)} (h=${hMap[u]}).`,
          2
        );

        if (u === goalId) {
          const path = reconstructFromParent(parent, u);
          const cost = computePathCost(path, graphEdges);
          applyFinalPath(path);
          pushFrame(
            beam.map(labelOf),
            `Goal ${labelOf(goalId)} found in beam! Path Cost: ${cost}.`,
            2,
            cost
          );
          return buildResult(true, path);
        }

        for (const edge of adj[u] || []) {
          primitiveOps++;
          if (!visited.has(edge.to)) {
            visited.add(edge.to);
            parent[edge.to] = u;
            candidates.push(edge.to);
            highlightEdge(u, edge.to, "active");
          }
        }
        uNode.status = u === startId ? "start" : "visited";
      }

      candidates.sort((a, b) => hMap[a] - hMap[b]);
      primitiveOps += candidates.length;
      beam = candidates.slice(0, k);
      for (const id of beam) {
        if (id !== goalId) getVNode(id)!.status = "frontier";
      }

      pushFrame(
        beam.map((id) => `${labelOf(id)}(h=${hMap[id]})`),
        `Pruned ${candidates.length} candidates down to top k=${k} by lowest h(n).`,
        5
      );
    }

    pushFrame(
      [],
      `Beam emptied before reaching Goal (width k=${k} pruned the valid path).`,
      5
    );
    return buildResult(false, [], `Pruned by beam width k=${k}`);
  }

  // 7. HILL CLIMBING (STEEPEST ASCENT)
  if (algoId === "hill-climbing") {
    let curr = startId;
    const path: number[] = [startId];
    const visited = new Set<number>([startId]);

    while (true) {
      expandedCount++;
      primitiveOps++;
      const currNode = getVNode(curr)!;
      currNode.status = "current";
      pushFrame(
        [`${labelOf(curr)}(h=${hMap[curr]})`],
        `Evaluating neighbors of ${labelOf(curr)} (current h=${hMap[curr]}).`,
        2
      );

      if (curr === goalId) {
        const cost = computePathCost(path, graphEdges);
        applyFinalPath(path);
        pushFrame(
          [`${labelOf(curr)}(h=0)`],
          `Hill Climbing reached Goal ${labelOf(goalId)}! Path Cost: ${cost}.`,
          2,
          cost
        );
        return buildResult(true, path);
      }

      let bestNeighbor: number | null = null;
      let bestH = hMap[curr];

      for (const edge of adj[curr] || []) {
        primitiveOps++;
        if (visited.has(edge.to)) continue;
        if (hMap[edge.to] < bestH) {
          bestH = hMap[edge.to];
          bestNeighbor = edge.to;
        }
      }

      if (bestNeighbor === null) {
        currNode.status = "stuck";
        pushFrame(
          [`STUCK @ ${labelOf(curr)}`],
          `Local Optimum Trap! No neighbor of ${labelOf(curr)} improves h=${hMap[curr]}.`,
          4
        );
        return buildResult(
          false,
          [],
          `Stuck at local optimum (${labelOf(curr)})`
        );
      }

      currNode.status = curr === startId ? "start" : "visited";
      highlightEdge(curr, bestNeighbor, "active");
      curr = bestNeighbor;
      visited.add(curr);
      path.push(curr);
      pushFrame(
        [`${labelOf(curr)}(h=${hMap[curr]})`],
        `Steepest descent step to ${labelOf(curr)} (h dropped to ${hMap[curr]}).`,
        5
      );
    }
  }

  // 8. IDA* (ITERATIVE DEEPENING A*)
  let threshold = hMap[startId];
  let foundPath: number[] | null = null;

  for (let iter = 0; iter < 40; iter++) {
    for (const n of vNodes) {
      n.status =
        n.id === startId ? "start" : n.id === goalId ? "goal" : "default";
    }
    for (const e of vEdges) e.state = "default";

    pushFrame(
      [`f-limit=${threshold}`],
      `IDA* Pass ${iter + 1}: Searching contour with f(n) ≤ ${threshold}.`,
      0
    );

    const pathStack: number[] = [startId];

    const dfsContour = (u: number, g: number): number => {
      const f = g + hMap[u];
      primitiveOps++;
      if (f > threshold) {
        return f;
      }

      expandedCount++;
      maxFrontierSize = Math.max(maxFrontierSize, pathStack.length);
      const uNode = getVNode(u)!;
      uNode.status = "current";
      uNode.gCost = g;
      uNode.fCost = f;

      pushFrame(
        pathStack.map(labelOf),
        `IDA* (limit ${threshold}): Visiting ${labelOf(u)} with g=${g}, h=${hMap[u]}, f=${f}.`,
        2
      );

      if (u === goalId) {
        foundPath = [...pathStack];
        return -1;
      }

      let minPruned = Infinity;
      const orderedNeighbors = [...(adj[u] || [])].sort(
        (a, b) => g + a.weight + hMap[a.to] - (g + b.weight + hMap[b.to])
      );

      for (const edge of orderedNeighbors) {
        if (pathStack.includes(edge.to)) continue;
        pathStack.push(edge.to);
        highlightEdge(u, edge.to, "active");
        const t = dfsContour(edge.to, g + edge.weight);
        if (t === -1) return -1;
        if (t < minPruned) minPruned = t;
        pathStack.pop();
      }

      uNode.status = u === startId ? "start" : "visited";
      return minPruned;
    };

    const nextThreshold = dfsContour(startId, 0);
    if (nextThreshold === -1 && foundPath) {
      const finalPath: number[] = foundPath;
      const cost = computePathCost(finalPath, graphEdges);
      applyFinalPath(finalPath);
      pushFrame(
        finalPath.map(labelOf),
        `IDA* found Goal ${labelOf(goalId)}! Optimal Cost = ${cost}.`,
        3,
        cost
      );
      return buildResult(true, finalPath);
    }

    if (nextThreshold === Infinity) {
      pushFrame([], `IDA* exhausted search space. Goal unreachable.`, 4);
      return buildResult(false, [], "Goal unreachable");
    }

    pushFrame(
      [`next=${nextThreshold}`],
      `Contour f ≤ ${threshold} exhausted. Raising threshold to minimum pruned f = ${nextThreshold}.`,
      5
    );
    threshold = nextThreshold;
  }

  return buildResult(false, [], "Iteration cap exceeded");
}

function checkHeuristicAdmissibility(
  nodes: GraphNode[],
  edges: GraphEdge[],
  goalId: number
): boolean {
  const goalNode = nodes.find((n) => n.id === goalId);
  if (!goalNode) return true;
  const adj = buildAdjacency(nodes, edges);

  const trueDist: Record<number, number> = {};
  for (const n of nodes) trueDist[n.id] = Infinity;
  trueDist[goalId] = 0;

  const pq: { id: number; d: number }[] = [{ id: goalId, d: 0 }];
  const visited = new Set<number>();

  while (pq.length > 0) {
    pq.sort((a, b) => a.d - b.d);
    const curr = pq.shift()!;
    if (visited.has(curr.id)) continue;
    visited.add(curr.id);

    for (const edge of adj[curr.id] || []) {
      const nd = curr.d + edge.weight;
      if (nd < trueDist[edge.to]) {
        trueDist[edge.to] = nd;
        pq.push({ id: edge.to, d: nd });
      }
    }
  }

  for (const n of nodes) {
    if (trueDist[n.id] < Infinity) {
      const h = computeHeuristic(n, goalNode);
      if (h > trueDist[n.id]) {
        return false;
      }
    }
  }
  return true;
}

export function runFullBenchmark(
  nodes: GraphNode[],
  edges: GraphEdge[],
  startId: number,
  goalId: number,
  config: SearchConfig
): BenchmarkReport {
  const topologyStats = computeTopologyStats(nodes, edges);

  const results: RunMetrics[] = ALGORITHMS.map(
    (algo) =>
      runSearchAlgorithm(
        algo.id,
        nodes,
        edges,
        startId,
        goalId,
        config,
        false
      ).metrics
  );

  const ucsResult = results.find((r) => r.algoId === "ucs");
  const trueOptimalCost =
    ucsResult && ucsResult.found ? ucsResult.pathCost : null;

  for (const r of results) {
    r.isOptimal =
      r.found && trueOptimalCost !== null && r.pathCost === trueOptimalCost;
    r.complexity = evaluateAlgorithmComplexity(
      r.algoId,
      topologyStats,
      config,
      r.nodesExpanded,
      r.primitiveOps,
      r.pathLength,
      trueOptimalCost,
      r.found
    );
  }

  const uniqueWeights = new Set(edges.map((e) => e.weight));
  const isWeightedGraph = uniqueWeights.size > 1;
  const isHeuristicAdmissible = checkHeuristicAdmissibility(
    nodes,
    edges,
    goalId
  );

  const optimalSolvers = results
    .filter((r) => r.isOptimal)
    .sort(
      (a, b) =>
        a.nodesExpanded - b.nodesExpanded ||
        a.maxFrontierSize - b.maxFrontierSize
    );

  const bestAlgo = optimalSolvers[0] || results.find((r) => r.found) || null;

  const verdictReasons: string[] = [];
  let verdictHeadline = "No path exists between Start and Goal on this graph.";

  if (bestAlgo && trueOptimalCost !== null) {
    verdictHeadline = `${bestAlgo.title} is the best fit for this problem (Optimal Cost: ${trueOptimalCost}, Expanded: ${bestAlgo.nodesExpanded} nodes).`;

    if (isWeightedGraph) {
      verdictReasons.push(
        `This graph has varying edge weights (${Math.min(...uniqueWeights)} to ${Math.max(...uniqueWeights)}), so unweighted searches like BFS and Bidirectional BFS do not guarantee minimum cost.`
      );
    } else {
      verdictReasons.push(
        `All edges share uniform weight (${edges[0]?.weight ?? 1}), making hop-count and path-cost equivalent.`
      );
    }

    if (isHeuristicAdmissible) {
      verdictReasons.push(
        `The Euclidean heuristic h(n) is admissible (h(n) ≤ h*(n) everywhere), guaranteeing A* and IDA* find the provably optimal path while pruning irrelevant branches.`
      );
    } else {
      verdictReasons.push(
        `Warning: Custom low edge weights broke heuristic admissibility (some h(n) > true cost h*(n)). Only Uniform Cost Search (UCS) is mathematically guaranteed optimal here.`
      );
    }

    const greedy = results.find((r) => r.algoId === "greedy-bfs");
    if (
      greedy &&
      greedy.found &&
      !greedy.isOptimal &&
      greedy.pathCost !== null
    ) {
      verdictReasons.push(
        `Greedy Best-First Search fell for a heuristic trap: it returned a suboptimal cost of ${greedy.pathCost} instead of ${trueOptimalCost} because it ignores accumulated cost g(n).`
      );
    }

    const hill = results.find((r) => r.algoId === "hill-climbing");
    if (hill && !hill.found) {
      verdictReasons.push(
        `Hill Climbing failed (${hill.failureReason}), illustrating why purely local search cannot cross heuristic valleys without backtracking.`
      );
    }

    if (
      ucsResult &&
      bestAlgo.algoId !== "ucs" &&
      ucsResult.nodesExpanded > bestAlgo.nodesExpanded
    ) {
      verdictReasons.push(
        `${bestAlgo.shortName} saved ${ucsResult.nodesExpanded - bestAlgo.nodesExpanded} node expansions compared to blind Uniform Cost Search (${ucsResult.nodesExpanded} expanded).`
      );
    }
  }

  return {
    results,
    topologyStats,
    trueOptimalCost,
    isWeightedGraph,
    isHeuristicAdmissible,
    bestAlgo,
    verdictHeadline,
    verdictReasons,
  };
}
