/**
 * Question Flow Service — backend domain service.
 *
 * This module owns reusable workflow rules so callers can share the same state transitions and safeguards.
 */

export const defaultQuestionFlow = {
  id: 'exam-guidance',
  name: 'Exam Guidance Flow',
  startNodeId: 'q1',
  version: 1,
  nodes: [
    {
      id: 'start',
      type: 'start',
      title: 'Start',
      x: 330,
      y: 36,
    },
    {
      id: 'q1',
      questionId: 'Q1',
      type: 'question',
      key: 'examPreparation',
      title: 'Preparing for an exam?',
      description: 'This helps us personalize your learning journey.',
      answerType: 'single',
      required: true,
      x: 215,
      y: 146,
      options: [
        {
          id: 'yes',
          label: 'Yes',
          value: 'Yes',
          nextNodeId: 'q2',
        },
        {
          id: 'no',
          label: 'No',
          value: 'No',
          nextNodeId: 'q3',
        },
      ],
    },
    {
      id: 'q2',
      questionId: 'Q2',
      type: 'question',
      key: 'exam',
      title: 'Which exam?',
      description: 'Select the exam you are preparing for.',
      answerType: 'single',
      required: true,
      x: 70,
      y: 360,
      options: [
        {
          id: 'jee',
          label: 'JEE',
          value: 'JEE',
          nextNodeId: 'q3',
        },
        {
          id: 'neet',
          label: 'NEET',
          value: 'NEET',
          nextNodeId: 'q3',
        },
        {
          id: 'other',
          label: 'Other',
          value: 'Other',
          nextNodeId: 'q3',
        },
      ],
    },
    {
      id: 'q3',
      questionId: 'Q3',
      type: 'question',
      key: 'interests',
      title: 'Choose interests.',
      description: 'Pick the topics you are excited to explore.',
      answerType: 'multi',
      required: true,
      x: 480,
      y: 360,
      options: [
        {
          id: 'business',
          label: 'Business',
          value: 'Business',
          nextNodeId: 'end',
        },
        {
          id: 'coding',
          label: 'Coding',
          value: 'Coding',
          nextNodeId: 'end',
        },
        {
          id: 'music',
          label: 'Music',
          value: 'Music',
          nextNodeId: 'end',
        },
        {
          id: 'art',
          label: 'Art',
          value: 'Art',
          nextNodeId: 'end',
        },
      ],
    },
    {
      id: 'end',
      type: 'end',
      title: 'Complete',
      x: 355,
      y: 585,
    },
  ],
};
export function validateQuestionFlow(flow, { requireReachable = false } = {}) {
  // Validate graph structure before save/publish so a bad draft cannot strand a student mid-flow.
  if (
    !flow ||
    typeof flow !== 'object' ||
    !Array.isArray(flow.nodes) ||
    flow.nodes.length < 2 ||
    flow.nodes.length > 60
  )
    throw new Error('A question flow must contain between 2 and 60 nodes.');
  if (!String(flow.name || '').trim() || String(flow.name).length > 100)
    throw new Error('Enter a flow name up to 100 characters.');
  // Build one lookup while validating IDs so later edge checks can reject
  // duplicate nodes and dangling branches without repeated scans.
  const byId = new Map(),
    questionIds = new Set();
  for (const node of flow.nodes) {
    if (!/^[A-Za-z0-9_-]{1,40}$/.test(String(node.id || '')) || byId.has(node.id))
      throw new Error('Every node needs a unique, simple ID.');
    if (!['start', 'question', 'message', 'end'].includes(node.type))
      throw new Error(`Unsupported node type on ${node.id}.`);
    if (!Number.isFinite(Number(node.x)) || !Number.isFinite(Number(node.y)))
      throw new Error(`Node ${node.id} needs a valid canvas position.`);
    if (node.type === 'question') {
      if (!String(node.title || '').trim() || String(node.title).length > 240)
        throw new Error(`Question ${node.id} needs text up to 240 characters.`);
      if (node.questionId && questionIds.has(String(node.questionId).toUpperCase()))
        throw new Error(`Question ID ${node.questionId} is already used.`);
      if (node.questionId) questionIds.add(String(node.questionId).toUpperCase());
      if (!['single', 'multi'].includes(node.answerType))
        throw new Error(`Question ${node.id} needs a supported answer type.`);
      if (!Array.isArray(node.options) || node.options.length < 2 || node.options.length > 20)
        throw new Error(`Question ${node.id} needs between 2 and 20 answer options.`);
      const optionIds = new Set(),
        values = new Set();
      for (const option of node.options) {
        if (!/^[A-Za-z0-9_-]{1,40}$/.test(String(option.id || '')) || optionIds.has(option.id))
          throw new Error(`Question ${node.id} has an invalid or duplicate answer option.`);
        if (
          !String(option.label || '').trim() ||
          String(option.label).length > 80 ||
          !String(option.value || '').trim()
        )
          throw new Error(`Question ${node.id} has an incomplete answer option.`);
        if (values.has(String(option.value)))
          throw new Error(`Question ${node.id} has duplicate answer values.`);
        optionIds.add(option.id);
        values.add(String(option.value));
      }
      // A single multi-select answer can contain several values, but it cannot
      // sensibly continue down multiple different branches at once.
      if (
        node.answerType === 'multi' &&
        new Set(node.options.map((option) => option.nextNodeId).filter(Boolean)).size > 1
      )
        throw new Error(
          `Multi-select question ${node.id} must route all answers to the same next node.`,
        );
    }
    byId.set(node.id, node);
  }
  const start = byId.get(flow.startNodeId);
  if (!start || start.type !== 'question') throw new Error('Choose a question as the flow start.');
  if (
    flow.nodes.filter((node) => node.type === 'start').length !== 1 ||
    flow.nodes.some((node) => node.type === 'start' && node.id !== 'start')
  )
    throw new Error('A flow needs one Start node.');
  // Normalize each node's outgoing edges for dangling-edge checks and reachability traversal.
  const nextIds = (node) =>
    node.type === 'question'
      ? [...(node.options || []).map((option) => option.nextNodeId), node.skipNodeId].filter(
          Boolean,
        )
      : node.type === 'message'
        ? [node.nextNodeId].filter(Boolean)
        : [];
  for (const node of flow.nodes)
    for (const nextId of nextIds(node))
      if (!byId.has(nextId)) throw new Error(`Node ${node.id} routes to missing node ${nextId}.`);
  // Drafts may remain incomplete while being edited. Publishing opts into
  // stricter checks so every answer and optional skip has a valid destination.
  if (requireReachable) {
    for (const node of flow.nodes) {
      if (node.type === 'question' && node.options.some((option) => !option.nextNodeId))
        throw new Error(`Route every answer in ${node.questionId || node.id} before publishing.`);
      if (node.type === 'question' && node.required === false && !node.skipNodeId)
        throw new Error(`Add a skip route for optional question ${node.questionId || node.id}.`);
      if (node.type === 'message' && !node.nextNodeId)
        throw new Error(`Connect message ${node.id} to the next node before publishing.`);
    }
  }
  // DFS uses a recursion stack (visiting) to detect loops and a completed set
  // (visited) to avoid re-traversing shared branch targets.
  const visiting = new Set(),
    visited = new Set();
  // A visited set safely handles converging branches and also detects unreachable nodes.
  function visit(id) {
    if (visiting.has(id)) throw new Error('Question routes cannot contain loops.');
    if (visited.has(id)) return;
    visiting.add(id);
    for (const nextId of nextIds(byId.get(id))) visit(nextId);
    visiting.delete(id);
    visited.add(id);
  }
  visit(flow.startNodeId);
  if (
    requireReachable &&
    visited.size !== flow.nodes.length - flow.nodes.filter((node) => node.type === 'start').length
  )
    throw new Error('Connect every node to the Start flow before publishing.');
  return {
    ...flow,
    name: String(flow.name).trim(),
    nodes: flow.nodes.map((node) => ({
      ...node,
      x: Math.max(0, Math.min(3000, Number(node.x))),
      y: Math.max(0, Math.min(3000, Number(node.y))),
    })),
  };
}
export function currentQuestion(flow, answers = {}) {
  // Walk the published graph using saved answers until the next unanswered question is found.
  const byId = new Map(flow.nodes.map((node) => [node.id, node]));
  let node = byId.get(flow.startNodeId);
  const seen = new Set();
  while (node && !seen.has(node.id)) {
    seen.add(node.id);
    if (node.type === 'start') {
      node = byId.get(node.nextNodeId);
      continue;
    }
    if (node.type === 'end') return null;
    if (node.type === 'message') {
      if (!Object.hasOwn(answers, node.id)) return node;
      node = byId.get(node.nextNodeId);
      continue;
    }
    if (!Object.hasOwn(answers, node.id)) return node;
    if (answers[node.id] == null || answers[node.id] === '') {
      node = byId.get(node.skipNodeId);
      continue;
    }
    const answer = answers[node.id],
      values = Array.isArray(answer) ? answer : [answer];
    const routes = [
      ...new Set(
        node.options
          .filter((option) => values.includes(option.value))
          .map((option) => option.nextNodeId)
          .filter(Boolean),
      ),
    ];
    if (routes.length !== 1) return null;
    node = byId.get(routes[0]);
  }
  return null;
}
