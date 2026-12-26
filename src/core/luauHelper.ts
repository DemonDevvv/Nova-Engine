import type { ScriptDiagnostic, ScriptEngineAdapter } from './adapters';
import type { VisualScriptGraph, VisualScriptNode } from './types';

export const LUAU_AUTOCOMPLETE_ITEMS: Array<{ label: string; detail: string; kind: 'keyword' | 'api' | 'callback' }> = [
  { label: 'on_ready', detail: 'Callback al iniciar nodo', kind: 'callback' },
  { label: 'on_update', detail: 'Callback por frame (delta)', kind: 'callback' },
  { label: 'on_fixed_update', detail: 'Callback físico fijo', kind: 'callback' },
  { label: 'on_area_enter', detail: 'Evento al entrar en Area2D', kind: 'callback' },
  { label: 'Input.get_axis', detail: '(neg, pos) -> number', kind: 'api' },
  { label: 'Input.is_pressed', detail: '(action) -> boolean', kind: 'api' },
  { label: 'self.position.x', detail: 'Posición local X', kind: 'api' },
  { label: 'self.position.y', detail: 'Posición local Y', kind: 'api' },
  { label: 'self.rotation', detail: 'Rotación en grados', kind: 'api' },
  { label: 'self.scale', detail: 'Vector escala (x, y)', kind: 'api' },
  { label: 'self.visible', detail: 'Visibilidad del nodo', kind: 'api' },
  { label: 'Audio.play', detail: '(sound_name)', kind: 'api' },
  { label: 'Scene.load', detail: '(scene_name)', kind: 'api' },
  { label: 'local', detail: 'Declaración local', kind: 'keyword' },
  { label: 'function', detail: 'Definir función', kind: 'keyword' },
  { label: 'return', detail: 'Devolver valor', kind: 'keyword' },
  { label: 'elseif', detail: 'Rama condicional', kind: 'keyword' },
  { label: 'while', detail: 'Bucle condicional', kind: 'keyword' },
];

const LUA_KEYWORDS = new Set([
  'local',
  'function',
  'end',
  'return',
  'if',
  'then',
  'else',
  'elseif',
  'for',
  'in',
  'do',
  'while',
  'repeat',
  'until',
  'and',
  'or',
  'not',
  'true',
  'false',
  'nil',
  'export',
  'type',
]);

const ENGINE_GLOBALS = new Set(['self', 'Input', 'Scene', 'Audio', 'Physics', 'Math', 'print', 'pairs', 'ipairs', 'math']);

export interface CodeToken {
  type: 'keyword' | 'global' | 'string' | 'number' | 'comment' | 'func' | 'plain';
  text: string;
}

export function tokenizeLuauLine(line: string): CodeToken[] {
  const tokens: CodeToken[] = [];
  let i = 0;
  while (i < line.length) {
    // Comment
    if (line[i] === '-' && line[i + 1] === '-') {
      tokens.push({ type: 'comment', text: line.slice(i) });
      break;
    }
    // String
    if (line[i] === '"' || line[i] === "'") {
      const quote = line[i];
      let j = i + 1;
      while (j < line.length && line[j] !== quote) {
        if (line[j] === '\\') j++;
        j++;
      }
      tokens.push({ type: 'string', text: line.slice(i, Math.min(line.length, j + 1)) });
      i = j + 1;
      continue;
    }
    // Number
    if (/[0-9]/.test(line[i])) {
      let j = i + 1;
      while (j < line.length && /[0-9._]/.test(line[j])) j++;
      tokens.push({ type: 'number', text: line.slice(i, j) });
      i = j;
      continue;
    }
    // Identifier
    if (/[A-Za-z_]/.test(line[i])) {
      let j = i + 1;
      while (j < line.length && /[A-Za-z0-9_]/.test(line[j])) j++;
      const word = line.slice(i, j);
      const nextChar = line[j];
      if (LUA_KEYWORDS.has(word)) {
        tokens.push({ type: 'keyword', text: word });
      } else if (ENGINE_GLOBALS.has(word)) {
        tokens.push({ type: 'global', text: word });
      } else if (nextChar === '(') {
        tokens.push({ type: 'func', text: word });
      } else {
        tokens.push({ type: 'plain', text: word });
      }
      i = j;
      continue;
    }
    tokens.push({ type: 'plain', text: line[i] });
    i++;
  }
  return tokens;
}

