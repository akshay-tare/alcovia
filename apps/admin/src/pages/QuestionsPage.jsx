/**
 * Questions Page — Admin workspace page.
 *
 * This module presents one operational workflow; the backend remains the source of truth for persisted records and role-scoped access.
 */

import { staffFetch } from '../auth.jsx';
import React from 'react';
import { ToastContext } from '../components/ToastContext.jsx';
import {
  CheckCircle2,
  MessageCircle,
  ChevronDown,
  Pencil,
  X,
  Plus,
  ChevronRight,
  Eye,
  Send,
  MousePointer2,
  Hand,
  Flag,
  MessageSquare,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Minimize2,
  Scan,
  GripVertical,
  Trash2,
  Check,
  MoreVertical,
} from 'lucide-react';
const newQuestionNode = (id, number, x = 300, y = 520) => ({
  id,
  questionId: `Q${number}`,
  type: 'question',
  key: `question${number}`,
  title: 'New question',
  description: 'Add a short description for students.',
  answerType: 'single',
  required: true,
  x,
  y,
  options: [
    {
      id: `${id}-a`,
      label: 'Option 1',
      value: 'Option 1',
      nextNodeId: '',
    },
    {
      id: `${id}-b`,
      label: 'Option 2',
      value: 'Option 2',
      nextNodeId: '',
    },
  ],
});
const freshQuestionFlow = () => ({
  id: 'exam-guidance',
  name: 'Exam Guidance Flow',
  startNodeId: 'q1',
  nodes: [
    {
      id: 'start',
      type: 'start',
      title: 'Start',
      x: 330,
      y: 36,
    },
    newQuestionNode('q1', 1, 215, 146),
    newQuestionNode('q2', 2, 70, 360),
    newQuestionNode('q3', 3, 480, 360),
    {
      id: 'end',
      type: 'end',
      title: 'Complete',
      x: 355,
      y: 585,
    },
  ],
});
export function QuestionsPage() {
  const showToast = React.useContext(ToastContext);
  // The canvas, selection, and draft all refer to one graph; flowRef keeps pointer handlers in sync.
  const [flow, setFlow] = React.useState(null),
    [selected, setSelected] = React.useState('q1'),
    [loading, setLoading] = React.useState(true),
    [saving, setSaving] = React.useState(false),
    [publishedAt, setPublishedAt] = React.useState(null),
    [status, setStatus] = React.useState(''),
    [preview, setPreview] = React.useState(false),
    [previewNode, setPreviewNode] = React.useState(null),
    [previewAnswers, setPreviewAnswers] = React.useState({}),
    [zoom, setZoom] = React.useState(100),
    [canvasHeight, setCanvasHeight] = React.useState(720),
    [panMode, setPanMode] = React.useState(false),
    [isFullscreen, setIsFullscreen] = React.useState(false),
    [fullscreenFallback, setFullscreenFallback] = React.useState(false);
  const canvasRef = React.useRef(null),
    canvasViewportRef = React.useRef(null),
    flowEditorRef = React.useRef(null),
    dragRef = React.useRef(null),
    panRef = React.useRef(null),
    dirtyRef = React.useRef(false),
    saveTimer = React.useRef(null),
    flowRef = React.useRef(null);
  const fitCanvas = React.useCallback(() => {
    const viewport = canvasViewportRef.current;
    if (!viewport) return;
    const availableWidth = Math.max(1, viewport.clientWidth - 24),
      availableHeight = Math.max(1, viewport.clientHeight - 24),
      scale = Math.min(availableWidth / 900, availableHeight / 720),
      fittedZoom = Math.max(60, Math.min(140, Math.floor(scale * 100)));
    setZoom(fittedZoom);
    setCanvasHeight(Math.max(720, Math.ceil(availableHeight / (fittedZoom / 100))));
  }, []);
  const selectedNode = flow?.nodes.find((node) => node.id === selected) || null;
  const load = React.useCallback(async () => {
    // Load the published journey and editable draft together so the editor can show publication state.
    try {
      const response = await staffFetch('/api/admin/questions');
      if (!response.ok) throw new Error('Could not load the question flow.');
      const data = await response.json();
      setFlow(data.draft || freshQuestionFlow());
      flowRef.current = data.draft || freshQuestionFlow();
      setPublishedAt(data.publishedAt || null);
      dirtyRef.current = false;
    } catch (error) {
      setStatus(error.message);
      setFlow(freshQuestionFlow());
    } finally {
      setLoading(false);
    }
  }, []);
  React.useEffect(() => {
    load();
    return () => clearTimeout(saveTimer.current);
  }, [load]);
  React.useEffect(() => {
    if (!preview) return undefined;
    const closePreview = (event) => {
      if (event.key === 'Escape') setPreview(false);
    };
    document.addEventListener('keydown', closePreview);
    return () => document.removeEventListener('keydown', closePreview);
  }, [preview]);
  React.useEffect(() => {
    if (!flow) return undefined;
    const viewport = canvasViewportRef.current;
    if (!viewport) return undefined;
    const frame = window.requestAnimationFrame(fitCanvas),
      resizeObserver = new ResizeObserver(fitCanvas);
    resizeObserver.observe(viewport);
    return () => {
      window.cancelAnimationFrame(frame);
      resizeObserver.disconnect();
    };
  }, [flow?.id, fitCanvas]);
  React.useEffect(() => {
    const viewport = canvasViewportRef.current;
    if (!viewport) return;
    const availableHeight = Math.max(1, viewport.clientHeight - 24);
    setCanvasHeight(Math.max(720, Math.ceil(availableHeight / (zoom / 100))));
  }, [zoom, isFullscreen, fullscreenFallback]);
  React.useEffect(() => {
    const syncFullscreenState = () => {
      setIsFullscreen(document.fullscreenElement === flowEditorRef.current);
      window.requestAnimationFrame(() => window.requestAnimationFrame(fitCanvas));
    };
    const exitFallbackOnEscape = (event) => {
      if (event.key !== 'Escape' || !fullscreenFallback) return;
      setFullscreenFallback(false);
      setIsFullscreen(false);
    };
    document.addEventListener('fullscreenchange', syncFullscreenState);
    document.addEventListener('keydown', exitFallbackOnEscape);
    return () => {
      document.removeEventListener('fullscreenchange', syncFullscreenState);
      document.removeEventListener('keydown', exitFallbackOnEscape);
    };
  }, [fitCanvas, fullscreenFallback]);
  // Every graph edit remains a draft until the user explicitly publishes it.
  const markFlow = (updater) =>
    setFlow((current) => {
      const next = typeof updater === 'function' ? updater(current) : updater;
      flowRef.current = next;
      dirtyRef.current = true;
      setStatus('Unsaved changes');
      return next;
    });
  const saveDraft = React.useCallback(async () => {
    const current = flowRef.current;
    if (!current || !dirtyRef.current) return true;
    setSaving(true);
    try {
      const response = await staffFetch('/api/admin/questions', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          flow: current,
        }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'Could not save the question flow.');
      dirtyRef.current = false;
      setStatus('All changes saved');
      return true;
    } catch (error) {
      setStatus(error.message);
      return false;
    } finally {
      setSaving(false);
    }
  }, []);
  React.useEffect(() => {
    if (!flow || !dirtyRef.current) return;
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => saveDraft(), 650);
    return () => clearTimeout(saveTimer.current);
  }, [flow, saveDraft]);
  const updateNode = (id, patch) =>
    markFlow((current) => ({
      ...current,
      nodes: current.nodes.map((node) =>
        node.id === id
          ? {
              ...node,
              ...patch,
            }
          : node,
      ),
    }));
  const addNode = (type) => {
    // New nodes receive stable IDs and a default edge so they enter the journey predictably.
    const questions = flow.nodes.filter((node) => node.type === 'question'),
      number =
        questions.reduce(
          (max, node) =>
            Math.max(max, Number(String(node.questionId || '').replace(/^Q/i, '')) || 0),
          0,
        ) + 1,
      id = `q${Date.now().toString(36)}`;
    const node =
      type === 'question'
        ? newQuestionNode(
            id,
            number,
            Math.max(20, 300 + (questions.length % 3) * 34),
            Math.max(110, 180 + questions.length * 55),
          )
        : type === 'message'
          ? {
              id,
              type,
              title: 'New message',
              description: 'Add a message for students.',
              nextNodeId: '',
              x: 300,
              y: 520,
            }
          : {
              id,
              type: 'end',
              title: 'Complete',
              x: 340,
              y: 560,
            };
    markFlow((current) => ({
      ...current,
      nodes: [...current.nodes, node],
    }));
    setSelected(id);
  };
  const publish = async () => {
    // Publishing asks the backend to validate reachability and branching before versioning the flow.
    if (!(await saveDraft())) {
      showToast('Could not publish journey', 'Fix the unsaved changes before publishing.', 'error');
      return;
    }
    setSaving(true);
    setStatus('Publishing…');
    try {
      const response = await staffFetch('/api/admin/questions/publish', {
          method: 'POST',
        }),
        data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Could not publish the question flow.');
      setPublishedAt(data.publishedAt);
      setStatus('Published to student onboarding');
      showToast('Journey published', 'The updated question flow is live for student onboarding.');
    } catch (error) {
      setStatus(error.message);
      showToast('Could not publish journey', error.message, 'error');
    } finally {
      setSaving(false);
    }
  };
  const toggleFullscreen = async () => {
    // Use browser fullscreen when available and CSS fullscreen as a fallback for embedded previews.
    if (fullscreenFallback) {
      setFullscreenFallback(false);
      setIsFullscreen(false);
      return;
    }
    try {
      if (document.fullscreenElement === flowEditorRef.current) {
        await document.exitFullscreen();
      } else {
        await flowEditorRef.current?.requestFullscreen();
      }
    } catch {
      setFullscreenFallback(true);
      setIsFullscreen(true);
    }
  };
  const openPreview = () => {
    setPreviewAnswers({});
    const question = flow.nodes.find((node) => node.id === flow.startNodeId);
    setPreviewNode(question);
    setPreview(true);
  };
  const answerPreview = (answer) => {
    const node = previewNode,
      values = Array.isArray(answer) ? answer : [answer],
      routes = [
        ...new Set(
          (node?.options || [])
            .filter((option) => values.includes(option.value))
            .map((option) => option.nextNodeId)
            .filter(Boolean),
        ),
      ];
    setPreviewAnswers((current) => ({
      ...current,
      [node.id]: answer,
    }));
    const next = flow.nodes.find((item) => item.id === routes[0]);
    setPreviewNode(next?.type === 'end' ? null : next || null);
  };
  const handlePointerDown = (event, node) => {
    // Start a node drag only from its card; the hand tool uses the same pointer stream for panning.
    if (event.button !== 0 || panMode) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    const rect = canvasRef.current.getBoundingClientRect(),
      scale = zoom / 100;
    dragRef.current = {
      id: node.id,
      dx: (event.clientX - rect.left) / scale - node.x,
      dy: (event.clientY - rect.top) / scale - node.y,
    };
    setSelected(node.id);
  };
  const beginPan = (event) => {
    if (!panMode || event.button !== 0) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    panRef.current = {
      x: event.clientX,
      y: event.clientY,
      left: event.currentTarget.scrollLeft,
      top: event.currentTarget.scrollTop,
    };
  };
  const handlePointerMove = (event) => {
    // Convert screen-space pointer deltas into graph coordinates using the current zoom scale.
    if (panRef.current) {
      event.currentTarget.scrollLeft = panRef.current.left - (event.clientX - panRef.current.x);
      event.currentTarget.scrollTop = panRef.current.top - (event.clientY - panRef.current.y);
      return;
    }
    if (!dragRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect(),
      scale = zoom / 100,
      { id, dx, dy } = dragRef.current;
    const movingNode = flowRef.current?.nodes.find((node) => node.id === id),
      maxY = Math.max(0, canvasHeight - nodeHeight(movingNode || {})),
      x = Math.max(0, Math.min(820, (event.clientX - rect.left) / scale - dx)),
      y = Math.max(0, Math.min(maxY, (event.clientY - rect.top) / scale - dy));
    setFlow((current) => {
      const next = {
        ...current,
        nodes: current.nodes.map((node) =>
          node.id === id
            ? {
                ...node,
                x,
                y,
              }
            : node,
        ),
      };
      flowRef.current = next;
      dirtyRef.current = true;
      setStatus('Unsaved changes');
      return next;
    });
  };
  const finishDrag = () => {
    dragRef.current = null;
    panRef.current = null;
  };
  if (loading) return <section className="card settings-card">Loading question builder…</section>;
  const nodeWidth = (node) => (node.type === 'start' || node.type === 'end' ? 128 : 260),
    nodeHeight = (node) => (node.type === 'start' || node.type === 'end' ? 36 : 70);
  const getEdges = () =>
    flow.nodes.flatMap((node) => {
      if (node.type === 'start') {
        const target = flow.nodes.find((item) => item.id === flow.startNodeId);
        return target
          ? [
              {
                key: 'start-flow',
                sx: node.x + nodeWidth(node) / 2,
                sy: node.y + nodeHeight(node),
                tx: target.x + nodeWidth(target) / 2,
                ty: target.y,
                label: '',
                color: '#9e2947',
              },
            ]
          : [];
      }
      if (node.type !== 'question' && node.type !== 'message') return [];
      const options =
        node.type === 'question'
          ? node.options || []
          : [
              {
                label: 'Continue',
                nextNodeId: node.nextNodeId,
              },
            ];
      const grouped = new Map();
      for (const option of options) {
        if (!option.nextNodeId) continue;
        const existing = grouped.get(option.nextNodeId) || [];
        existing.push(option.label);
        grouped.set(option.nextNodeId, existing);
      }
      return [...grouped]
        .map(([targetId, labels], index) => {
          const target = flow.nodes.find((item) => item.id === targetId);
          if (!target) return null;
          const sx = node.x + nodeWidth(node) / 2 + (index - (grouped.size - 1) / 2) * 32,
            sy = node.y + nodeHeight(node),
            tx = target.x + nodeWidth(target) / 2,
            ty = target.y;
          return {
            key: `${node.id}-${targetId}`,
            sx,
            sy,
            tx,
            ty,
            label: labels.join(' / '),
            color: labels.includes('Yes')
              ? '#d4a300'
              : labels.includes('No')
                ? '#9e2947'
                : '#81949d',
          };
        })
        .filter(Boolean);
    });
  return (
    <div className="question-builder">
      <div className="question-builder-heading">
        <div>
          <div className="builder-breadcrumb">
            Automation <ChevronRight /> Question Builder <ChevronRight /> <b>{flow.name}</b>
          </div>
          <h1>Question Builder</h1>
          <p>Create and edit a branching question flow to personalize the student experience.</p>
        </div>
        <div className="builder-heading-actions">
          <button className="preview-button" onClick={openPreview}>
            <Eye size={18} /> Preview
          </button>
          <button className="publish-button" onClick={publish} disabled={saving}>
            <Send size={17} /> {saving ? 'Saving…' : 'Publish'}
          </button>
        </div>
      </div>
      <div className="flow-meta-row">
        <label className="flow-name">
          <input
            value={flow.name}
            onChange={(event) =>
              markFlow((current) => ({
                ...current,
                name: event.target.value,
              }))
            }
          />
          <Pencil size={16} />
        </label>
        <span className="flow-kind">
          <ShareBranchIcon /> Question Flow
        </span>
        <span
          className={
            'flow-save-state ' +
            (status.includes('Could') || status.includes('Connect') || status.includes('needs')
              ? 'error'
              : '')
          }
        >
          {saving ? (
            '◌'
          ) : status === 'All changes saved' || status === 'Published to student onboarding' ? (
            <Check size={15} />
          ) : null}
          {status || 'All changes saved'}
        </span>
        <small>
          {publishedAt
            ? `Published ${new Date(publishedAt).toLocaleDateString('en-IN')}`
            : 'Draft not published'}
        </small>
      </div>
      <div
        className={`flow-editor-layout ${fullscreenFallback ? 'fullscreen-fallback' : ''}`}
        ref={flowEditorRef}
      >
        <section className="flow-canvas-card">
          <div className="flow-toolbar">
            <button
              className={!panMode ? 'tool-active' : ''}
              onClick={() => setPanMode(false)}
              title="Select and drag"
            >
              <MousePointer2 size={18} />
            </button>
            <button
              className={panMode ? 'tool-active' : ''}
              onClick={() => setPanMode(true)}
              title="Pan canvas"
            >
              <Hand size={18} />
            </button>
            <button className="tool-add" onClick={() => addNode('question')}>
              <Plus size={17} /> Add Question <ChevronDown size={14} />
            </button>
            <button onClick={() => addNode('message')}>
              <MessageSquare size={16} /> Add Message
            </button>
            <button onClick={() => addNode('end')}>
              <Flag size={16} /> Add End
            </button>
            <span className="toolbar-spacer" />
            <button onClick={() => setZoom((value) => Math.max(60, value - 10))}>
              <ZoomOut size={16} />
            </button>
            <span className="zoom-value">{zoom}%</span>
            <button onClick={() => setZoom((value) => Math.min(140, value + 10))}>
              <ZoomIn size={16} />
            </button>
            <button onClick={fitCanvas} title="Fit canvas" aria-label="Fit canvas">
              <Scan size={15} />
            </button>
            <button
              onClick={toggleFullscreen}
              title={isFullscreen ? 'Exit full screen' : 'Open full screen'}
              aria-label={isFullscreen ? 'Exit full screen' : 'Open full screen'}
            >
              {isFullscreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
            </button>
          </div>
          <div
            ref={canvasViewportRef}
            className="flow-canvas-viewport"
            onPointerDown={beginPan}
            onPointerMove={handlePointerMove}
            onPointerUp={finishDrag}
            onPointerCancel={finishDrag}
          >
            <div
              ref={canvasRef}
              className="flow-canvas-inner"
              style={{
                transform: `scale(${zoom / 100})`,
                height: canvasHeight,
              }}
            >
              <svg
                className="flow-edge-layer"
                viewBox={`0 0 900 ${canvasHeight}`}
                style={{ height: canvasHeight }}
                preserveAspectRatio="none"
              >
                {getEdges().map((edge) => {
                  const midpoint = (edge.sy + edge.ty) / 2;
                  return (
                    <g key={edge.key}>
                      <path
                        d={`M ${edge.sx} ${edge.sy} C ${edge.sx} ${midpoint}, ${edge.tx} ${midpoint}, ${edge.tx} ${edge.ty}`}
                        fill="none"
                        stroke={edge.color}
                        strokeWidth="2.5"
                      />
                      <circle cx={edge.tx} cy={edge.ty} r="4" fill={edge.color} />
                      {edge.label && (
                        <g>
                          <rect
                            x={(edge.sx + edge.tx) / 2 - 38}
                            y={midpoint - 12}
                            width="76"
                            height="24"
                            rx="12"
                            fill={edge.color}
                          />
                          <text
                            x={(edge.sx + edge.tx) / 2}
                            y={midpoint + 4}
                            textAnchor="middle"
                            fill="white"
                            fontSize="11"
                            fontWeight="700"
                          >
                            {edge.label.length > 14 ? `${edge.label.slice(0, 12)}…` : edge.label}
                          </text>
                        </g>
                      )}
                    </g>
                  );
                })}
              </svg>
              {flow.nodes.map((node) => (
                <div
                  key={node.id}
                  role="button"
                  tabIndex={0}
                  onPointerDown={(event) => handlePointerDown(event, node)}
                  onClick={() => setSelected(node.id)}
                  className={`flow-canvas-node ${node.type} ${selected === node.id ? 'selected' : ''}`}
                  style={{
                    left: node.x,
                    top: node.y,
                    width: nodeWidth(node),
                    height: nodeHeight(node),
                  }}
                >
                  <div className="flow-node-symbol">
                    {node.type === 'start' ? (
                      <Flag size={17} />
                    ) : node.type === 'message' ? (
                      <MessageSquare size={18} />
                    ) : node.type === 'end' ? (
                      <CheckCircle2 size={18} />
                    ) : (
                      <MessageCircle size={20} />
                    )}
                  </div>
                  <div className="flow-node-copy">
                    <small>
                      {node.type === 'question'
                        ? `${node.questionId || node.id.toUpperCase()} · Question`
                        : node.type === 'start'
                          ? ''
                          : node.type === 'end'
                            ? 'END'
                            : 'MESSAGE'}
                    </small>
                    <b>{node.title}</b>
                  </div>
                  <button
                    className="flow-node-menu"
                    onPointerDown={(event) => event.stopPropagation()}
                    onClick={(event) => {
                      event.stopPropagation();
                      setSelected(node.id);
                    }}
                    title={node.type === 'start' ? 'Start node' : 'Node options'}
                  >
                    <MoreVertical size={18} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </section>
        <aside className="flow-settings-card">
          {selectedNode ? (
            <>
              <h2>
                {selectedNode.type === 'question'
                  ? 'Question Settings'
                  : selectedNode.type === 'message'
                    ? 'Message Settings'
                    : `${selectedNode.type === 'start' ? 'Start' : 'End'} Settings`}
              </h2>
              <p>Edit the selected node and define answer routing.</p>
              <div className="flow-setting-grid">
                <label>
                  Question ID
                  <input
                    disabled={selectedNode.type !== 'question'}
                    value={selectedNode.questionId || selectedNode.id.toUpperCase()}
                    onChange={(event) =>
                      updateNode(selectedNode.id, {
                        questionId: event.target.value,
                      })
                    }
                  />
                </label>
                <label>
                  Type
                  <select
                    value={selectedNode.type}
                    onChange={(event) => {
                      const type = event.target.value;
                      if (type === 'question' && selectedNode.type !== 'question')
                        updateNode(selectedNode.id, {
                          ...newQuestionNode(
                            selectedNode.id,
                            flow.nodes.filter((node) => node.type === 'question').length + 1,
                            selectedNode.x,
                            selectedNode.y,
                          ),
                        });
                      else
                        updateNode(selectedNode.id, {
                          type,
                        });
                    }}
                    disabled={selectedNode.type === 'start'}
                  >
                    <option value="question">Question</option>
                    <option value="message">Message</option>
                    <option value="end">End</option>
                  </select>
                </label>
              </div>
              <label className="flow-wide-field">
                {selectedNode.type === 'question'
                  ? 'Question text *'
                  : selectedNode.type === 'message'
                    ? 'Message text *'
                    : 'Node title'}
                <textarea
                  value={selectedNode.title || ''}
                  onChange={(event) =>
                    updateNode(selectedNode.id, {
                      title: event.target.value,
                    })
                  }
                />
              </label>
              <label className="flow-wide-field">
                Description
                <textarea
                  value={selectedNode.description || ''}
                  onChange={(event) =>
                    updateNode(selectedNode.id, {
                      description: event.target.value,
                    })
                  }
                  placeholder="Optional helper text"
                />
              </label>
              {selectedNode.type === 'message' && (
                <label className="flow-wide-field">
                  Continue to
                  <select
                    value={selectedNode.nextNodeId || ''}
                    onChange={(event) =>
                      updateNode(selectedNode.id, {
                        nextNodeId: event.target.value,
                      })
                    }
                  >
                    <option value="">Choose next node…</option>
                    {flow.nodes
                      .filter((node) => node.id !== selectedNode.id && node.type !== 'start')
                      .map((node) => (
                        <option key={node.id} value={node.id}>
                          {node.questionId || node.type.toUpperCase()} - {node.title}
                        </option>
                      ))}
                  </select>
                </label>
              )}
              {selectedNode.type === 'question' && (
                <>
                  <div className="flow-section-heading">
                    <h3>Answer Options &amp; Routing</h3>
                  </div>
                  <label className="flow-route-type">
                    Answer type
                    <select
                      value={selectedNode.answerType || 'single'}
                      onChange={(event) =>
                        updateNode(selectedNode.id, {
                          answerType: event.target.value,
                        })
                      }
                    >
                      <option value="single">Single choice</option>
                      <option value="multi">Multiple choice</option>
                    </select>
                  </label>
                  <div className="flow-answer-list">
                    {(selectedNode.options || []).map((option, index) => (
                      <div className="flow-answer-row" key={option.id}>
                        <GripVertical size={16} />
                        <input
                          aria-label="Answer label"
                          value={option.label}
                          onChange={(event) =>
                            updateNode(selectedNode.id, {
                              options: selectedNode.options.map((item) =>
                                item.id === option.id
                                  ? {
                                      ...item,
                                      label: event.target.value,
                                      value: event.target.value,
                                    }
                                  : item,
                              ),
                            })
                          }
                        />
                        <label>
                          Route to
                          <select
                            value={option.nextNodeId || ''}
                            onChange={(event) =>
                              updateNode(selectedNode.id, {
                                options: selectedNode.options.map((item) =>
                                  item.id === option.id
                                    ? {
                                        ...item,
                                        nextNodeId: event.target.value,
                                      }
                                    : item,
                                ),
                              })
                            }
                          >
                            <option value="">Choose next node…</option>
                            {flow.nodes
                              .filter(
                                (node) => node.id !== selectedNode.id && node.type !== 'start',
                              )
                              .map((node) => (
                                <option key={node.id} value={node.id}>
                                  {node.questionId || node.type.toUpperCase()} - {node.title}
                                </option>
                              ))}
                          </select>
                        </label>
                        <button
                          onClick={() =>
                            updateNode(selectedNode.id, {
                              options: selectedNode.options.filter((item) => item.id !== option.id),
                            })
                          }
                          disabled={selectedNode.options.length <= 2}
                          title="Remove answer"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    ))}
                  </div>
                  <button
                    className="flow-add-option"
                    onClick={() =>
                      updateNode(selectedNode.id, {
                        options: [
                          ...selectedNode.options,
                          {
                            id: `${selectedNode.id}-option-${Date.now()}`,
                            label: 'New option',
                            value: 'New option',
                            nextNodeId: '',
                          },
                        ],
                      })
                    }
                  >
                    <Plus size={16} /> Add Answer Option
                  </button>
                  <details className="flow-advanced">
                    <summary>
                      Advanced <ChevronDown size={16} />
                    </summary>
                    <label>
                      Data key
                      <input
                        value={selectedNode.key || ''}
                        onChange={(event) =>
                          updateNode(selectedNode.id, {
                            key: event.target.value,
                          })
                        }
                      />
                    </label>
                    <label className="flow-required">
                      <input
                        type="checkbox"
                        checked={selectedNode.required !== false}
                        onChange={(event) =>
                          updateNode(selectedNode.id, {
                            required: event.target.checked,
                          })
                        }
                      />{' '}
                      Required answer
                    </label>
                    {selectedNode.required === false && (
                      <label>
                        Skip route to
                        <select
                          value={selectedNode.skipNodeId || ''}
                          onChange={(event) =>
                            updateNode(selectedNode.id, {
                              skipNodeId: event.target.value,
                            })
                          }
                        >
                          <option value="">Choose next node…</option>
                          {flow.nodes
                            .filter((node) => node.id !== selectedNode.id && node.type !== 'start')
                            .map((node) => (
                              <option key={node.id} value={node.id}>
                                {node.questionId || node.type.toUpperCase()} - {node.title}
                              </option>
                            ))}
                        </select>
                      </label>
                    )}
                  </details>
                </>
              )}
            </>
          ) : (
            <p>Select a node to edit its settings.</p>
          )}
          {selectedNode && selectedNode.type !== 'start' && (
            <button
              className="flow-delete-node"
              disabled={
                selectedNode.type === 'question' &&
                flow.nodes.filter((node) => node.type === 'question').length <= 1
              }
              onClick={() => {
                markFlow((current) => {
                  const nodes = current.nodes.filter((node) => node.id !== selectedNode.id);
                  return {
                    ...current,
                    nodes,
                    startNodeId:
                      current.startNodeId === selectedNode.id
                        ? nodes.find((node) => node.type === 'question')?.id || ''
                        : current.startNodeId,
                  };
                });
                setSelected('start');
              }}
            >
              <Trash2 size={15} /> Delete node
            </button>
          )}
        </aside>
      </div>
      {status && status !== 'All changes saved' && (
        <div
          className={
            'flow-toast ' + (status.includes('Could') || status.includes('Connect') ? 'error' : '')
          }
        >
          {status}
        </div>
      )}
      {preview && (
        <div className="flow-preview-overlay">
          <div className="flow-preview-modal" role="dialog" aria-modal="true" aria-label="Student preview">
            <div className="flow-preview-head">
              <div>
                <small>STUDENT PREVIEW</small>
                <h2>{flow.name}</h2>
              </div>
              <button aria-label="Close student preview" onClick={() => setPreview(false)}>
                <X />
              </button>
            </div>
            {previewNode ? (
              <>
                <div className="flow-preview-progress">
                  Question {Object.keys(previewAnswers).length + 1}
                </div>
                <h3>{previewNode.title}</h3>
                <p>{previewNode.description}</p>
                <div className="flow-preview-options">
                  {previewNode.options?.map((option) => (
                    <button
                      key={option.id}
                      onClick={() =>
                        answerPreview(
                          previewNode.answerType === 'multi' ? [option.value] : option.value,
                        )
                      }
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <div className="flow-preview-done">
                <CheckCircle2 />
                <h3>Flow complete</h3>
                <p>Student answers follow this published path.</p>
                <button className="flow-add-option" onClick={openPreview}>
                  Restart preview
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
function ShareBranchIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <circle cx="5" cy="4" r="2" stroke="currentColor" strokeWidth="1.8" />
      <circle cx="15" cy="16" r="2" stroke="currentColor" strokeWidth="1.8" />
      <circle cx="15" cy="4" r="2" stroke="currentColor" strokeWidth="1.8" />
      <path d="M5 6v6a4 4 0 0 0 4 4h4M7 4h6" stroke="currentColor" strokeWidth="1.8" />
    </svg>
  );
}
