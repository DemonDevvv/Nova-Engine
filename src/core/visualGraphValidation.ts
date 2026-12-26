import type { VisualScriptEdge, VisualScriptGraph, VisualScriptNode } from './types';

export interface GraphValidationIssue {
  code: 'missing-node' | 'missing-port' | 'kind-mismatch' | 'type-mismatch' | 'duplicate' | 'occupied-input' | 'self-link';
  message: string;
}

function findPort(node: VisualScriptNode, portId: string, direction: 'input' | 'output') {
  return (direction === 'input' ? node.inputs : node.outputs).find((port) => port.id === portId);
}

/** Validates a proposed edge against the graph's declared port contract. */
export function validateVisualScriptEdge(
  graph: VisualScriptGraph,
  edge: Omit<VisualScriptEdge, 'id'>
): GraphValidationIssue | null {
  if (edge.fromNodeId === edge.toNodeId) {
    return { code: 'self-link', message: 'Un nodo no puede conectarse directamente consigo mismo.' };
  }
  const from = graph.nodes.find((node) => node.id === edge.fromNodeId);
  const to = graph.nodes.find((node) => node.id === edge.toNodeId);
  if (!from || !to) return { code: 'missing-node', message: 'El nodo de origen o destino ya no existe.' };

  const output = findPort(from, edge.fromPortId, 'output');
  const input = findPort(to, edge.toPortId, 'input');
  if (!output || !input) return { code: 'missing-port', message: 'El puerto seleccionado no existe.' };
  if (output.kind !== input.kind || edge.kind !== output.kind) {
    return { code: 'kind-mismatch', message: 'No se pueden conectar puertos de ejecución y de valor entre sí.' };
  }
  if (
    output.kind === 'value' &&
    output.valueType && input.valueType &&
    output.valueType !== 'any' && input.valueType !== 'any' &&
    output.valueType !== input.valueType
  ) {
    return { code: 'type-mismatch', message: `Tipos incompatibles: ${output.valueType} → ${input.valueType}.` };
  }

  if (graph.edges.some((existing) =>
    existing.fromNodeId === edge.fromNodeId &&
    existing.fromPortId === edge.fromPortId &&
    existing.toNodeId === edge.toNodeId &&
    existing.toPortId === edge.toPortId
  )) {
    return { code: 'duplicate', message: 'Esta conexión ya existe.' };
  }

  if (graph.edges.some((existing) =>
    existing.toNodeId === edge.toNodeId && existing.toPortId === edge.toPortId
  )) {
    return { code: 'occupied-input', message: 'Este puerto de entrada ya tiene una conexión.' };
  }

  return null;
}
