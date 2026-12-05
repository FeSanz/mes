import { filterByText, normalizeText, pageSizeFor, paginate } from './list-pager';

describe('list-pager', () => {
  const groups = [
    { group_name: 'Producción planta 1', organization_name: 'SIKA' },
    { group_name: 'Energía', organization_name: 'Polak' },
    { group_name: 'Calidad', organization_name: 'SIKA Planta' },
  ];

  it('busca sin acentos y con varias palabras', () => {
    expect(normalizeText(' Producción ')).toBe('produccion');
    expect(filterByText(groups, 'produccion', ['group_name']).length).toBe(1);
    expect(filterByText(groups, 'sika', ['group_name', 'organization_name']).length).toBe(2);
    expect(filterByText(groups, 'sika calidad', ['group_name', 'organization_name']).length).toBe(1);
    expect(filterByText(groups, '  ', ['group_name']).length).toBe(3);
  });

  it('tamaño de página = mitad del alto de la ventana', () => {
    expect(pageSizeFor(1080)).toBe(8);
    expect(pageSizeFor(700)).toBe(5);
    expect(pageSizeFor(200)).toBe(3);
    expect(pageSizeFor(0)).toBe(8);
  });

  it('paginación con página fuera de rango', () => {
    const list = Array.from({ length: 10 }, (_, i) => i);
    expect(paginate(list, 0, 4)).toEqual({ items: [0, 1, 2, 3], page: 0, pages: 3, total: 10 });
    expect(paginate(list, 9, 4).items).toEqual([8, 9]);
    expect(paginate(list, -2, 4).page).toBe(0);
    expect(paginate([], 0, 4)).toEqual({ items: [], page: 0, pages: 1, total: 0 });
  });
});
