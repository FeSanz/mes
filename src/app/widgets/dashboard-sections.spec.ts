import { groupBySection, layoutInSection, moveItem, sortSections } from './dashboard-sections';

describe('dashboard-sections', () => {
  const sections = sortSections([
    { section_id: 2, name: 'B', index: 1 }, { section_id: 1, name: 'A', index: 0, collapsed: true }, { name: 'sin id' },
  ]);

  it('ordena por index y limpia', () => {
    expect(sections.map(s => s.section_id)).toEqual([1, 2]);
    expect(sections[0].collapsed).toBeTrue();
    expect(sections[1].settings).toEqual({});
  });

  it('reparte widgets; sección inexistente → principal', () => {
    const ws = [{ id: 1, sectionId: null }, { id: 2, sectionId: 2 }, { id: 3, sectionId: 99 }, { id: 4 }];
    const g = groupBySection(ws, sections);
    expect(g.main.map(w => w.id)).toEqual([1, 3, 4]);
    expect(g.by.get(2)!.map(w => w.id)).toEqual([2]);
    expect(g.by.get(1)).toEqual([]);
  });

  it('al mover, el widget queda debajo y conserva su tamaño', () => {
    const target = [{ id: 9, jsonParams: { layout: { x: 0, y: 0, w: 6, h: 5 } } }];
    expect(layoutInSection(target, { x: 3, y: 20, w: 4, h: 7 })).toEqual({ x: 0, y: 5, w: 4, h: 7 });
    expect(layoutInSection([], { x: 3, y: 20, w: 4, h: 7 })).toEqual({ x: 0, y: 0, w: 4, h: 7 });
  });

  it('moveItem respeta los límites', () => {
    expect(moveItem([1, 2, 3], 0, 1)).toEqual([2, 1, 3]);
    expect(moveItem([1, 2, 3], 0, -1)).toEqual([1, 2, 3]);
  });
});
