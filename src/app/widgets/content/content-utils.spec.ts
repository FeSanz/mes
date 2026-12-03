import { clampNum, safeColor, safeLink } from './content-utils';

describe('content-utils', () => {
  it('safeLink acepta http(s) y rutas internas, rechaza otros esquemas', () => {
    expect(safeLink('https://example.com/a')).toBe('https://example.com/a');
    expect(safeLink('/monitoring/3')).toBe('/monitoring/3');
    expect(safeLink('javascript:alert(1)')).toBeNull();
    expect(safeLink('//evil.com')).toBeNull();
    expect(safeLink('')).toBeNull();
  });
  it('safeColor solo hex', () => {
    expect(safeColor('#fff', '#000')).toBe('#fff');
    expect(safeColor('red;background:url(x)', '#000')).toBe('#000');
  });
  it('clampNum', () => {
    expect(clampNum('50', 0, 10, 3)).toBe(10);
    expect(clampNum('x', 0, 10, 3)).toBe(3);
  });
});
