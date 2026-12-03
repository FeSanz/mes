import { DASHBOARD_TEMPLATES, autoAssign } from './dashboard-templates';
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
});
