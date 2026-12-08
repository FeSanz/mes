import { cumulativeBuckets, formatCount, realtimeIncrement, sumBuckets, toBuckets } from './counter-math';

describe('counter-math', () => {
  it('toBuckets ordena ascendente y descarta valores inválidos', () => {
    const b = toBuckets([{ time: '2026-01-01T02:00:00Z', value: '5' }, { time: '2026-01-01T01:00:00Z', value: 3 }, { time: 'x', value: 1 }]);
    expect(b.map(x => x.value)).toEqual([3, 5]);
  });

  it('modo suma', () => {
    expect(sumBuckets([{ t: 1, value: 3 }, { t: 2, value: 4.5 }])).toBe(7.5);
  });

  it('totalizador: crecimiento, huecos entre buckets y reinicio', () => {
    const mins = [{ t: 1, value: 100 }, { t: 2, value: 112 }, { t: 3, value: 2 }];
    const maxs = [{ t: 1, value: 110 }, { t: 2, value: 120 }, { t: 3, value: 9 }];
    // b1: 10 · b2: 8 + hueco 2 = 10 · b3 (reinicio): 7 + 2 = 9
    expect(cumulativeBuckets(mins, maxs).map(b => b.value)).toEqual([10, 10, 9]);
  });

  it('incremento en tiempo real', () => {
    expect(realtimeIncrement('sum', 4, null)).toBe(4);
    expect(realtimeIncrement('count', 37.5, null)).toBe(1);
    expect(realtimeIncrement('cumulative', 130, 120)).toBe(10);
    expect(realtimeIncrement('cumulative', 3, 120)).toBe(3);   // reinicio
    expect(realtimeIncrement('cumulative', 5, null)).toBe(0);
  });

  it('formato completo o compacto según espacio', () => {
    expect(formatCount(1234, 0, 10)).toBe('1,234');
    expect(formatCount(1234567, 0, 5)).not.toBe('1,234,567');
  });
});
