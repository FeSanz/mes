import {
  normalizeLegacy, createDraft, draftFromWidget, buildCreateBody, buildUpdateBody,
  applyDraftToJsonParams, changeDraftType, validateDraft, applyPreset, matchPreset,
} from './widget-config';
import { WIDGET_REGISTRY, getWidgetDefinition, widgetsByCategory } from './widget-registry';

const machines = [{ machine_id: 7, machine_name: 'Prensa', sensors: [{ sensor_id: 70, sensor_name: 'Temp' }] }];

describe('widget-registry', () => {
  it('cubre los 14 tipos heredados con tipo único', () => {
    const legacy = ['chart', 'heatmap', 'number', 'table', 'alerts', 'sparkline', 'availability', 'plantmap'];
    legacy.forEach(t => expect(getWidgetDefinition(t)?.legacy).withContext(t).toBeTrue());
    // On/Off, Contador e indicadores (Gauge, Termómetro, Nivel, Barra) se rehicieron con los mismos parámetros guardados.
    ['onoff', 'counter', 'gauge', 'thermo', 'watertank', 'progressbar'].forEach(t => expect(getWidgetDefinition(t)?.legacy).withContext(t).toBeFalsy());
    const types = WIDGET_REGISTRY.map(d => d.type);
    expect(new Set(types).size).toBe(types.length);
  });
  it('agrupa por categoría sin categorías vacías', () => {
    const groups = widgetsByCategory();
    expect(groups.every(g => g.items.length > 0)).toBeTrue();
    expect(groups.map(g => g.category)).toContain('indicadores');
  });
  it('cada tipo carga su componente', async () => {
    for (const def of WIDGET_REGISTRY) {
      const cmp = await def.load();
      expect(cmp).withContext(def.type).toBeTruthy();
    }
  });
});

