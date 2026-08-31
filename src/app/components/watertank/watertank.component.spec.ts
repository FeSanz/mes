import { ComponentFixture, TestBed, waitForAsync } from '@angular/core/testing';
import { IonicModule } from '@ionic/angular';
import { MessageService } from 'primeng/api';

import { ApiService } from 'src/app/services/api.service';
import { WaterTankComponent } from './watertank.component';

describe('WaterTankComponent', () => {
  let component: WaterTankComponent;
  let fixture: ComponentFixture<WaterTankComponent>;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      // El componente es standalone: va en imports. En declarations, TestBed
      // lanza "component is standalone and cannot be declared in an NgModule".
      imports: [IonicModule.forRoot(), WaterTankComponent],
      // ApiService -> AlertsService -> MessageService (PrimeNG), que en la app
      // provee el bootstrap y aqui no hay.
      providers: [MessageService]
    }).compileComponents();

    // ngOnInit lee data.sensors[0] y se va a la red. El widget necesita su
    // configuracion, y la peticion se deja pendiente a proposito: aqui se
    // prueba que el componente se monta, no el pipeline de datos. OJO:
    // CapacitorHttp no se puede espiar (es un Proxy) -- se espia ApiService.
    const api = TestBed.inject(ApiService);
    spyOn(api, 'GetRequestRender').and.returnValue(new Promise(() => {}));

    fixture = TestBed.createComponent(WaterTankComponent);
    component = fixture.componentInstance;
    component.data = {
      color: '#ffffff',
      sensors: [{ sensor_id: 1, min: 0, max: 100, minColor: '#000000', maxColor: '#ffffff' }],
    } as any;
    fixture.detectChanges();
  }));

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
