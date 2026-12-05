import {
  linkPoints, nextId, nodeBox, normalizeScada, pasteNodes, pathD, portPos, removeNodes, routeOrtho, scadaSensorIds, snap, starterScada,
} from './scada-model';
import { alarmState, computeStates, flowDuration, formatValue, linkState, nodeState, onState, rangeRatio } from './scada-bindings';
import { SCADA_OBJECTS, themeVars } from './scada-themes';

describe('scada-model', () => {
  it('normaliza: descarta tipos desconocidos, ids repetidos y tuberías sueltas', () => {
    const m = normalizeScada({
      view: { w: 50, h: 9000 },
      nodes: [
        { id: 'a', kind: 'tank', x: 1, y: 2 },
        { id: 'a', kind: 'pump' },
        { id: 'b', kind: 'pump', rot: 95 },
        { id: 'c', kind: 'raro' },
      ],
      links: [
        { id: 'l1', from: ['a', 'out'], to: ['b', 'in'] },
        { id: 'l2', from: ['a', 'nope'], to: ['b', 'in'] },
        { id: 'l3', from: ['a', 'out'], to: ['c', 'in'] },
      ],
    });
    expect(m.view.w).toBe(200);
    expect(m.view.h).toBe(4000);
    expect(m.nodes.map(n => n.id)).toEqual(['a', 'b']);
    expect(m.nodes[0].w).toBe(120);
    expect(m.nodes[1].rot).toBe(90);
    expect(m.links.map(l => l.id)).toEqual(['l1']);
  });

  it('acepta JSON en texto y texto inválido', () => {
    expect(normalizeScada('{"nodes":[{"id":"x","kind":"led"}]}').nodes.length).toBe(1);
    expect(normalizeScada('{malo').nodes.length).toBe(0);
    expect(normalizeScada(null).nodes.length).toBe(0);
  });

  it('lista los sensores sin repetir', () => {
    const m = normalizeScada({
      nodes: [{ id: 't', kind: 'tank', bind: { level: { sensor_id: 5 }, alarm: { sensor_id: 5, above: 90 } } },
        { id: 'p', kind: 'pump', bind: { run: { sensor_id: 7 } } }],
      links: [{ id: 'l', from: ['t', 'out'], to: ['p', 'in'], bind: { flow: { sensor_id: 9 } } }],
    });
    expect(scadaSensorIds(m).sort()).toEqual(['5', '7', '9']);
  });

  it('ubica puertos con el giro del nodo', () => {
    const n = { id: 'v', kind: 'valve' as const, x: 0, y: 0, w: 100, h: 100, rot: 0 };
    expect(portPos(n, 'in')).toEqual({ p: [0, 68], dir: 'left' });
    expect(portPos({ ...n, rot: 90 }, 'in')).toEqual({ p: [32, 0], dir: 'up' });
    expect(portPos({ ...n, rot: 180 }, 'out')).toEqual({ p: [0, 32], dir: 'left' });
    expect(portPos(n, 'nada')).toBeNull();
  });

  it('caja girada', () => {
    expect(nodeBox({ id: 't', kind: 'tank', x: 0, y: 0, w: 100, h: 200, rot: 90 })).toEqual({ x: -50, y: 50, w: 200, h: 100 });
  });

  it('traza tuberías ortogonales', () => {
    expect(routeOrtho([0, 0], 'right', [100, 50], 'left')).toEqual([[0, 0], [50, 0], [50, 50], [100, 50]]);
    expect(routeOrtho([0, 0], 'right', [100, 0], 'left')).toEqual([[0, 0], [100, 0]]);
    expect(routeOrtho([0, 0], 'right', [100, 100], 'up')).toEqual([[0, 0], [100, 0], [100, 100]]);
    expect(routeOrtho([0, 0], 'down', [100, 100], 'left')).toEqual([[0, 0], [0, 100], [100, 100]]);
  });

  it('trazo con esquinas redondeadas', () => {
    expect(pathD([[0, 0], [100, 0]])).toBe('M0 0 L100 0');
    expect(pathD([[0, 0], [100, 0], [100, 100]], 10)).toBe('M0 0 L90 0 Q100 0 100 10 L100 100');
  });

  it('puntos de una tubería del diagrama inicial', () => {
    const m = starterScada();
    expect(linkPoints(m, m.links[0])!.length).toBeGreaterThan(1);
  });

  it('ids, imán, borrar y pegar', () => {
    const m = starterScada();
    expect(nextId(m, 't')).toBe('t2');
    expect(snap(13, 10)).toBe(10);
    expect(snap(13, 10, false)).toBe(13);
    const r = removeNodes(m, new Set(['p1']));
    expect(r.nodes.some(n => n.id === 'p1')).toBeFalse();
    expect(r.links.length).toBe(0);
    const t1 = m.nodes.find(n => n.id === 't1')!, p1 = m.nodes.find(n => n.id === 'p1')!;
    const p = pasteNodes(m, [t1, p1], m.links, 20, 20);
    expect(p.added).toEqual(['t2', 'p2', 'l3']);
    expect(p.model.links[2].from).toEqual(['t2', 'out']);
    expect(p.model.nodes.find(n => n.id === 't2')!.x).toBe(t1.x + 20);
  });
});

