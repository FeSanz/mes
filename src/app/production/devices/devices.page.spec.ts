import { ComponentFixture, TestBed } from '@angular/core/testing';
import { IonicModule } from '@ionic/angular';
import { MessageService } from 'primeng/api';
import { PopoverController } from '@ionic/angular/standalone';
import { provideRouter } from '@angular/router';
import { DevicesPage } from './devices.page';
import { tokenizeFormula, tokensToFormula } from 'src/app/models/sensor-formula';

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

  // El editor de fórmulas guarda reconstruyendo desde las fichas: lo que el tokenizador tire
  // se pierde al guardar. Perder los paréntesis cambiaba el cálculo sin aviso.
  describe('fórmula en fichas', () => {
    const ciclo = (formula: string) => tokensToFormula(tokenizeFormula(formula)).replace(/\s+/g, '');

    it('conserva los paréntesis en el ciclo editar -> guardar', () => {
      expect(ciclo('(sensor_value + 5) * 2')).toBe('(sensor_value+5)*2');
    });

    it('conserva los decimales', () => {
      expect(ciclo('sensor_value * 1.5')).toBe('sensor_value*1.5');
    });
  });
});
