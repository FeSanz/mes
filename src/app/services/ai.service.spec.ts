import { AiService } from './ai.service';

/**
 * El interruptor del boton: de donde sale el si/no que decide si se dibuja la
 * burbuja.
 *
 *   cd mes && npx ng test --include=src/app/services/ai.service.spec.ts
 *
 * Sin TestBed a proposito, igual que ai-chat.component.spec.ts: aqui no hay
 * plantilla ni inyeccion que probar. AiService solo usa ApiService para cerrar
 * sesion, y por este camino no pasa.
 *
 * Lo que se prueba es la PRECEDENCIA. El cliente tiene dos fuentes que no
 * siempre coinciden: la foto que llego en el login (userData.Company.Settings)
 * y la respuesta de ahora (GET /ai/enabled). Encender el bot en una compañia
 * cambia la segunda y no la primera -- ese era el fallo: el boton tardaba un
 * login en aparecer.
 */
describe('AiService: cuando se dibuja el boton', () => {

  const settingsDelLogin = (valor: string) => JSON.stringify({
    Company: { Settings: [{ Name: 'AI_FLAG', Value: valor, EnabledFlag: 'Y', Type: 'AI' }] },
  });

  /** Una respuesta de GET /ai/enabled con el envoltorio del backend. */
  const respuesta = (status: number, enabled?: boolean) => Promise.resolve({
    status, data: { errorsExistFlag: false, message: 'OK', totalResults: 1, items: { enabled } },
  });

  /**
   * Sustituye la peticion. No se espia CapacitorHttp: es un Proxy de
   * registerPlugin() y spyOn() no lo agarra -- se instala sin quejarse y el
   * servicio sigue llamando al de verdad, que en Karma no va a ningun lado.
   */
  const contesta = (svc: AiService, cual: () => Promise<any>) => {
    const espia = jasmine.createSpy('pedirEstado').and.callFake(cual);
    (svc as any).pedirEstado = espia;
    return espia;
  };

  let servicio: AiService;

  beforeEach(() => {
    localStorage.setItem('isLogged', 'true');
    localStorage.setItem('tk', 'token-de-prueba');
    localStorage.setItem('userData', settingsDelLogin('false'));
    servicio = new AiService(null as any);
  });

  afterEach(() => {
    localStorage.removeItem('isLogged');
    localStorage.removeItem('tk');
    localStorage.removeItem('userData');
  });

  it('sin sesion no hay boton, aunque el servidor diga que si', async () => {
    contesta(servicio, () => respuesta(200, true));
    await servicio.refrescar();
    localStorage.setItem('isLogged', 'false');
    expect(servicio.habilitado()).toBe(false);
  });

  it('sin respuesta del servidor manda la foto del login', () => {
    localStorage.setItem('userData', settingsDelLogin('true'));
    expect(new AiService(null as any).habilitado()).toBe(true);
    localStorage.setItem('userData', settingsDelLogin('false'));
    expect(new AiService(null as any).habilitado()).toBe(false);
  });

  // EL caso. El login dijo que no porque en ese momento era que no; despues se
  // encendio AI_FLAG en la base. Antes de esto hacia falta volver a entrar.
  it('el servidor enciende el boton sin volver a iniciar sesion', async () => {
    expect(servicio.habilitado()).toBe(false);            // la foto del login
    contesta(servicio, () => respuesta(200, true));
    expect(await servicio.refrescar()).toBe(true);
    expect(servicio.habilitado()).toBe(true);
  });

  // Y al reves, que es el que evita dibujar un boton que solo sabe dar 403.
  it('el servidor tambien lo apaga, aunque el login dijera que si', async () => {
    localStorage.setItem('userData', settingsDelLogin('true'));
    servicio = new AiService(null as any);
    expect(servicio.habilitado()).toBe(true);
    contesta(servicio, () => respuesta(200, false));
    await servicio.refrescar();
    expect(servicio.habilitado()).toBe(false);
  });

  it('un 403 apaga el boton; un 500 o una caida lo dejan como estaba', async () => {
    let cual = () => respuesta(200, true);
    contesta(servicio, () => cual());
    await servicio.refrescar();
    expect(servicio.habilitado()).toBe(true);

    (servicio as any).preguntadoEn = 0;                   // que no lo pare el plazo
    cual = () => Promise.reject(new Error('sin red')) as any;
    await servicio.refrescar();
    expect(servicio.habilitado())
      .withContext('un parpadeo de red no es motivo para quitarle el boton a nadie').toBe(true);

    (servicio as any).preguntadoEn = 0;
    cual = () => respuesta(500);
    await servicio.refrescar();
    expect(servicio.habilitado()).withContext('un 500 no dice nada del interruptor').toBe(true);

    (servicio as any).preguntadoEn = 0;
    cual = () => respuesta(403);
    await servicio.refrescar();
    expect(servicio.habilitado()).withContext('un 403 si es una respuesta: no hay boton').toBe(false);
  });

  // refrescar() se llama al navegar. Sin plazo seria una peticion por pantalla.
  it('no le pregunta al servidor una vez por pantalla', async () => {
    const pedir = contesta(servicio, () => respuesta(200, true));
    await servicio.refrescar();
    await servicio.refrescar();
    await servicio.refrescar();
    expect(pedir.calls.count()).toBe(1);
  });

  // El servicio es providedIn:'root' y sobrevive a un logout. Sin esto, saliendo
  // de una compañia con el bot encendido y entrando en otra que lo tiene
  // apagado --sin recargar la pagina-- el boton seguia dibujado.
  it('olvida la respuesta cuando cambia el token', async () => {
    let cual = () => respuesta(200, true);
    const pedir = contesta(servicio, () => cual());
    await servicio.refrescar();
    expect(servicio.habilitado()).toBe(true);

    localStorage.setItem('tk', 'otro-usuario');
    cual = () => respuesta(200, false);
    expect(await servicio.refrescar()).toBe(false);
    expect(pedir.calls.count()).withContext('tenia que volver a preguntar').toBe(2);
  });

  // La peticion tarda hasta 10 s. En ese hueco cabe un logout y entrar como otro:
  // la respuesta que llega es de la sesion anterior --otro usuario, quiza otra
  // compañia-- y estaba pisando el estado de la nueva.
  it('una respuesta de la sesion anterior no toca la sesion nueva', async () => {
    let contestar: (r: any) => void = () => {};
    contesta(servicio, () => new Promise((res) => { contestar = res; }));

    const enVuelo = servicio.refrescar();                 // se queda colgada
    localStorage.setItem('tk', 'otro-usuario');           // salio y entro otro
    contestar({ status: 200, data: { items: { enabled: true } } });
    await enVuelo;

    // Se mira el estado guardado, no habilitado(): habilitado() tambien tira la
    // respuesta cuando cambia el token, asi que taparia esto. Lo que se prueba
    // aqui es que la respuesta vieja NO se llego a guardar.
    expect((servicio as any).delServidor)
      .withContext('la respuesta de la sesion anterior se guardo').toBeNull();
    expect(servicio.habilitado()).toBe(false);
  });

  // Entre que cambia la sesion y la siguiente llamada a refrescar() hay una
  // ventana: el componente pinta con habilitado() en cuanto navega.
  it('habilitado() tambien olvida al cambiar el token, sin esperar a refrescar()', async () => {
    contesta(servicio, () => respuesta(200, true));
    await servicio.refrescar();
    expect(servicio.habilitado()).toBe(true);

    localStorage.setItem('tk', 'otro-usuario');
    expect(servicio.habilitado())
      .withContext('siguio contestando con lo del usuario anterior').toBe(false);
  });

  it('sin token no pregunta nada', async () => {
    const pedir = contesta(servicio, () => respuesta(200, true));
    localStorage.removeItem('tk');
    expect(await servicio.refrescar()).toBe(false);
    expect(pedir).not.toHaveBeenCalled();
  });

  // El alta desde "Agregar widget". encender() es el espejo de quitar(): la
  // burbuja tiene que aparecer YA, sin esperar CADA_MS ni cambiar de pantalla.
  it('encender() enciende el boton de inmediato y avisa por cambio', async () => {
    const api = { PostRequestRender: () => Promise.resolve({ errorsExistFlag: false, message: 'Asistente habilitado' }) };
    const svc = new AiService(api as any);
    let avisado: boolean | null = null;
    svc.cambio.subscribe((si) => avisado = si);

    expect(await svc.encender(1)).toBeNull();
    expect(svc.habilitado()).withContext('el login decia false y no debe mandar ya').toBe(true);
    expect(avisado).withContext('app.component no se entero').toBe(true as any);
  });

  it('encender() con error devuelve el mensaje y no toca el boton', async () => {
    const api = { PostRequestRender: () => Promise.resolve({ errorsExistFlag: true, message: 'Solo un SuperAdmin puede hacer esta configuracion' }) };
    const svc = new AiService(api as any);
    let avisado = false;
    svc.cambio.subscribe(() => avisado = true);

    expect(await svc.encender(1)).toBe('Solo un SuperAdmin puede hacer esta configuracion');
    expect(svc.habilitado()).withContext('un 403 no puede dibujar la burbuja').toBe(false);
    expect(avisado).toBe(false);
  });
});
