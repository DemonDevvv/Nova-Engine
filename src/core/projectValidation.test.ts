import assert from 'node:assert/strict';
import { test } from 'node:test';
import { validateProjectShape } from './webStorage';

const node = (id: string, parentId: string | null = null) => ({
  id,
  name: id,
  type: 'Node2D',
  parentId,
  order: 0,
  visible: true,
  locked: false,
  expanded: true,
  transform: { position: { x: 0, y: 0 }, rotation: 0, scale: { x: 1, y: 1 } },
  components: [],
});

const project = (nodes: unknown[]) => ({
  id: 'project_test',
  name: 'Test project',
  activeSceneId: 'scene_main',
  settings: {},
  scenes: [{ id: 'scene_main', name: 'Main', nodes }],
});

test('migrates older project data and fills safe defaults', () => {
  const result = validateProjectShape(project([node('root')]));
  assert.equal(result.schemaVersion, '0.2.0');
  assert.equal(result.activeSceneId, 'scene_main');
  assert.equal(result.settings.defaultScriptLang, 'luau');
  assert.equal(result.scenes[0].nodes.length, 1);
});

test('rejects duplicate node identifiers', () => {
  assert.throws(() => validateProjectShape(project([node('same'), node('same')])), /duplicado/);
});

test('rejects missing hierarchy parents', () => {
  assert.throws(() => validateProjectShape(project([node('child', 'missing')])), /padre.*no existe/);
});

test('rejects hierarchy cycles', () => {
  assert.throws(() => validateProjectShape(project([node('a', 'b'), node('b', 'a')])), /ciclo/);
});

test('rejects non-finite transforms', () => {
  const invalid = node('root');
  invalid.transform.position.x = Number.NaN;
  assert.throws(() => validateProjectShape(project([invalid])), /valores no numéricos/);
});
