import { DASHBOARD_TEMPLATES, autoAssign, deviceTemplate, niceMax } from './dashboard-templates';
import { collectRefs, parseExport } from './dashboard-transfer';
import { getWidgetDefinition } from './widget-registry';

describe('dashboard-templates', () => {
  it('cada plantilla es un archivo de importación válido con tipos registrados', () => {
    for (const t of DASHBOARD_TEMPLATES) {
      const data = t.build();
      const parsed = parseExport(JSON.stringify(data));
      expect(parsed.error).withContext(t.id).toBeNull();
      for (const w of data.widgets) {
        expect(getWidgetDefinition(w.parameters['widgetType'])).withContext(t.id + ' ' + w.name).toBeTruthy();
        expect(w.parameters['layout']).toBeTruthy();
      }
    }
  });

  it('los widgets no se encimen', () => {
    for (const t of DASHBOARD_TEMPLATES) {
      const cells = new Set<string>();
      for (const w of t.build().widgets) {
        const l = w.parameters['layout'];
        for (let x = l.x; x < l.x + l.w; x++) for (let y = l.y; y < l.y + l.h; y++) {
          const k = x + ',' + y;
          expect(cells.has(k)).withContext(`${t.id}: ${w.name} en ${k}`).toBeFalse();
          cells.add(k);
        }
      }
    }
  });

  it('autoAssign reparte sensores del catálogo en orden', () => {
    const machines = [{ machine_id: 1, machine_name: 'Prensa', sensors: [{ sensor_id: 10, sensor_name: 'A' }, { sensor_id: 11, sensor_name: 'B' }] }];
    const refs = collectRefs(DASHBOARD_TEMPLATES[1].build().widgets);
    const map = autoAssign(refs, machines);
    expect(map['sensor:tpl1']).toBe('10');
    expect(map['machine:tplM1']).toBe('1');
  });

  it('tablero desde un dispositivo: un widget por sensor según lo que mide, sin encimarse y con sensores reales', () => {
    const machine = { machine_id: 7, machine_name: 'Envasadora', sensors: [
      { sensor_id: 1, sensor_name: 'Temperatura', last_value: 62 }, { sensor_id: 2, sensor_name: 'Motor', sensor_icon: 'power-outline', last_value: 1 },
      { sensor_id: 3, sensor_name: 'Nivel tanque', last_value: 40 }, { sensor_id: 4, sensor_name: 'Piezas', last_value: 900 },
      { sensor_id: 5, sensor_name: 'Dato raro', last_value: 3, sensor_color: '#123456' },
    ] };
    const data = deviceTemplate(machine);
    expect(parseExport(JSON.stringify(data)).error).toBeNull();
    const types = data.widgets.map(w => w.parameters['widgetType']);
    expect(types[0]).toBe('banner');
    expect(types).toContain('thermo');
    expect(types).toContain('watertank');
    expect(types[types.length - 1]).toBe('chart');
    expect(data.widgets.length).toBe(1 + 5 + 1);
    const cells = new Set<string>();
    for (const w of data.widgets) {
      expect(getWidgetDefinition(w.parameters['widgetType'])).withContext(w.name).toBeTruthy();
      const l = w.parameters['layout'];
      expect(l.x + l.w).toBeLessThanOrEqual(12);
      for (let x = l.x; x < l.x + l.w; x++) for (let y = l.y; y < l.y + l.h; y++) {
        expect(cells.has(x + ',' + y)).withContext(w.name).toBeFalse();
        cells.add(x + ',' + y);
      }
    }
    const refs = collectRefs(data.widgets);
    expect(autoAssign(refs, [machine])['sensor:1']).toBe('1');   // sensores reales: no hay nada que asignar
    const raro = data.widgets.find(w => w.name === 'Dato raro')!;
    expect(raro.parameters['sensors'][0].color).toBe('#123456');
    expect(niceMax('temperature', 62)).toBe(100);
    expect(niceMax('humidity', 5)).toBe(100);
    expect(niceMax('generic', 0)).toBe(100);
    expect(niceMax('pressure', 6)).toBe(10);
  });
});
