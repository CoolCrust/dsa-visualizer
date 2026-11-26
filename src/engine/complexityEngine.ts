import { AlgorithmId, GraphEdge, GraphNode, SearchConfig } from "./sortingEngine";

export interface TopologyStats {
  vertices: number;
  edges: number;
  branchingFactor: number;
  minEdgeCost: number;
  maxDepth: number;
}

export interface ComplexityAnalysis {
  bigO: string;
  spaceBigO: string;
  substitutedFormula: string;
  theoreticalBoundOps: number;
  actualOps: number;
  effectiveBranchingFactor: number;
  empiricalBehavior: string;
}

export function computeTopologyStats(
  nodes: GraphNode[],
  edges: GraphEdge[]
): TopologyStats {
  const vertices = nodes.length;
  const edgeCount = edges.length;
  const branchingFactor =
    vertices > 0 ? Number(((2 * edgeCount) / vertices).toFixed(2)) : 0;
  const minEdgeCost =
    edgeCount > 0 ? Math.max(1, Math.min(...edges.map((e) => e.weight))) : 1;
  const maxDepth = Math.max(1, vertices - 1);

  return {
    vertices,
    edges: edgeCount,
    branchingFactor,
    minEdgeCost,
    maxDepth,
  };
}

/**
 * Solves N = b* + (b*)^2 + ... + (b*)^d for b* using binary search (bisection),
 * matching Russell & Norvig's Effective Branching Factor metric (Section 3.6).
 */
export function solveEffectiveBranchingFactor(
  nodesExpanded: number,
  solutionDepth: number
): number {
  if (nodesExpanded <= 0 || solutionDepth <= 0) return 0;
  if (solutionDepth === 1) return Number(nodesExpanded.toFixed(2));

  let low = 0.0;
  let high = Math.max(2.0, nodesExpanded);

  for (let iter = 0; iter < 50; iter++) {
    const mid = (low + high) / 2;
    let sum = 0;
    let power = 1;
    for (let i = 1; i <= solutionDepth; i++) {
      power *= mid;
      sum += power;
    }
    if (sum < nodesExpanded) {
      low = mid;
    } else {
      high = mid;
    }
  }

  return Number(((low + high) / 2).toFixed(2));
}

export function evaluateAlgorithmComplexity(
  algoId: AlgorithmId,
  stats: TopologyStats,
  config: SearchConfig,
  nodesExpanded: number,
  actualOps: number,
  solutionDepth: number,
  optimalCost: number | null,
  found: boolean
): ComplexityAnalysis {
  const b = Math.max(1, stats.branchingFactor);
  const bStr = stats.branchingFactor.toFixed(2);
  const d = found && solutionDepth > 0 ? solutionDepth : Math.max(1, Math.min(4, stats.maxDepth));
  const m = stats.maxDepth;
  const cStar = optimalCost ?? d * stats.minEdgeCost;
  const eps = stats.minEdgeCost;

  let bigO = "O(b^d)";
  let spaceBigO = "O(b^d)";
  let substitutedFormula = `${bStr}^${d}`;
  let theoreticalBoundOps = Math.round(Math.pow(b, d));

  switch (algoId) {
    case "bfs":
      bigO = "O(b^d)";
      spaceBigO = "O(b^d)";
      substitutedFormula = `${bStr}^${d}`;
      theoreticalBoundOps = Math.round(Math.pow(b, d));
      break;

    case "dfs":
      bigO = "O(b^m)";
      spaceBigO = "O(b·m)";
      substitutedFormula = `${bStr}^${m}`;
      theoreticalBoundOps = Math.round(Math.pow(b, Math.min(m, 12)));
      break;

    case "ucs": {
      const exp = 1 + Math.floor(cStar / eps);
      bigO = "O(b^(1 + ⌊C*/ε⌋))";
      spaceBigO = "O(b^(1 + ⌊C*/ε⌋))";
      substitutedFormula = `${bStr}^(1 + ⌊${cStar}/${eps}⌋) = ${bStr}^${exp}`;
      theoreticalBoundOps = Math.round(Math.pow(b, Math.min(exp, 12)));
      break;
    }

    case "dls": {
      const L = config.depthLimit;
      bigO = "O(b^L)";
      spaceBigO = "O(b·L)";
      substitutedFormula = `${bStr}^${L}`;
      theoreticalBoundOps = Math.round(Math.pow(b, Math.min(L, 12)));
      break;
    }

    case "iddfs": {
      bigO = "O(b^d)";
      spaceBigO = "O(b·d)";
      let total = 0;
      for (let i = 0; i <= d; i++) {
        total += (d + 1 - i) * Math.pow(b, i);
      }
      substitutedFormula = `Σ(d+1-i)·${bStr}^i (d=${d})`;
      theoreticalBoundOps = Math.round(total);
      break;
    }

    case "bidirectional": {
      const halfD = Number((d / 2).toFixed(1));
      bigO = "O(2·b^(d/2))";
      spaceBigO = "O(b^(d/2))";
      substitutedFormula = `2·(${bStr}^${halfD})`;
      theoreticalBoundOps = Math.round(2 * Math.pow(b, d / 2));
      break;
    }

    case "greedy-bfs":
      bigO = "O(b^m) worst";
      spaceBigO = "O(b^m)";
      substitutedFormula = `${bStr}^${m} worst (${d} ideal)`;
      theoreticalBoundOps = Math.round(Math.pow(b, Math.min(m, 12)));
      break;

    case "astar":
    case "weighted-astar":
    case "idastar": {
      const bStar = solveEffectiveBranchingFactor(nodesExpanded, d);
      const effB = bStar > 0 ? bStar : b;
      bigO = algoId === "idastar" ? "O((b*)^d)" : "O((b*)^d)";
      spaceBigO = algoId === "idastar" ? "O(b*·d)" : "O((b*)^d)";
      substitutedFormula = `(${effB.toFixed(2)})^${d} [b*=${effB.toFixed(2)}]`;
      theoreticalBoundOps = Math.max(actualOps, Math.round(Math.pow(effB, d)));
      break;
    }

    case "beam": {
      const k = config.beamWidth;
      bigO = "O(k·b·d)";
      spaceBigO = "O(k)";
      substitutedFormula = `${k} × ${bStr} × ${d}`;
      theoreticalBoundOps = Math.round(k * b * d);
      break;
    }

    case "hill-climbing":
      bigO = "O(b·d)";
      spaceBigO = "O(1)";
      substitutedFormula = `${bStr} × ${d}`;
      theoreticalBoundOps = Math.round(b * d);
      break;
  }

  const effectiveBranchingFactor = found
    ? solveEffectiveBranchingFactor(nodesExpanded, solutionDepth)
    : 0;

  const linearGraphWork = Math.max(1, stats.vertices + stats.edges);
  let empiricalBehavior = "Θ(|V| + |E|) graph-linear";
  if (actualOps <= d * 2 + 1) {
    empiricalBehavior = "Θ(d) direct heuristic path";
  } else if (actualOps < linearGraphWork) {
    empiricalBehavior = "sub-linear (pruned search space)";
  } else if (actualOps <= linearGraphWork * 1.6) {
    empiricalBehavior = "Θ(|V| + |E|) linear traversal";
  } else {
    empiricalBehavior = "Ω(|V| log |V|) re-expansion / PQ overhead";
  }

  return {
    bigO,
    spaceBigO,
    substitutedFormula,
    theoreticalBoundOps: Math.max(1, theoreticalBoundOps),
    actualOps,
    effectiveBranchingFactor,
    empiricalBehavior,
  };
}
