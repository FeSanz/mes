import { fakeAsync, tick, discardPeriodicTasks } from '@angular/core/testing';
import { RealtimeService } from './realtime.service';

/** WebSocket falso para probar el multiplexado sin red. */
class FakeSocket {
  static instances: FakeSocket[] = [];
  static OPEN = 1; static CONNECTING = 0; static CLOSED = 3;
  readyState = 0;
  sent: any[] = [];
  onopen: any; onmessage: any; onclose: any; onerror: any;
  constructor(public url: string) { FakeSocket.instances.push(this); }
  send(data: string) { this.sent.push(JSON.parse(data)); }
  close() { this.readyState = 3; this.onclose?.(); }
  open() { this.readyState = 1; this.onopen?.(); }
  emit(sensorId: any, value: any) { this.onmessage?.({ data: JSON.stringify({ data: { sensorId, value, time: 't' } }) }); }
}

describe('RealtimeService', () => {
  let originalWs: any;
  let service: RealtimeService;
  const legacy: any = { SuscribeById: jasmine.createSpy('SuscribeById') };

  beforeEach(() => {
    originalWs = (window as any).WebSocket;
    (window as any).WebSocket = FakeSocket;
    FakeSocket.instances = [];
    localStorage.removeItem('realtimeMode');
    // 2º argumento: servicio de datos (solo se usa al reponer lecturas tras reconectar)
    service = new RealtimeService(legacy, { latestMany: () => Promise.resolve({}) } as any);
  });
  afterEach(() => { (window as any).WebSocket = originalWs; });

  it('usa UN solo socket para varios sensores y reparte por sensorId', fakeAsync(() => {
    const a: any[] = [], b: any[] = [], b2: any[] = [];
    service.subscribeSensor(1, m => a.push(m.data.value));
    service.subscribeSensor(2, m => b.push(m.data.value));
    service.subscribeSensor('2', m => b2.push(m.data.value));
    expect(FakeSocket.instances.length).toBe(1);
    const s = FakeSocket.instances[0];
    s.open();
    tick(0);
    expect(s.sent[0]).toEqual({ typews: 'sensor-subscribe', sensors: ['1', '2'] });
    s.emit(1, 10); s.emit(2, 20); s.emit(3, 30);
    expect(a).toEqual([10]);
    expect(b).toEqual([20]);
    expect(b2).toEqual([20]);
    discardPeriodicTasks();
  }));

  it('desuscribe del servidor solo cuando ya nadie escucha el sensor', fakeAsync(() => {
    const u1 = service.subscribeSensor(5, () => { });
    const u2 = service.subscribeSensor(5, () => { });
    const s = FakeSocket.instances[0];
    s.open(); tick(0);
    u1(); tick(0);
    expect(s.sent.some(m => m.typews === 'sensor-unsubscribe')).toBeFalse();
    u2(); tick(0);
    expect(s.sent).toContain({ typews: 'sensor-unsubscribe', sensors: ['5'] });
    tick(10000); // cierre por inactividad
    expect(s.readyState).toBe(3);
    discardPeriodicTasks();
  }));

  it('reconecta y vuelve a suscribir todo lo activo', fakeAsync(() => {
    service.subscribeSensor(7, () => { });
    service.subscribeSensor(8, () => { });
    const first = FakeSocket.instances[0];
    first.open(); tick(0);
    first.close();          // caída del servidor
    tick(1000);             // backoff inicial
    expect(FakeSocket.instances.length).toBe(2);
    const second = FakeSocket.instances[1];
    second.open(); tick(0);
    expect(second.sent[0]).toEqual({ typews: 'sensor-subscribe', sensors: ['7', '8'] });
    discardPeriodicTasks();
  }));

  it('scope.clear() libera todas las suscripciones del widget', fakeAsync(() => {
    const destroyCallbacks: any[] = [];
    const scope = service.scope({ onDestroy: (fn: any) => destroyCallbacks.push(fn) } as any);
    const got: any[] = [];
    scope.sensor(1, m => got.push(m));
    scope.sensor(2, m => got.push(m));
    const s = FakeSocket.instances[0];
    s.open(); tick(0);
    destroyCallbacks.forEach(fn => fn()); // ngOnDestroy
    tick(0);
    s.emit(1, 1);
    expect(got.length).toBe(0);
    expect(s.sent).toContain({ typews: 'sensor-unsubscribe', sensors: ['1', '2'] });
    discardPeriodicTasks();
  }));

  it('modo legacy usa WebSocketService.SuscribeById por sensor', () => {
    localStorage.setItem('realtimeMode', 'legacy');
    legacy.SuscribeById.and.returnValue(Promise.resolve({ unsubscribe: () => { } }));
    service.subscribeSensor(9, () => { });
    expect(legacy.SuscribeById).toHaveBeenCalledWith({ sensor_id: 9 }, 'sensor', jasmine.any(Function));
    expect(FakeSocket.instances.length).toBe(0);
    localStorage.removeItem('realtimeMode');
  });
});