describe('scada-bindings', () => {
  it('rango a fracción', () => {
    expect(rangeRatio(50, undefined)).toBe(0.5);
    expect(rangeRatio(150, { sensor_id: 1, min: 0, max: 100 })).toBe(1);
    expect(rangeRatio(5, { sensor_id: 1, min: 0, max: 20 })).toBe(0.25);
    expect(rangeRatio(null, undefined)).toBeNull();
  });

  it('encendido y alarma', () => {
    expect(onState(1, undefined)).toBeTrue();
    expect(onState(0, undefined)).toBeFalse();
    expect(onState(30, { sensor_id: 1, above: 50 })).toBeFalse();
    expect(onState(3, { sensor_id: 1, below: 5 })).toBeTrue();
    expect(alarmState(95, { sensor_id: 1, above: 90 })).toBeTrue();
    expect(alarmState(5, { sensor_id: 1, below: 10 })).toBeTrue();
    expect(alarmState(50, { sensor_id: 1 })).toBeFalse();
  });

  it('formato', () => {
    expect(formatValue(null, 1, 'bar')).toBe('— bar');
    expect(formatValue(3.14159, 2, '')).toBe('3.14');
  });

  it('estado de un nodo', () => {
    const s = nodeState({ id: 't', kind: 'tank', x: 0, y: 0, w: 1, h: 1, rot: 0,
      bind: { level: { sensor_id: 5, min: 0, max: 200 }, alarm: { sensor_id: 5, above: 150 } } }, { '5': 160 });
    expect(s.level).toBe(0.8);
    expect(s.alarm).toBeTrue();
    expect(s.run).toBeNull();
  });

  it('flujo de tubería', () => {
    const l = { id: 'l', from: ['a', 'out'] as [string, string], to: ['b', 'in'] as [string, string] };
    expect(linkState(l, {}).flow).toBe(0);
    expect(linkState({ ...l, always: true }, {}).flow).toBe(0.6);
    expect(linkState({ ...l, bind: { flow: { sensor_id: 9, min: 0, max: 60 } } }, { '9': 30 }).flow).toBe(0.5);
    expect(linkState({ ...l, bind: { flow: { sensor_id: 9 } } }, { '9': 0 }).dur).toBe(0);
    expect(flowDuration(1)).toBe(0.4);
  });

  it('estados de demostración', () => {
    const m = starterScada();
    const st = computeStates(m, {}, true);
    expect(st.nodes['p1'].run).toBeTrue();
    expect(st.links['l1'].flow).toBeGreaterThan(0);
  });
});

describe('SCADA plantillas', () => {
  it('guarda el estilo válido y descarta el raro', () => {
    expect(normalizeScada({ theme: 'control' }).theme).toBe('control');
    expect(normalizeScada({ theme: '<x>' }).theme).toBeUndefined();
  });
  it('las plantillas de objetos son diagramas válidos', () => {
    for (const o of SCADA_OBJECTS) {
      const m = normalizeScada({ nodes: o.nodes, links: o.links });
      expect(m.nodes.length).withContext(o.id).toBe(o.nodes.length);
      expect(m.links.length).withContext(o.id).toBe(o.links.length);
    }
  });
  it('insertar una plantilla dos veces no repite ids', () => {
    const o = SCADA_OBJECTS[0];
    let m = pasteNodes(normalizeScada(null), o.nodes, o.links, 0, 0).model;
    m = pasteNodes(m, o.nodes, o.links, 50, 50).model;
    expect(new Set(m.nodes.map(n => n.id)).size).toBe(o.nodes.length * 2);
    expect(m.links.length).toBe(o.links.length * 2);
  });
  it('tema sin fondo no cambia colores', () => {
    expect(themeVars('')).toEqual({});
    expect(themeVars('control')['--sc-pipe']).toBeTruthy();
  });
});
