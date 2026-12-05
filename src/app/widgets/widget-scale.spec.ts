import { canFit, canScale, contentZoom, readScale, responsiveCellHeight, scaleValue, stepScale } from './widget-scale';
import { GRID_CELL_HEIGHT } from './widget-layout';

describe('widget-scale', () => {
  it('fila adaptable: normal en 2K, más baja en HD, con mínimo', () => {
    expect(responsiveCellHeight(1300)).toBe(GRID_CELL_HEIGHT);
    expect(responsiveCellHeight(940)).toBe(43);
    expect(responsiveCellHeight(620)).toBe(32);
    expect(responsiveCellHeight(0)).toBe(GRID_CELL_HEIGHT);
  });

  it('zoom = proporción de la fila × escala manual', () => {
    expect(contentZoom('thermo', undefined, GRID_CELL_HEIGHT)).toBe(1);
    expect(contentZoom('thermo', 80, GRID_CELL_HEIGHT)).toBe(0.8);
    expect(contentZoom('thermo', 100, 39)).toBe(0.75);
    expect(contentZoom('thermo', 150, 39)).toBe(1.13);
  });

  it('gráficas y mapas no se escalan', () => {
    expect(canScale('chart')).toBeFalse();
    expect(contentZoom('chart', 50, 32)).toBe(1);
    expect(canScale('gauge')).toBeTrue();
    expect(canFit('gauge')).toBeTrue();
    expect(canFit('table')).toBeFalse();
    expect(canFit('chart')).toBeFalse();
  });

  it('pasos de escala', () => {
    expect(readScale('abc')).toBe(100);
    expect(readScale('')).toBe(100);
    expect(scaleValue(100)).toBe('');
    expect(scaleValue(80)).toBe('80');
    expect(readScale(300)).toBe(100);
    expect(stepScale(100, -1)).toBe(90);
    expect(stepScale(100, 1)).toBe(110);
    expect(stepScale(50, -1)).toBe(50);
    expect(stepScale(150, 1)).toBe(150);
    expect(stepScale(85, 1)).toBe(90);
    expect(stepScale(85, -1)).toBe(80);
  });
});
