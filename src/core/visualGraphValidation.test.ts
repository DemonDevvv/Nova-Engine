import assert from 'node:assert/strict';
import { test } from 'node:test';
import { validateVisualScriptEdge } from './visualGraphValidation';
import type { VisualScriptGraph } from './types';

const graph: VisualScriptGraph = {
  id: 'graph',
  name: 'Graph',
  targetNodeId: null,
  nodes: [
    {
      id: 'source', category: 'event', kind: 'event_ready', title: 'Ready', x: 0, y: 0,
      inputs: [], outputs: [{ id: 'exec_out', label: 'Next', kind: 'exec' }, { id: 'number', label: 'Value', kind: 'value', valueType: 'number' }],
      params: {},
    },
    {
      id: 'target', category: 'action', kind: 'action_log', title: 'Log', x: 100, y: 0,
      inputs: [{ id: 'exec_in', label: 'In', kind: 'exec' }, { id: 'text', label: 'Text', kind: 'value', valueType: 'string' }],
      outputs: [{ id: 'exec_out', label: 'Next', kind: 'exec' }],
      params: {},
    },
    {
      id: 'target2', category: 'action', kind: 'action_log', title: 'Log 2', x: 200, y: 0,
      inputs: [{ id: 'exec_in', label: 'In', kind: 'exec' }],
      outputs: [],
      params: {},
    },
    {
      id: 'source2', category: 'event', kind: 'event_ready', title: 'Ready 2', x: 0, y: 100,
      inputs: [], outputs: [{ id: 'exec_out', label: 'Next', kind: 'exec' }], params: {},
    },
  ],
  edges: [],
};

test('accepts compatible execution connections', () => {
  assert.equal(validateVisualScriptEdge(graph, {
    fromNodeId: 'source', fromPortId: 'exec_out',
    toNodeId: 'target', toPortId: 'exec_in', kind: 'exec',
  }), null);
});

test('rejects incompatible value types', () => {
  assert.equal(validateVisualScriptEdge(graph, {
    fromNodeId: 'source', fromPortId: 'number',
    toNodeId: 'target', toPortId: 'text', kind: 'value',
  })?.code, 'type-mismatch');
});

test('rejects missing ports and self-links', () => {
  assert.equal(validateVisualScriptEdge(graph, {
    fromNodeId: 'source', fromPortId: 'missing',
    toNodeId: 'target', toPortId: 'exec_in', kind: 'exec',
  })?.code, 'missing-port');
  assert.equal(validateVisualScriptEdge(graph, {
    fromNodeId: 'source', fromPortId: 'exec_out',
    toNodeId: 'source', toPortId: 'exec_out', kind: 'exec',
  })?.code, 'self-link');
});

test('rejects duplicate and occupied inputs', () => {
  const connected = {
    ...graph,
    edges: [{
      id: 'edge1', fromNodeId: 'source', fromPortId: 'exec_out',
      toNodeId: 'target', toPortId: 'exec_in', kind: 'exec' as const,
    }],
  };
  assert.equal(validateVisualScriptEdge(connected, {
    fromNodeId: 'source', fromPortId: 'exec_out',
    toNodeId: 'target', toPortId: 'exec_in', kind: 'exec',
  })?.code, 'duplicate');
  assert.equal(validateVisualScriptEdge(connected, {
    fromNodeId: 'source2', fromPortId: 'exec_out',
    toNodeId: 'target', toPortId: 'exec_in', kind: 'exec',
  })?.code, 'occupied-input');
  assert.equal(validateVisualScriptEdge(connected, {
    fromNodeId: 'source', fromPortId: 'exec_out',
    toNodeId: 'target2', toPortId: 'exec_in', kind: 'exec',
  }), null);
  assert.equal(validateVisualScriptEdge(connected, {
    fromNodeId: 'source', fromPortId: 'exec_out',
    toNodeId: 'target', toPortId: 'text', kind: 'exec',
  })?.code, 'kind-mismatch');
});
