import { fakeAsync, flushMicrotasks, tick } from '@angular/core/testing';
import { DashboardDataService } from './dashboard-data.service';

describe('DashboardDataService', () => {
  let api: any;
  let service: DashboardDataService;

  beforeEach(() => {
    localStorage.removeItem('dashboardBatch');
    api = {
      PostRequestRenderQuiet: jasmine.createSpy('PostRequestRenderQuiet'),
      GetRequestRender: jasmine.createSpy('GetRequestRender').and.callFake((url: string) => Promise.resolve({ legacy: url })),
    };
    service = new DashboardDataService(api);
  });

  it('agrupa varias peticiones en una sola llamada y adapta a la forma vieja', fakeAsync(() => {
    api.PostRequestRenderQuiet.and.callFake((_: string, body: any) => {
      const [r1, r2, r3] = body.requests;
      return Promise.resolve({ status: 200, data: { errorsExistFlag: false, items: {
        [r1.key]: { kind: 'latest', items: [{ sensor_id: 1, sensor_name: 'T', value: '5', date_time: 'd' }] },
        [r2.key]: { kind: 'latest', items: [{ sensor_id: 1, sensor_name: 'T', value: '5', date_time: 'd' }, { sensor_id: 2, sensor_name: 'H', value: '7', date_time: 'e' }] },
        [r3.key]: { kind: 'series', items: [{ sensor_id: 3, sensor_name: 'P', data: [{ id: 9, value: '1', time: 't' }] }] },
      } } });
    });
    let one: any, many: any, ser: any;
    service.latestOne(1).then(r => one = r);
    service.latestMany(['1', '2']).then(r => many = r);
    service.series(['3'], 's', 'e', { maxPoints: 1000 }).then(r => ser = r);
    tick(0); flushMicrotasks();

    expect(api.PostRequestRenderQuiet).toHaveBeenCalledTimes(1);
    const sent = api.PostRequestRenderQuiet.calls.mostRecent().args[1].requests;
    expect(sent.map((r: any) => r.kind)).toEqual(['latest', 'latest', 'series']);
    expect(sent[2].maxPoints).toBe(1000);
    expect(api.GetRequestRender).not.toHaveBeenCalled();
    // misma forma que GET sensorData/:id
    expect(one.items).toEqual({ sensor_name: 'T', data: [{ value: '5', time: 'd' }] });
    // misma forma que GET sensorsLatest
    expect(many.items.length).toBe(2);
    // misma forma que GET sensorsData (sensor_id como string)
    expect(ser.items[0].sensor_id).toBe('3');
    expect(ser.items[0].data[0]).toEqual({ id: 9, value: '1', time: 't' });
  }));

  it('si el batch no existe (404) usa los endpoints viejos y no lo reintenta', fakeAsync(() => {
    api.PostRequestRenderQuiet.and.returnValue(Promise.resolve({ status: 404, data: null }));
    let r: any;
    service.latestOne(4).then(x => r = x);
    tick(0); flushMicrotasks();
    expect(r).toEqual({ legacy: 'sensorData/4' });

    service.series(['1', '2'], 'S', 'E').then(x => r = x);
    tick(0); flushMicrotasks();
    expect(api.PostRequestRenderQuiet).toHaveBeenCalledTimes(1); // no reintenta
    expect(r).toEqual({ legacy: 'sensorsData/?sensors=1,2&start=S&end=E' });
  }));

  it('un request con error (p.ej. sin acceso) cae al endpoint viejo; los demás no', fakeAsync(() => {
    api.PostRequestRenderQuiet.and.callFake((_: string, body: any) => {
      const [r1, r2] = body.requests;
      return Promise.resolve({ status: 200, data: { errorsExistFlag: false, items: {
        [r1.key]: { error: 'Sin acceso a sensores', denied: [10] },
        [r2.key]: { kind: 'heatmap', items: [{ sensor_id: 11, sensor_name: 'X', data: [] }] },
      } } });
    });
    let a: any, b: any;
    service.latestMany([10]).then(x => a = x);
    service.heatmap([11], 'S', 'E', 'max').then(x => b = x);
    tick(0); flushMicrotasks();
    expect(a).toEqual({ legacy: 'sensorsLatest/?sensorIDs=10' });
    expect(b.items[0].sensor_id).toBe('11');
    expect(api.GetRequestRender).toHaveBeenCalledTimes(1);
  }));

  it('dashboardBatch=off usa siempre los endpoints viejos', fakeAsync(() => {
    localStorage.setItem('dashboardBatch', 'off');
    let r: any;
    service.latestOne(1).then(x => r = x);
    flushMicrotasks();
    expect(api.PostRequestRenderQuiet).not.toHaveBeenCalled();
    expect(r).toEqual({ legacy: 'sensorData/1' });
    localStorage.removeItem('dashboardBatch');
  }));

  it('catálogo: cachea, devuelve copias y no cachea errores', fakeAsync(() => {
    api.GetRequestRender.and.returnValue(Promise.resolve({ items: [{ machine_id: 1, sensors: [] }] }));
    let c1: any, c2: any;
    service.catalog(3, false).then(x => c1 = x);
    service.catalog(3).then(x => c2 = x);
    flushMicrotasks();
    expect(api.GetRequestRender).toHaveBeenCalledTimes(1);
    c1.items[0].machine_id = 99;          // mutar una copia no afecta a la otra
    expect(c2.items[0].machine_id).toBe(1);

    service.invalidateCatalog(3);
    api.GetRequestRender.and.returnValue(Promise.resolve(null)); // error
    service.catalog(3); flushMicrotasks();
    service.catalog(3); flushMicrotasks();
    expect(api.GetRequestRender).toHaveBeenCalledTimes(3);
  }));
});