export const luauStaticAdapter: ScriptEngineAdapter = {
  id: 'web-luau-static',
  label: 'Analizador léxico estático Luau/Lua (sin runtime en navegador)',
  executesRuntime: false,

  validateSyntax(code: string): ScriptDiagnostic[] {
    const diagnostics: ScriptDiagnostic[] = [];
    const lines = code.split('\n');
    let blockDepth = 0;
    let parenDepth = 0;
    let braceDepth = 0;
    let bracketDepth = 0;

    lines.forEach((rawLine, idx) => {
      const lineNum = idx + 1;
      // Strip comments and strings for lightweight structural check
      let cleaned = '';
      let inStr: string | null = null;
      for (let i = 0; i < rawLine.length; i++) {
        const ch = rawLine[i];
        if (inStr) {
          if (ch === '\\') {
            i++;
            continue;
          }
          if (ch === inStr) inStr = null;
          continue;
        }
        if (ch === '-' && rawLine[i + 1] === '-') {
          break;
        }
        if (ch === '"' || ch === "'") {
          inStr = ch;
          continue;
        }
        cleaned += ch;
      }

      if (inStr) {
        diagnostics.push({
          line: lineNum,
          column: rawLine.length,
          severity: 'error',
          message: 'Cadena de texto sin cerrar en esta línea.',
        });
      }

      for (const ch of cleaned) {
        if (ch === '(') parenDepth++;
        if (ch === ')') {
          parenDepth--;
          if (parenDepth < 0) {
            diagnostics.push({
              line: lineNum,
              column: 1,
              severity: 'error',
              message: 'Paréntesis de cierre ")" sin apertura correspondiente.',
            });
            parenDepth = 0;
          }
        }
        if (ch === '{') braceDepth++;
        if (ch === '}') {
          braceDepth--;
          if (braceDepth < 0) {
            diagnostics.push({
              line: lineNum,
              column: 1,
              severity: 'error',
              message: 'Llave de cierre "}" sin apertura correspondiente.',
            });
            braceDepth = 0;
          }
        }
        if (ch === '[') bracketDepth++;
        if (ch === ']') bracketDepth--;
      }

      const words = cleaned.match(/\b[A-Za-z_][A-Za-z0-9_]*\b/g) || [];
      for (const w of words) {
        if (w === 'function' || w === 'if' || w === 'for' || w === 'while') {
          blockDepth++;
        } else if (w === 'end') {
          blockDepth--;
          if (blockDepth < 0) {
            diagnostics.push({
              line: lineNum,
              column: 1,
              severity: 'error',
              message: 'Palabra clave "end" inesperada.',
            });
            blockDepth = 0;
          }
        }
      }

      if (/\bTODO\b|\bFIXME\b/.test(rawLine)) {
        diagnostics.push({
          line: lineNum,
          column: 1,
          severity: 'warn',
          message: 'Nota pendiente detectada en comentario.',
        });
      }
    });

    if (blockDepth > 0) {
      diagnostics.push({
        line: lines.length,
        column: 1,
        severity: 'error',
        message: `Falta${blockDepth === 1 ? '' : 'n'} ${blockDepth} cierre${blockDepth === 1 ? '' : 's'} "end".`,
      });
    }
    if (parenDepth > 0) {
      diagnostics.push({
        line: lines.length,
        column: 1,
        severity: 'error',
        message: 'Hay paréntesis "(" sin cerrar.',
      });
    }
    if (braceDepth > 0) {
      diagnostics.push({
        line: lines.length,
        column: 1,
        severity: 'error',
        message: 'Hay llaves "{" sin cerrar.',
      });
    }

    return diagnostics;
  },
};

/**
 * Generates an illustrative Luau script preview directly from a serializable
 * VisualScriptGraph, matching the planned future Rust/Luau compiler pipeline.
 */