describe('widget-config', () => {
  const row = {
    dashboard_id: 12, name: 'Horno', col_size: 6, date_range: 'last24h', border_flag: 'N', color: '#111111', organization_id: 3,
    parameters: { widgetType: 'gauge', chartType: 'area', sensors: [{ sensor_id: 70, min: 0, max: 200 }], annotations: [{ y: 1 }], extraKey: 'x' },
  };

  it('normalizeLegacy produce la misma forma que la página usaba', () => {
    const w = normalizeLegacy(row, 0);
    expect(w.id).toBe(12);
    expect(w.colSize).toBe(6);
    expect(w.jsonParams['widgetType']).toBe('gauge');
    expect(w.jsonParams['dateRange']).toBe('last24h');
    expect(w.jsonParams['borderFlag']).toBe('N');
    expect(w.jsonParams['dashboard_id']).toBe(12);
    expect(normalizeLegacy({ ...row, col_size: null }, 0).colSize).toBe(4);
  });

  it('editar conserva parámetros que el widget no edita (no pierde datos)', () => {
    const w = normalizeLegacy(row, 0);
    const draft = draftFromWidget(w.jsonParams);
    draft.params['sensors'][0].max = 300;
    draft.name = 'Horno 2';
    const body = buildUpdateBody(draft, 5);
    expect(body.parameters['annotations']).toEqual([{ y: 1 }]);
    expect(body.parameters['extraKey']).toBe('x');
    expect(body.parameters['sensors'][0].max).toBe(300);
    // no se guardan las claves que agrega la página
    ['dateRange', 'borderFlag', 'dashboard_id', 'organization_id', 'name', 'color']
      .forEach(k => expect(body.parameters[k]).withContext(k).toBeUndefined());
    expect(body).toEqual(jasmine.objectContaining({ name: 'Horno 2', color: '#111111', border_flag: 'N', updated_by: 5 }));
    // el original no se mutó
    expect(w.jsonParams['sensors'][0].max).toBe(200);
  });

  it('alta: mismas claves que el modal anterior', () => {
    const draft = createDraft('gauge', machines, 2);
    const body = buildCreateBody(draft, { groupId: 9, userId: 5, index: 3 });
    expect(body.name).toBe('Widget 3');
    expect(body.dateRange).toBe('last7days');
    expect(body.dashboard_group_id).toBe(9);
    const keys = ['widgetType', 'chartType', 'size', 'sensors', 'border', 'radius', 'annotations', 'aggregation', 'shades',
      'yMax', 'yMin', 'selectedIcon', 'showNumber', 'orientation', 'statuses', 'limit', 'windowRange', 'machine_id', 'machine_name'];
    keys.forEach(k => expect(k in body.parameters).withContext(k).toBeTrue());
    expect(body.parameters['rules']).toBeUndefined();
    expect(body.parameters['sensors'][0]).toEqual(jasmine.objectContaining({ machine_id: 7, sensor_id: 70, sensor_name: 'Temp' }));
  });

  it('alta heatmap guarda rules; sparkline guarda su ventana en date_range', () => {
    expect(buildCreateBody(createDraft('heatmap', machines, 0), { groupId: 1, userId: 1, index: 1 }).parameters['rules'].length).toBe(1);
    const spark = createDraft('sparkline', machines, 0);
    spark.dateRange = 'today';
    expect(buildCreateBody(spark, { groupId: 1, userId: 1, index: 1 }).dateRange).toBe('today');
  });

  it('tipos nuevos traen sus valores por defecto', () => {
    expect(createDraft('indicator', machines, 0).params['variant']).toBe('arc');
    expect(createDraft('metric', machines, 0).params['showTrend']).toBe('Y');
  });

  it('cambiar a un tipo de un solo sensor recorta la lista', () => {
    const d = createDraft('number', machines, 0);
    d.params['sensors'].push({ sensor_id: 71 });
    expect(changeDraftType(d, 'gauge').params['sensors'].length).toBe(1);
  });

  it('cambiar de tipo no hereda claves propias del tipo anterior', () => {
    const banner = createDraft('banner', machines, 0);
    expect(banner.params['subtitle']).toBe('Resumen de producción');
    expect(banner.params['textColor']).toBeUndefined(); // sin color fijo: blanco o negro según el fondo
    const text = changeDraftType(banner, 'text');
    expect(text.params['subtitle']).toBeUndefined();
    expect(text.params['title']).toBeUndefined();
    expect(text.params['text']).toContain('Indicaciones');
    expect(text.params['sensors'].length).toBe(1); // las claves comunes se conservan
  });

  it('applyDraftToJsonParams mantiene ids de la página', () => {
    const w = normalizeLegacy(row, 0);
    const d = draftFromWidget(w.jsonParams);
    d.color = '#222222';
    const jp = applyDraftToJsonParams(w.jsonParams, d);
    expect(jp['dashboard_id']).toBe(12);
    expect(jp['organization_id']).toBe(3);
    expect(jp['color']).toBe('#222222');
  });

  it('valida sensor y máquina', () => {
    const d = createDraft('gauge', [], 0);
    expect(validateDraft(d)).toContain('sensor');
    const a = createDraft('availability', [], 0);
    expect(validateDraft(a)).toContain('máquina');
    expect(validateDraft(createDraft('gauge', machines, 0))).toBeNull();
  });

  it('plantillas: la primera coincide con los valores por defecto y se aplican sin perder datos', () => {
    for (const def of WIDGET_REGISTRY.filter(d => d.presets?.length)) {
      const d = createDraft(def.type, machines, 0);
      expect(matchPreset(d.params, def.presets)).withContext(def.type).toBe(def.presets![0].id);
      for (const p of def.presets!) {
        const out = applyPreset(d.params, p);
        expect(matchPreset(out, def.presets)).withContext(def.type + '/' + p.id).toBe(p.id);
        expect(out['sensors']).toEqual(d.params['sensors']);
      }
    }
    const tank = getWidgetDefinition('watertank')!;
    const bar = applyPreset(createDraft('watertank', machines, 0).params, tank.presets!.find(p => p.id === 'barra')!);
    expect(applyPreset(bar, tank.presets![0])['variant']).toBeUndefined();
  });

  it('colores del reloj: "como el tablero" por defecto; cada combinación se reconoce y se puede quitar', () => {
    const def = getWidgetDefinition('clock')!;
    const d = createDraft('clock', machines, 0);
    expect(matchPreset(d.params, def.colorPresets)).toBe('tablero');
    for (const p of def.colorPresets!) expect(matchPreset(applyPreset(d.params, p), def.colorPresets)).withContext(p.id).toBe(p.id);
    const lcd = applyPreset(d.params, def.colorPresets!.find(p => p.id === 'lcd')!);
    expect(applyPreset(lcd, def.colorPresets![0])['style']).toBeUndefined();
  });

  it('texto: "Nota" coincide con widgets sin plantilla y la quita', () => {
    const def = getWidgetDefinition('text')!;
    const d = createDraft('text', machines, 0);
    expect(matchPreset(d.params, def.presets)).toBe('nota');
    const board = applyPreset(d.params, def.presets!.find(p => p.id === 'pizarra')!);
    expect(board['textStyle']).toBe('board');
    expect('textStyle' in applyPreset(board, def.presets![0])).toBeFalse();
  });

  it('el mapa de calor nuevo guarda sus reglas al crearlo', () => {
    const d = createDraft('heatgrid', machines, 0);
    d.params = applyPreset(d.params, getWidgetDefinition('heatgrid')!.presets!.find(p => p.id === 'semaforo')!);
    expect(buildCreateBody(d, { groupId: 1, userId: 1, index: 1 }).parameters['rules'].length).toBe(3);
  });
});
