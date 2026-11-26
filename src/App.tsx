import React, { useState, useEffect, useMemo, useRef } from "react";
import {
  ALGORITHMS,
  AlgorithmId,
  PresetId,
  GraphNode,
  GraphEdge,
  getPresetGraph,
  computeAutoWeight,
  runSearchAlgorithm,
  runFullBenchmark,
} from "./engine/sortingEngine";
import MazeArena from "./components/MazeArena";
import "./App.css";

type EditMode = "interact" | "add-node" | "add-edge" | "delete";

export default function App() {
  const initial = useMemo(() => getPresetGraph("heuristic-trap"), []);

  const [algoId, setAlgoId] = useState<AlgorithmId>("astar");
  const [presetId, setPresetId] = useState<PresetId>("heuristic-trap");
  const [nodes, setNodes] = useState<GraphNode[]>(initial.nodes);
  const [edges, setEdges] = useState<GraphEdge[]>(initial.edges);
  const [startId, setStartId] = useState<number>(initial.defaultStart);
  const [goalId, setGoalId] = useState<number>(initial.defaultGoal);

  // Interactive Canvas State
  const [editMode, setEditMode] = useState<EditMode>("interact");
  const [selectedNodeId, setSelectedNodeId] = useState<number | null>(null);
  const [edgeSourceId, setEdgeSourceId] = useState<number | null>(null);
  const [autoWire, setAutoWire] = useState<boolean>(true);
  const [draggingNodeId, setDraggingNodeId] = useState<number | null>(null);
  const [edgeWeightMode, setEdgeWeightMode] = useState<"auto" | "custom">("auto");
  const [customWeight, setCustomWeight] = useState<number>(5);

  // Algorithm Hyperparameters
  const [depthLimit, setDepthLimit] = useState<number>(3);
  const [beamWidth, setBeamWidth] = useState<number>(2);
  const [heuristicWeight, setHeuristicWeight] = useState<number>(2.0);

  // Playback & View Modes
  const [currentStep, setCurrentStep] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [liveSolve, setLiveSolve] = useState<boolean>(true);
  const [speedMs, setSpeedMs] = useState<number>(750);
  const [activeView, setActiveView] = useState<"canvas" | "maze" | "benchmark">(
    "canvas"
  );
  const [showTrace, setShowTrace] = useState<boolean>(true);

  const svgRef = useRef<SVGSVGElement | null>(null);
  const didDragRef = useRef<boolean>(false);

  const activeAlgo = useMemo(
    () => ALGORITHMS.find((a) => a.id === algoId) || ALGORITHMS[0],
    [algoId]
  );

  const config = useMemo(
    () => ({ depthLimit, beamWidth, heuristicWeight }),
    [depthLimit, beamWidth, heuristicWeight]
  );

  const loadPreset = (id: PresetId) => {
    const g = getPresetGraph(id);
    setPresetId(id);
    setNodes(g.nodes);
    setEdges(g.edges);
    setStartId(g.defaultStart);
    setGoalId(g.defaultGoal);
    setSelectedNodeId(null);
    setEdgeSourceId(null);
    setIsPlaying(false);
  };

  const runOutput = useMemo(
    () => runSearchAlgorithm(algoId, nodes, edges, startId, goalId, config, true),
    [algoId, nodes, edges, startId, goalId, config]
  );

  const benchmark = useMemo(
    () => runFullBenchmark(nodes, edges, startId, goalId, config),
    [nodes, edges, startId, goalId, config]
  );

  const frames = runOutput.frames;

  useEffect(() => {
    if (isPlaying) return;
    if (liveSolve) {
      setCurrentStep(Math.max(0, frames.length - 1));
    } else {
      setCurrentStep(0);
    }
  }, [frames, liveSolve, isPlaying]);

  useEffect(() => {
    if (!isPlaying) return;
    if (currentStep >= frames.length - 1) {
      setIsPlaying(false);
      return;
    }
    const timer = setTimeout(() => {
      setCurrentStep((prev) => prev + 1);
    }, speedMs);
    return () => clearTimeout(timer);
  }, [isPlaying, currentStep, frames.length, speedMs]);

  const currentFrame =
    frames[Math.min(currentStep, frames.length - 1)] || frames[0];

  const clientToSvgCoords = (
    clientX: number,
    clientY: number
  ): { x: number; y: number } | null => {
    const svg = svgRef.current;
    if (!svg) return null;
    const pt = svg.createSVGPoint();
    pt.x = clientX;
    pt.y = clientY;
    const ctm = svg.getScreenCTM();
    if (!ctm) return null;
    const transformed = pt.matrixTransform(ctm.inverse());
    return {
      x: Math.round(Math.max(50, Math.min(850, transformed.x))),
      y: Math.round(Math.max(50, Math.min(400, transformed.y))),
    };
  };

  const spawnNodeAt = (x: number, y: number) => {
    const nextId =
      nodes.length > 0 ? Math.max(...nodes.map((n) => n.id)) + 1 : 0;
    const newNode: GraphNode = {
      id: nextId,
      label: String(nextId),
      x,
      y,
    };

    setNodes((prev) => [...prev, newNode]);
    setSelectedNodeId(nextId);

    if (autoWire && nodes.length > 0) {
      let anchor = nodes.find((n) => n.id === selectedNodeId);
      if (!anchor) {
        anchor = [...nodes].sort(
          (a, b) =>
            Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y)
        )[0];
      }
      const weight =
        edgeWeightMode === "auto"
          ? computeAutoWeight(anchor, newNode)
          : Math.max(1, customWeight);

      setEdges((prev) => [
        ...prev,
        { from: anchor!.id, to: newNode.id, weight },
      ]);
    }
  };

  const handleCanvasClick = (e: React.MouseEvent<SVGSVGElement>) => {
    if (editMode === "add-node") {
      const coords = clientToSvgCoords(e.clientX, e.clientY);
      if (coords) spawnNodeAt(coords.x, coords.y);
      return;
    }
    setSelectedNodeId(null);
    setEdgeSourceId(null);
  };

  const handleCanvasDoubleClick = (e: React.MouseEvent<SVGSVGElement>) => {
    const coords = clientToSvgCoords(e.clientX, e.clientY);
    if (coords) spawnNodeAt(coords.x, coords.y);
  };

  const handleNodePointerDown = (
    e: React.PointerEvent<SVGGElement>,
    nodeId: number
  ) => {
    e.stopPropagation();
    didDragRef.current = false;
    if (editMode === "interact" && !e.shiftKey) {
      setDraggingNodeId(nodeId);
      (e.currentTarget as Element).setPointerCapture(e.pointerId);
    }
  };

  const handleNodePointerMove = (e: React.PointerEvent<SVGGElement>) => {
    if (draggingNodeId === null) return;
    didDragRef.current = true;
    const coords = clientToSvgCoords(e.clientX, e.clientY);
    if (!coords) return;

    setNodes((prev) =>
      prev.map((n) =>
        n.id === draggingNodeId ? { ...n, x: coords.x, y: coords.y } : n
      )
    );
  };

  const handleNodePointerUp = (e: React.PointerEvent<SVGGElement>) => {
    if (draggingNodeId !== null) {
      setDraggingNodeId(null);
      try {
        (e.currentTarget as Element).releasePointerCapture(e.pointerId);
      } catch {
        // Ignore if capture already released
      }
    }
  };

  const wireEdgeBetween = (uId: number, vId: number) => {
    if (uId === vId) return;
    const srcNode = nodes.find((n) => n.id === uId);
    const dstNode = nodes.find((n) => n.id === vId);
    if (!srcNode || !dstNode) return;

    const weight =
      edgeWeightMode === "auto"
        ? computeAutoWeight(srcNode, dstNode)
        : Math.max(1, customWeight);

    setEdges((prev) => {
      const filtered = prev.filter(
        (ed) =>
          !(
            (ed.from === uId && ed.to === vId) ||
            (ed.from === vId && ed.to === uId)
          )
      );
      return [...filtered, { from: uId, to: vId, weight }];
    });
  };

  const handleNodeClick = (e: React.MouseEvent, nodeId: number) => {
    e.stopPropagation();
    if (didDragRef.current) {
      didDragRef.current = false;
      return;
    }

    if (editMode === "delete") {
      if (nodes.length <= 2) return;
      const remaining = nodes.filter((n) => n.id !== nodeId);
      setNodes(remaining);
      setEdges((prev) =>
        prev.filter((ed) => ed.from !== nodeId && ed.to !== nodeId)
      );
      if (startId === nodeId) setStartId(remaining[0].id);
      if (goalId === nodeId) setGoalId(remaining[remaining.length - 1].id);
      if (selectedNodeId === nodeId) setSelectedNodeId(null);
      if (edgeSourceId === nodeId) setEdgeSourceId(null);
      return;
    }

    if (editMode === "add-edge" || e.shiftKey) {
      if (edgeSourceId === null) {
        setEdgeSourceId(nodeId);
        setSelectedNodeId(nodeId);
        return;
      }
      if (edgeSourceId === nodeId) {
        setEdgeSourceId(null);
        return;
      }
      wireEdgeBetween(edgeSourceId, nodeId);
      setEdgeSourceId(null);
      setSelectedNodeId(nodeId);
      return;
    }

    setSelectedNodeId(nodeId);
  };

  const handleEdgeClick = (e: React.MouseEvent, from: number, to: number) => {
    e.stopPropagation();
    if (editMode === "delete") {
      setEdges((prev) =>
        prev.filter((ed) => !(ed.from === from && ed.to === to))
      );
      return;
    }
    const delta = e.shiftKey || e.altKey ? -1 : 1;
    setEdges((prev) =>
      prev.map((ed) =>
        ed.from === from && ed.to === to
          ? { ...ed, weight: Math.max(1, ed.weight + delta) }
          : ed
      )
    );
  };

  const handleEdgeContextMenu = (
    e: React.MouseEvent,
    from: number,
    to: number
  ) => {
    e.preventDefault();
    e.stopPropagation();
    setEdges((prev) =>
      prev.map((ed) =>
        ed.from === from && ed.to === to
          ? { ...ed, weight: Math.max(1, ed.weight - 1) }
          : ed
      )
    );
  };

  const maxExpandedInBench = Math.max(
    ...benchmark.results.map((r) => r.nodesExpanded),
    1
  );

  const selectedVisualNode = currentFrame.nodes.find(
    (n) => n.id === selectedNodeId
  );

  return (
    <div className="te-app">
      {/* Top Navigation Bar */}
      <header className="te-topbar">
        <div className="te-topbar-inner">
          <div className="te-wordmark">visualize dsa</div>

          <nav className="te-nav-items" aria-label="Primary Navigation">
            <button
              className={`te-nav-entry ${
                activeView === "canvas" && activeAlgo.category === "Uninformed"
                  ? "active"
                  : ""
              }`}
              onClick={() => {
                setActiveView("canvas");
                if (activeAlgo.category !== "Uninformed") setAlgoId("bfs");
              }}
            >
              <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                <rect
                  x="2.5"
                  y="2.5"
                  width="15"
                  height="15"
                  stroke="currentColor"
                  strokeWidth="1"
                />
                <line
                  x1="2.5"
                  y1="10"
                  x2="17.5"
                  y2="10"
                  stroke="currentColor"
                  strokeWidth="1"
                />
              </svg>
              <span>uninformed</span>
            </button>

            <button
              className={`te-nav-entry ${
                activeView === "canvas" && activeAlgo.category === "Informed"
                  ? "active"
                  : ""
              }`}
              onClick={() => {
                setActiveView("canvas");
                if (activeAlgo.category !== "Informed") setAlgoId("astar");
              }}
            >
              <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                <polygon
                  points="10,2.5 17.5,17.5 2.5,17.5"
                  stroke="currentColor"
                  strokeWidth="1"
                />
              </svg>
              <span>informed</span>
            </button>

            <button
              className={`te-nav-entry ${activeView === "maze" ? "active" : ""}`}
              onClick={() => setActiveView("maze")}
            >
              <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                <rect
                  x="2.5"
                  y="2.5"
                  width="15"
                  height="15"
                  stroke="currentColor"
                  strokeWidth="1"
                />
                <path
                  d="M2.5 8H11V14H17.5"
                  stroke="currentColor"
                  strokeWidth="1"
                />
              </svg>
              <span>maze lab</span>
            </button>

            <button
              className={`te-nav-entry ${
                activeView === "benchmark" ? "active" : ""
              }`}
              onClick={() => setActiveView("benchmark")}
            >
              <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                <line
                  x1="4"
                  y1="17"
                  x2="4"
                  y2="9"
                  stroke="currentColor"
                  strokeWidth="1"
                />
                <line
                  x1="10"
                  y1="17"
                  x2="10"
                  y2="4"
                  stroke="currentColor"
                  strokeWidth="1"
                />
                <line
                  x1="16"
                  y1="17"
                  x2="16"
                  y2="12"
                  stroke="currentColor"
                  strokeWidth="1"
                />
              </svg>
              <span>analysis</span>
            </button>

            {activeView !== "maze" && (
              <button
                className={`te-nav-entry ${showTrace ? "active" : ""}`}
                onClick={() => setShowTrace((prev) => !prev)}
              >
                <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                  <line
                    x1="3"
                    y1="5"
                    x2="17"
                    y2="5"
                    stroke="currentColor"
                    strokeWidth="1"
                  />
                  <line
                    x1="3"
                    y1="10"
                    x2="13"
                    y2="10"
                    stroke="currentColor"
                    strokeWidth="1"
                  />
                  <line
                    x1="3"
                    y1="15"
                    x2="15"
                    y2="15"
                    stroke="currentColor"
                    strokeWidth="1"
                  />
                </svg>
                <span>trace</span>
              </button>
            )}
          </nav>
        </div>
      </header>

      {activeView === "maze" ? (
        <MazeArena />
      ) : (
        <>
          {/* Main Specification Header */}
          <section className="te-container te-spec-header">
            <div className="te-spec-title-col">
              <p className="te-caption-muted">
                {activeAlgo.category.toLowerCase()} · {activeAlgo.formula} · time{" "}
                {activeAlgo.timeComplexity} · space {activeAlgo.spaceComplexity}
              </p>
              <h1 className="te-h1">
                {activeView === "benchmark"
                  ? "comparative search analysis"
                  : activeAlgo.title.toLowerCase()}
                </h1>
                <div className="te-live-complexity-strip">
                  <span>
                    topology: |V|={benchmark.topologyStats.vertices}, |E|=
                    {benchmark.topologyStats.edges}, b={benchmark.topologyStats.branchingFactor}
                  </span>
                  <span>
                    formula: {runOutput.metrics.complexity.bigO} →{" "}
                    {runOutput.metrics.complexity.substitutedFormula} (≈
                    {runOutput.metrics.complexity.theoreticalBoundOps} worst-case ops)
                  </span>
                  <span>
                    actual: {runOutput.metrics.primitiveOps} ops · b*=
                    {runOutput.metrics.complexity.effectiveBranchingFactor} ·{" "}
                    {runOutput.metrics.complexity.empiricalBehavior}
                  </span>
                </div>
            </div>

            <div className="te-spec-verdict-col">
              <p className="te-caption-muted">
                optimal solver for current topology
              </p>
              <p className="te-body">
                {benchmark.bestAlgo
                  ? `${benchmark.bestAlgo.title.toLowerCase()} — cost ${benchmark.bestAlgo.pathCost}, ${benchmark.bestAlgo.nodesExpanded} expansions`
                  : "no valid path between start and goal"}
              </p>
              <button
                className="te-link-btn"
                onClick={() =>
                  setActiveView((v) =>
                    v === "canvas" ? "benchmark" : "canvas"
                  )
                }
              >
                {activeView === "canvas"
                  ? "open full benchmark matrix"
                  : "return to schematic stage"}
              </button>
            </div>
          </section>

          {/* Ruled Control Matrix */}
          <section className="te-container te-control-grid">
            {/* Column 1: Algorithm & Preset */}
            <div className="te-grid-cell">
              <label className="te-label">algorithm unit</label>
              <select
                className="te-select"
                value={algoId}
                onChange={(e) => {
                  setAlgoId(e.target.value as AlgorithmId);
                  setActiveView("canvas");
                }}
              >
                <optgroup label="uninformed (blind)">
                  {ALGORITHMS.filter((a) => a.category === "Uninformed").map(
                    (a) => (
                      <option key={a.id} value={a.id}>
                        {a.title.toLowerCase()}
                      </option>
                    )
                  )}
                </optgroup>
                <optgroup label="informed (heuristic)">
                  {ALGORITHMS.filter((a) => a.category === "Informed").map(
                    (a) => (
                      <option key={a.id} value={a.id}>
                        {a.title.toLowerCase()}
                      </option>
                    )
                  )}
                </optgroup>
              </select>

              <label className="te-label">topology preset</label>
              <select
                className="te-select"
                value={presetId}
                onChange={(e) => loadPreset(e.target.value as PresetId)}
              >
                <option value="heuristic-trap">
                  01 · heuristic trap (greedy vs a*)
                </option>
                <option value="weighted-network">
                  02 · weighted network graph
                </option>
                <option value="local-optimum-trap">
                  03 · local optimum ridge (hill climb)
                </option>
                <option value="simple-tree">04 · simple binary tree</option>
              </select>
            </div>

            {/* Column 2: Interactive Schematic Controls */}
            <div className="te-grid-cell">
              <label className="te-label">schematic tool</label>
              <div className="te-btn-row">
                {(
                  [
                    { id: "interact", label: "interact" },
                    { id: "add-node", label: "+ node" },
                    { id: "add-edge", label: "+ edge" },
                    { id: "delete", label: "remove" },
                  ] as const
                ).map((tool) => (
                  <button
                    key={tool.id}
                    className={`te-btn ${
                      editMode === tool.id ? "te-btn-solid" : ""
                    }`}
                    onClick={() => {
                      setEditMode(tool.id);
                      setEdgeSourceId(null);
                      setActiveView("canvas");
                    }}
                  >
                    {tool.label}
                  </button>
                ))}
              </div>

              {selectedVisualNode ? (
                <div className="te-btn-row">
                  <button
                    className={`te-btn ${
                      selectedVisualNode.id === startId ? "te-btn-solid" : ""
                    }`}
                    onClick={() => {
                      if (selectedVisualNode.id !== goalId) {
                        setStartId(selectedVisualNode.id);
                      }
                    }}
                  >
                    set [{selectedVisualNode.label}] start
                  </button>
                  <button
                    className={`te-btn ${
                      selectedVisualNode.id === goalId ? "te-btn-solid" : ""
                    }`}
                    onClick={() => {
                      if (selectedVisualNode.id !== startId) {
                        setGoalId(selectedVisualNode.id);
                      }
                    }}
                  >
                    set [{selectedVisualNode.label}] goal
                  </button>
                </div>
              ) : (
                <div className="te-inline-pair">
                  <div className="te-mini-field">
                    <span className="te-label">start</span>
                    <select
                      className="te-select"
                      value={startId}
                      onChange={(e) => setStartId(Number(e.target.value))}
                    >
                      {nodes.map((n) => (
                        <option key={n.id} value={n.id}>
                          node {n.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="te-mini-field">
                    <span className="te-label">goal</span>
                    <select
                      className="te-select"
                      value={goalId}
                      onChange={(e) => setGoalId(Number(e.target.value))}
                    >
                      {nodes.map((n) => (
                        <option key={n.id} value={n.id}>
                          node {n.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              <div className="te-inline-pair">
                <button
                  className={`te-btn ${autoWire ? "te-btn-solid" : ""}`}
                  onClick={() => setAutoWire((w) => !w)}
                >
                  auto-wire: {autoWire ? "on" : "off"}
                </button>
                <select
                  className="te-select"
                  value={edgeWeightMode}
                  onChange={(e) =>
                    setEdgeWeightMode(e.target.value as "auto" | "custom")
                  }
                >
                  <option value="auto">weight: auto</option>
                  <option value="custom">weight: fixed</option>
                </select>
                {edgeWeightMode === "custom" && (
                  <input
                    type="number"
                    min={1}
                    max={99}
                    value={customWeight}
                    onChange={(e) =>
                      setCustomWeight(Math.max(1, Number(e.target.value) || 1))
                    }
                    className="te-input te-num-input"
                  />
                )}
              </div>

              <p className="te-hint">
                drag nodes to move · double-click canvas to add node ·
                shift+click two nodes to connect · click edge weight to +1
                (right-click -1).
              </p>
            </div>

            {/* Column 3: Sequencer & Live Solve */}
            <div className="te-grid-cell te-cell-last">
              <div className="te-inline-pair">
                <label className="te-label">
                  sequencer · frame {currentStep + 1} / {frames.length}
                </label>
                <button
                  className={`te-btn ${liveSolve ? "te-btn-solid" : ""}`}
                  onClick={() => setLiveSolve((v) => !v)}
                >
                  live solve: {liveSolve ? "on" : "off"}
                </button>
              </div>

              <div className="te-btn-row">
                <button
                  className="te-btn te-btn-solid"
                  onClick={() => {
                    setActiveView("canvas");
                    if (!isPlaying && currentStep >= frames.length - 1) {
                      setCurrentStep(0);
                    }
                    setIsPlaying((p) => !p);
                  }}
                >
                  {isPlaying ? "pause" : "play"}
                </button>
                <button
                  className="te-btn"
                  disabled={currentStep === 0}
                  onClick={() => {
                    setIsPlaying(false);
                    setCurrentStep((s) => Math.max(0, s - 1));
                  }}
                >
                  prev
                </button>
                <button
                  className="te-btn"
                  disabled={currentStep >= frames.length - 1}
                  onClick={() => {
                    setIsPlaying(false);
                    setCurrentStep((s) => Math.min(frames.length - 1, s + 1));
                  }}
                >
                  next
                </button>
                <button
                  className="te-btn"
                  onClick={() => {
                    setIsPlaying(false);
                    setCurrentStep(0);
                  }}
                >
                  reset
                </button>
              </div>

              <div className="te-inline-pair">
                <div className="te-mini-field">
                  <span className="te-label">interval: {speedMs}ms</span>
                  <input
                    type="range"
                    min={150}
                    max={2000}
                    step={50}
                    value={speedMs}
                    onChange={(e) => setSpeedMs(Number(e.target.value))}
                    className="te-range"
                  />
                </div>

                {algoId === "dls" && (
                  <div className="te-mini-field">
                    <span className="te-label">depth L: {depthLimit}</span>
                    <input
                      type="range"
                      min={1}
                      max={8}
                      value={depthLimit}
                      onChange={(e) => setDepthLimit(Number(e.target.value))}
                      className="te-range"
                    />
                  </div>
                )}

                {algoId === "beam" && (
                  <div className="te-mini-field">
                    <span className="te-label">beam k: {beamWidth}</span>
                    <input
                      type="range"
                      min={1}
                      max={5}
                      value={beamWidth}
                      onChange={(e) => setBeamWidth(Number(e.target.value))}
                      className="te-range"
                    />
                  </div>
                )}

                {algoId === "weighted-astar" && (
                  <div className="te-mini-field">
                    <span className="te-label">
                      weight w: {heuristicWeight.toFixed(1)}
                    </span>
                    <input
                      type="range"
                      min={1.0}
                      max={4.0}
                      step={0.5}
                      value={heuristicWeight}
                      onChange={(e) =>
                        setHeuristicWeight(Number(e.target.value))
                      }
                      className="te-range"
                    />
                  </div>
                )}
              </div>

              <input
                type="range"
                min={0}
                max={Math.max(0, frames.length - 1)}
                value={Math.min(currentStep, Math.max(0, frames.length - 1))}
                onChange={(e) => {
                  setIsPlaying(false);
                  setCurrentStep(Number(e.target.value));
                }}
                className="te-range"
              />
            </div>
          </section>

          {/* Full-Bleed Dark Carbon Vitrine Band */}
          <main className="te-carbon-band">
            <div className="te-carbon-inner">
              {activeView === "canvas" ? (
                <>
                  <div className="te-vitrine-meta">
                    <span>{currentFrame.statusText.toLowerCase()}</span>
                    <span>
                      expanded: {currentFrame.expandedCount} ·{" "}
                      {activeAlgo.frontierLabel.toLowerCase()}:{" "}
                      {currentFrame.frontierList.length} · optimal cost:{" "}
                      {benchmark.trueOptimalCost ?? "∞"}
                    </span>
                  </div>

                  <div
                    className={`te-stage-layout ${
                      showTrace ? "with-trace" : ""
                    }`}
                  >
                    <div className={`te-svg-box mode-${editMode}`}>
                      <svg
                        ref={svgRef}
                        viewBox="0 0 900 450"
                        onClick={handleCanvasClick}
                        onDoubleClick={handleCanvasDoubleClick}
                      >
                        <line
                          x1="0"
                          y1="225"
                          x2="900"
                          y2="225"
                          stroke="#1a1920"
                          strokeWidth="1"
                        />
                        <line
                          x1="450"
                          y1="0"
                          x2="450"
                          y2="450"
                          stroke="#1a1920"
                          strokeWidth="1"
                        />

                        {/* Edges */}
                        {currentFrame.edges.map((edge, idx) => {
                          const u = currentFrame.nodes.find(
                            (n) => n.id === edge.from
                          );
                          const v = currentFrame.nodes.find(
                            (n) => n.id === edge.to
                          );
                          if (!u || !v) return null;
                          const midX = (u.x + v.x) / 2;
                          const midY = (u.y + v.y) / 2;

                          const stroke =
                            edge.state === "path"
                              ? "#f6f8f7"
                              : edge.state === "active"
                              ? "#f0a000"
                              : edge.state === "traversed"
                              ? "#b2b2b2"
                              : "#3a3942";

                          const strokeWidth =
                            edge.state === "path"
                              ? 2.5
                              : edge.state === "active"
                              ? 2
                              : 1;

                          return (
                            <g
                              key={`${edge.from}-${edge.to}-${idx}`}
                              onClick={(e) =>
                                handleEdgeClick(e, edge.from, edge.to)
                              }
                              onContextMenu={(e) =>
                                handleEdgeContextMenu(e, edge.from, edge.to)
                              }
                              className="te-clickable"
                            >
                              <line
                                x1={u.x}
                                y1={u.y}
                                x2={v.x}
                                y2={v.y}
                                stroke="transparent"
                                strokeWidth={16}
                              />
                              <line
                                x1={u.x}
                                y1={u.y}
                                x2={v.x}
                                y2={v.y}
                                stroke={stroke}
                                strokeWidth={strokeWidth}
                              />
                              <g transform={`translate(${midX}, ${midY})`}>
                                <rect
                                  x={-13}
                                  y={-10}
                                  width={26}
                                  height={20}
                                  fill="#0f0e12"
                                  stroke={
                                    edge.state === "path"
                                      ? "#f6f8f7"
                                      : "#4a4954"
                                  }
                                  strokeWidth="1"
                                />
                                <text
                                  textAnchor="middle"
                                  dy="4"
                                  fill="#f6f8f7"
                                  fontSize="11"
                                  fontWeight="300"
                                >
                                  {edge.weight}
                                </text>
                              </g>
                            </g>
                          );
                        })}

                        {/* Nodes */}
                        {currentFrame.nodes.map((node) => {
                          let fill = "#0f0e12";
                          let stroke = "#55545e";
                          let strokeWidth = 1;
                          let textFill = "#f6f8f7";
                          let dashArray: string | undefined = undefined;

                          if (
                            node.status === "current" ||
                            node.status === "stuck"
                          ) {
                            fill = "#f0a000";
                            stroke = "#f0a000";
                            textFill = "#000000";
                          } else if (node.status === "path") {
                            fill = "#f6f8f7";
                            stroke = "#f6f8f7";
                            textFill = "#000000";
                          } else if (node.status === "visited") {
                            fill = "#1c1b22";
                            stroke = "#b2b2b2";
                            textFill = "#f6f8f7";
                          } else if (node.status === "frontier") {
                            fill = "#0f0e12";
                            stroke = "#b2b2b2";
                            dashArray = "3 2";
                            textFill = "#f6f8f7";
                          } else if (node.id === startId) {
                            fill = "#f6f8f7";
                            stroke = "#f6f8f7";
                            textFill = "#000000";
                          } else if (node.id === goalId) {
                            fill = "#0f0e12";
                            stroke = "#f6f8f7";
                            strokeWidth = 2;
                            textFill = "#f6f8f7";
                          }

                          const isSelected =
                            selectedNodeId === node.id ||
                            edgeSourceId === node.id;

                          return (
                            <g
                              key={node.id}
                              transform={`translate(${node.x}, ${node.y})`}
                              className="te-node-pad"
                              onPointerDown={(e) =>
                                handleNodePointerDown(e, node.id)
                              }
                              onPointerMove={handleNodePointerMove}
                              onPointerUp={handleNodePointerUp}
                              onClick={(e) => handleNodeClick(e, node.id)}
                            >
                              {isSelected && (
                                <rect
                                  x={-28}
                                  y={-28}
                                  width={56}
                                  height={56}
                                  fill="none"
                                  stroke="#f0a000"
                                  strokeWidth="1"
                                />
                              )}
                              <rect
                                x={-22}
                                y={-22}
                                width={44}
                                height={44}
                                fill={fill}
                                stroke={stroke}
                                strokeWidth={strokeWidth}
                                strokeDasharray={dashArray}
                              />

                              {(node.id === startId || node.id === goalId) && (
                                <text
                                  textAnchor="middle"
                                  y={-28}
                                  fill="#b2b2b2"
                                  fontSize="9.5"
                                  fontWeight="300"
                                  letterSpacing="1"
                                >
                                  {node.id === startId ? "START" : "GOAL"}
                                </text>
                              )}

                              <text
                                textAnchor="middle"
                                dy="5"
                                fill={textFill}
                                fontSize="14"
                                fontWeight="300"
                              >
                                {node.label}
                              </text>

                              <text
                                textAnchor="middle"
                                dy={37}
                                fill="#b2b2b2"
                                fontSize="11"
                                fontWeight="100"
                              >
                                {node.gCost !== undefined &&
                                node.fCost !== undefined
                                  ? `g:${node.gCost} h:${node.hCost} f:${node.fCost}`
                                  : `h:${node.hCost}`}
                              </text>
                            </g>
                          );
                        })}
                      </svg>
                    </div>

                    {showTrace && (
                      <aside className="te-trace-panel">
                        {selectedVisualNode && (
                          <div className="te-trace-section">
                            <div className="te-inverted-label">
                              selected node [{selectedVisualNode.label}]
                            </div>
                            <div className="te-legend-grid">
                              <span>
                                coords: ({selectedVisualNode.x},{" "}
                                {selectedVisualNode.y})
                              </span>
                              <span>
                                heuristic h(n): {selectedVisualNode.hCost}
                                {selectedVisualNode.gCost !== undefined
                                  ? ` · g(n): ${selectedVisualNode.gCost}`
                                  : ""}
                              </span>
                            </div>
                          </div>
                        )}

                        <div className="te-trace-section">
                          <div className="te-inverted-label">
                            pseudocode execution
                          </div>
                          <div className="te-code-list">
                            {activeAlgo.pseudocode.map((line, idx) => (
                              <div
                                key={idx}
                                className={`te-code-line ${
                                  currentFrame.codeLine === idx ? "active" : ""
                                }`}
                              >
                                <span className="te-ln">0{idx + 1}</span>
                                <span>{line}</span>
                              </div>
                            ))}
                          </div>
                        </div>

                        <div className="te-trace-section">
                          <div className="te-inverted-label">
                            {activeAlgo.frontierLabel.toLowerCase()} buffer (
                            {currentFrame.frontierList.length})
                          </div>
                          <div className="te-buffer-items">
                            {currentFrame.frontierList.length === 0 ? (
                              <span className="te-inverted-muted">
                                [ empty ]
                              </span>
                            ) : (
                              currentFrame.frontierList.map((item, i) => (
                                <span key={i} className="te-buffer-cell">
                                  {item}
                                </span>
                              ))
                            )}
                          </div>
                        </div>

                        <div className="te-trace-section">
                          <div className="te-inverted-label">legend</div>
                          <div className="te-legend-grid">
                            <span>■ white fill — start / optimal path</span>
                            <span className="te-amber-text">
                              ■ amber — active / selected
                            </span>
                            <span>□ dashed — frontier queue</span>
                            <span>■ carbon — expanded / visited</span>
                          </div>
                        </div>
                      </aside>
                    )}
                  </div>

                  <div className="te-vitrine-footer">
                    <span className="te-inverted-label">
                      {activeAlgo.shortName.toUpperCase()} · {nodes.length}{" "}
                      NODES · {edges.length} EDGES
                    </span>
                    {(!benchmark.isHeuristicAdmissible ||
                      !runOutput.metrics.found) && (
                      <span className="te-warning-strip">
                        ▲{" "}
                        {!runOutput.metrics.found
                          ? runOutput.metrics.failureReason.toLowerCase()
                          : "warning: custom edge weights violate heuristic admissibility (h > h*)"}
                      </span>
                    )}
                  </div>
                </>
              ) : (
                <div className="te-benchmark-panel">
                  <div className="te-verdict-strip">
                    <div>
                      <div className="te-inverted-label">
                        automated benchmark verdict
                      </div>
                      <p className="te-verdict-main">
                        {benchmark.verdictHeadline.toLowerCase()}
                      </p>
                    </div>
                    <span
                      className={`te-admissibility-tag ${
                        benchmark.isHeuristicAdmissible ? "" : "warn"
                      }`}
                    >
                      {benchmark.isHeuristicAdmissible
                        ? "h(n) ≤ h*(n) admissible"
                        : "▲ h(n) > h*(n) inadmissible"}
                    </span>
                  </div>

                  <ul className="te-verdict-notes">
                    {benchmark.verdictReasons.map((r, i) => (
                      <li key={i}>— {r.toLowerCase()}</li>
                    ))}
                  </ul>

                  <div className="te-bench-grid">
                    {benchmark.results.map((r) => {
                      const isWinner = benchmark.bestAlgo?.algoId === r.algoId;
                      const pct = Math.max(
                        6,
                        Math.round(
                          (r.nodesExpanded / maxExpandedInBench) * 100
                        )
                      );

                      return (
                        <div
                          key={r.algoId}
                          className={`te-bench-tile ${
                            isWinner ? "winner" : ""
                          } ${!r.found ? "failed" : ""}`}
                          onClick={() => {
                            setAlgoId(r.algoId);
                            setActiveView("canvas");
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
                                                        <span>ops: {r.primitiveOps}</span>
                                                        <span>
                                                          b*: {r.complexity.effectiveBranchingFactor || "—"}
                                                        </span>
                                                      </div>

                                                      <div className="te-meter-track">
                                                        <div
                                                          className={`te-meter-fill ${
                                                            r.isOptimal ? "opt" : "warn"
                                                          }`}
                                                          style={{ width: `${pct}%` }}
                                                        />
                                                      </div>

                                                      <div className="te-tile-foot">
                                                        <span>
                                                          {r.found
                                                            ? `${r.complexity.bigO} = ${r.complexity.substitutedFormula}`
                                                            : r.failureReason.toLowerCase()}
                                                        </span>
                                                        <span className="te-tile-link">inspect →</span>
                                                      </div>
                          <div className="te-tile-foot">
                            <span>
                              {r.found
                                ? `${r.timeComplexity} · ${r.spaceComplexity}`
                                : r.failureReason.toLowerCase()}
                            </span>
                            <span className="te-tile-link">inspect →</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </main>
        </>
      )}

      <footer className="te-footer">
        <div className="te-footer-inner">
          <span>visualize dsa — search &amp; heuristic benchmark lab</span>
          <span>12 algorithms · live interactive topology &amp; maze arena</span>
        </div>
      </footer>
    </div>
  );
}
