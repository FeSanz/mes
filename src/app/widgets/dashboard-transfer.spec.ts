import { applyMapping, bottomOf, buildExport, collectRefs, fileSafe, initialMapping, parseExport } from './dashboard-transfer';

const machines = [
  { machine_id: 1, machine_name: 'Prensa', sensors: [{ sensor_id: 10, sensor_name: 'Temp' }, { sensor_id: 11, sensor_name: 'Hum' }] },
  { machine_id: 2, machine_name: 'Horno', sensors: [{ sensor_id: 20, sensor_name: 'Temp horno' }] },
];

const pageWidget = (over: any = {}) => ({
  id: 5, colSize: 6,
  jsonParams: {
    widgetType: 'chart', sensors: [{ sensor_id: 10, sensor_name: 'Temp', machine_id: 1, color: '#f00' }],
    dateRange: 'today', borderFlag: 'Y', dashboard_id: 5, organization_id: 3, name: 'Temperatura', color: '#123456', ...over,
  },
});

describe('dashboard-transfer', () => {
  it('exporta sin claves de página y con el layout visible', () => {
    const exp = buildExport('Línea 1', [pageWidget()], { bg: '#000' }, () => ({ x: 0, y: 2, w: 6, h: 9 }));
    expect(exp.format).toBe('mes-dashboard');
    expect(exp.style).toEqual({ bg: '#000' });
    const w = exp.widgets[0];
    expect(w.name).toBe('Temperatura');
    expect(w.dateRange).toBe('today');
    expect(w.parameters['dashboard_id']).toBeUndefined();
    expect(w.parameters['organization_id']).toBeUndefined();
    expect(w.parameters['layout']).toEqual({ x: 0, y: 2, w: 6, h: 9 });
  });

  it('valida el archivo', () => {
    expect(parseExport('no json').error).toBeTruthy();
    expect(parseExport('{"format":"otro"}').error).toBeTruthy();
    expect(parseExport('{"format":"mes-dashboard","version":1,"widgets":[{"parameters":{}}]}').error).toBeTruthy();
    const ok = parseExport(JSON.stringify(buildExport('X', [pageWidget()], null)));
    expect(ok.error).toBeNull();
    expect(ok.data!.widgets.length).toBe(1);
  });

  it('remapea sensores y máquinas; quita los que no tienen destino', () => {
    const exp = buildExport('X', [
      pageWidget({ sensors: [{ sensor_id: 10, sensor_name: 'Temp' }, { sensor_id: 99, sensor_name: 'Otro' }] }),
      pageWidget({ widgetType: 'availability', sensors: undefined, machine_id: 7, machine_name: 'Vieja' }),
    ], null, () => ({ x: 0, y: 1, w: 4, h: 4 }));
    const refs = collectRefs(exp.widgets);
    expect(refs.map(r => r.kind + ':' + r.id)).toEqual(['sensor:10', 'sensor:99', 'machine:7']);
    const map = initialMapping(refs, machines);
    expect(map).toEqual({ 'sensor:10': '10', 'sensor:99': '', 'machine:7': '' });
    map['machine:7'] = '2';
    const out = applyMapping(exp.widgets, map, machines, 10);
    expect(out[0].parameters['sensors']).toEqual([{ sensor_id: 10, sensor_name: 'Temp', machine_id: 1 }]);
    expect(out[1].parameters['machine_id']).toBe(2);
    expect(out[1].parameters['machine_name']).toBe('Horno');
    expect(out[0].parameters['layout'].y).toBe(11);
    expect(exp.widgets[0].parameters['layout'].y).toBe(1); // no muta
  });

  it('utilidades', () => {
    expect(bottomOf([{ x: 0, y: 0, w: 4, h: 5 }, { x: 4, y: 3, w: 4, h: 6 }, undefined])).toBe(9);
    expect(fileSafe('Línea 1 / Prensas')).toBe('Linea_1_Prensas');
  });
});
