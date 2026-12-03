import { isDashboardRange, withDashboardRange } from './dashboard-range';

describe('dashboard-range', () => {
  it('aplica el rango a los tipos que lo soportan', () => {
    const w = { widgetType: 'chart', dateRange: 'last1h' };
    expect(withDashboardRange(w, 'today')).toEqual({ widgetType: 'chart', dateRange: 'today' });
    expect(w.dateRange).toBe('last1h'); // no muta
  });

  it('no toca otros tipos, widgets con rango propio ni rangos no soportados', () => {
    const gauge = { widgetType: 'gauge', dateRange: 'last1h' };
    expect(withDashboardRange(gauge, 'today')).toBe(gauge);
    const own = { widgetType: 'counter', dateRange: 'today', ownRange: 'Y' };
    expect(withDashboardRange(own, 'last7days')).toBe(own);
    const spark = { widgetType: 'sparkline', dateRange: 'last1h' };
    expect(withDashboardRange(spark, 'last30days')).toBe(spark);
  });

  it('sin rango devuelve el mismo widget', () => {
    const w = { widgetType: 'chart', dateRange: 'last1h' };
    expect(withDashboardRange(w, '')).toBe(w);
    expect(withDashboardRange(w, null)).toBe(w);
  });

  it('valida valores', () => {
    expect(isDashboardRange('today')).toBeTrue();
    expect(isDashboardRange('')).toBeTrue();
    expect(isDashboardRange('ayer')).toBeFalse();
  });
});
