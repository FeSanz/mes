import { ARM_PX, EDGE_PX, MAX_STEP, armedStep, edgeStep } from './edge-autoscroll';

describe('edge-autoscroll', () => {
  it('no se mueve lejos de los bordes', () => {
    expect(edgeStep(500, 0, 1000)).toBe(0);
    expect(edgeStep(0 + EDGE_PX + 1, 0, 1000)).toBe(0);
  });

  it('arriba sube y abajo baja, más rápido cerca o fuera del borde', () => {
    expect(edgeStep(70, 0, 1000)).toBeLessThan(0);
    expect(edgeStep(930, 0, 1000)).toBeGreaterThan(0);
    expect(Math.abs(edgeStep(5, 0, 1000))).toBeGreaterThan(Math.abs(edgeStep(60, 0, 1000)));
    expect(edgeStep(-50, 0, 1000)).toBe(-MAX_STEP);
    expect(edgeStep(1200, 0, 1000)).toBe(MAX_STEP);
  });

  it('contenedor bajo: franja de máximo un tercio; tamaño inválido = 0', () => {
    expect(edgeStep(50, 0, 150)).toBe(0);
    expect(edgeStep(10, 0, 150)).toBeLessThan(0);
    expect(edgeStep(10, 100, 100)).toBe(0);
  });

  it('solo desplaza hacia el borde al que se movió el puntero', () => {
    expect(armedStep(10, 950, 950, 0, 1000)).toBe(0);              // tomó el asa ya en la franja inferior
    expect(armedStep(10, 950 + ARM_PX, 950, 0, 1000)).toBe(10);    // bajó: sí
    expect(armedStep(10, 900, 950, 0, 1000)).toBe(0);              // subió dentro de la franja: no baja
    expect(armedStep(-10, 40, 40, 0, 1000)).toBe(0);
    expect(armedStep(-10, 40 - ARM_PX, 40, 0, 1000)).toBe(-10);
    expect(armedStep(10, 998, 994, 0, 1000)).toBe(10);             // empezó pegado al borde: poco basta
    expect(armedStep(0, 500, 100, 0, 1000)).toBe(0);
  });
});
