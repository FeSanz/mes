import { ComponentFixture, TestBed } from '@angular/core/testing';
import { IonicModule } from '@ionic/angular';
import { MessageService } from 'primeng/api';
import { PopoverController } from '@ionic/angular/standalone';
import { provideRouter } from '@angular/router';
import { DevicesPage } from './devices.page';

describe('DevicesPage', () => {
  let component: DevicesPage;
  let fixture: ComponentFixture<DevicesPage>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [IonicModule.forRoot(), DevicesPage],
      providers: [MessageService, PopoverController, provideRouter([])],
    });
    fixture = TestBed.createComponent(DevicesPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  // El editor de formulas guarda RECONSTRUYENDO desde los bloques: lo que el
  // tokenizador tire, se pierde en la base al guardar. Perder los parentesis
  // convertia "(sensor_value + 5) * 2" en "sensor_value + 5 * 2" -- otro
  // calculo, sin aviso.
  describe('convertirFormulaABloques', () => {
    const ciclo = (formula: string) =>
      component.convertirFormulaABloques(formula).map((b: any) => b.value).join(' ');

    it('conserva los parentesis en el ciclo editar -> guardar', () => {
      expect(ciclo('(sensor_value + 5) * 2')).toBe('( sensor_value + 5 ) * 2');
    });

    it('map(...) queda como un solo bloque y los decimales enteros', () => {
      const bloques = component.convertirFormulaABloques('map(X, 0, 1023, 0, 100) * 1.5');
      expect(bloques[0].type).toBe('function');
      expect(bloques[0].value).toBe('map(X, 0, 1023, 0, 100)');
      expect(bloques.map((b: any) => b.value)).toEqual(['map(X, 0, 1023, 0, 100)', '*', '1.5']);
    });
  });
});