export function generateLuauFromGraph(graph: VisualScriptGraph): string {
  const byId = new Map<string, VisualScriptNode>();
  graph.nodes.forEach((n) => byId.set(n.id, n));

  const nextExec = (nodeId: string, portId: string): VisualScriptNode | undefined => {
    const edge = graph.edges.find((e) => e.fromNodeId === nodeId && e.fromPortId === portId && e.kind === 'exec');
    return edge ? byId.get(edge.toNodeId) : undefined;
  };

  const emitNode = (node: VisualScriptNode, indent: string, visited: Set<string>): string[] => {
    if (visited.has(node.id)) return [`${indent}-- (ciclo evitado en ${node.title})`];
    visited.add(node.id);
    const out: string[] = [];

    switch (node.kind) {
      case 'math_add':
        out.push(`${indent}local result = ${node.params.a ?? 0} + ${node.params.b ?? 0}`);
        break;
      case 'math_mul':
        out.push(`${indent}local result = ${node.params.a ?? 1} * ${node.params.b ?? 1}`);
        break;
      case 'var_get':
        out.push(`${indent}local ${String(node.params.name || 'val')} = self.${String(node.params.name || 'speed')}`);
        break;
      case 'var_set':
        out.push(`${indent}self.${String(node.params.name || 'speed')} = ${JSON.stringify(node.params.value ?? 0)}`);
        break;
      case 'action_move':
        out.push(
          `${indent}self.position.x = self.position.x + (${Number(node.params.dx ?? 100)}) * delta`
        );
        out.push(
          `${indent}self.position.y = self.position.y + (${Number(node.params.dy ?? 0)}) * delta`
        );
        break;
      case 'action_log':
        out.push(`${indent}print(${JSON.stringify(String(node.params.message ?? 'Evento Nova'))})`);
        break;
      case 'action_rotate':
        out.push(`${indent}self.rotation = self.rotation + (${Number(node.params.degrees ?? 45)}) * delta`);
        break;
      case 'func_custom':
        out.push(`${indent}${String(node.params.fnName || 'mi_funcion')}()`);
        break;
      case 'cond_branch': {
        out.push(`${indent}if ${String(node.params.expression || 'true')} then`);
        const tNode = nextExec(node.id, 'exec_true');
        if (tNode) out.push(...emitNode(tNode, indent + '  ', new Set(visited)));
        const fNode = nextExec(node.id, 'exec_false');
        if (fNode) {
          out.push(`${indent}else`);
          out.push(...emitNode(fNode, indent + '  ', new Set(visited)));
        }
        out.push(`${indent}end`);
        return out;
      }
      case 'loop_repeat': {
        const count = Number(node.params.count ?? 3);
        out.push(`${indent}for i = 1, ${count} do`);
        const body = nextExec(node.id, 'exec_body');
        if (body) out.push(...emitNode(body, indent + '  ', new Set(visited)));
        out.push(`${indent}end`);
        const done = nextExec(node.id, 'exec_done');
        if (done) out.push(...emitNode(done, indent, visited));
        return out;
      }
      default:
        out.push(`${indent}-- ${node.title}`);
        break;
    }

    const follow = nextExec(node.id, 'exec_out');
    if (follow) {
      out.push(...emitNode(follow, indent, visited));
    }
    return out;
  };

  const lines: string[] = [
    `-- Generado como vista previa desde Visual Scripting: "${graph.name}"`,
    '-- Nota: la ejecución real de Luau requiere el runtime nativo en Rust.',
    'local Generated = {}',
    '',
  ];

  const events = graph.nodes.filter((n) => n.category === 'event');
  if (events.length === 0) {
    lines.push('-- Añade un nodo de Evento (on_ready / on_update) para generar funciones.');
  } else {
    for (const ev of events) {
      const fnName = ev.kind === 'event_ready' ? 'on_ready' : ev.kind === 'event_area' ? 'on_area_enter' : 'on_update';
      const args = fnName === 'on_update' ? 'delta' : fnName === 'on_area_enter' ? 'other' : '';
      lines.push(`function Generated:${fnName}(${args})`);
      const first = nextExec(ev.id, 'exec_out');
      if (first) {
        lines.push(...emitNode(first, '  ', new Set([ev.id])));
      } else {
        lines.push('  -- Sin acciones conectadas');
      }
      lines.push('end');
      lines.push('');
    }
  }

  lines.push('return Generated');
  return lines.join('\n');
}
