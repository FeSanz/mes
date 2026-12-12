import { addIcons } from 'ionicons';
import {
  thermometerOutline, waterOutline, sunnyOutline, moonOutline, snowOutline, flameOutline, cloudOutline, rainyOutline, thunderstormOutline,
  partlySunnyOutline, leafOutline, volumeHighOutline, flaskOutline, nuclearOutline, flashOutline, batteryHalfOutline,
  batteryChargingOutline, bulbOutline, powerOutline, toggleOutline, pulseOutline, magnetOutline, speedometerOutline, colorFillOutline,
  beakerOutline, syncOutline, cogOutline, scaleOutline, barbellOutline, constructOutline, cubeOutline, layersOutline, trendingUpOutline,
  timerOutline, timeOutline, hourglassOutline, statsChartOutline, checkmarkCircleOutline, closeCircleOutline, barcodeOutline, printOutline,
  warningOutline, notificationsOutline, lockClosedOutline, shieldCheckmarkOutline, eyeOutline, walkOutline, videocamOutline, skullOutline,
  medkitOutline, locationOutline, compassOutline, moveOutline, carOutline, navigateOutline, wifiOutline, cellularOutline, bluetoothOutline,
  radioOutline, hardwareChipOutline, serverOutline, analyticsOutline, calculatorOutline, cashOutline, helpOutline
} from 'ionicons/icons';

/**
 * Catálogo de iconos para sensores (2026-12-04).
 * - Iconos de Ionicons (contorno) + iconos propios `mes-*` dibujados con el mismo trazo (512 px, línea de 32, puntas redondas).
 * - `registerSensorIcons()` los da de alta una vez (main.ts) para que `<ion-icon [name]="sensor.sensor_icon">` funcione en toda la app.
 * - `suggestSensorIcon(nombre)` propone el icono según el nombre del sensor; `sensorKind(sensor)` da el tipo de medición
 *   (lo usa el tablero automático).
 */
export type SensorKind =
  | 'temperature' | 'humidity' | 'pressure' | 'level' | 'flow' | 'energy' | 'power' | 'voltage' | 'current' | 'frequency'
  | 'speed' | 'vibration' | 'weight' | 'counter' | 'onoff' | 'alarm' | 'light' | 'gas' | 'sound' | 'position' | 'distance'
  | 'time' | 'battery' | 'signal' | 'percent' | 'generic';

export interface SensorIcon {
  name: string;
  label: string;
  group: string;
  /** Palabras (sin acentos, minúsculas) que sugieren este icono al escribir el nombre del sensor. */
  kw: string[];
  kind?: SensorKind;
}

const S = (d: string) =>
  `data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' class='ionicon' viewBox='0 0 512 512'><g fill='none' stroke='currentColor' stroke-linecap='round' stroke-linejoin='round' stroke-width='32'>${d}</g></svg>`;
const P = (d: string) => `<path d='${d}'/>`;
const C = (cx: number, cy: number, r: number, fill = false) => `<circle cx='${cx}' cy='${cy}' r='${r}'${fill ? " fill='currentColor' stroke='none'" : ''}/>`;

/** Iconos propios, con la misma forma de trazo que Ionicons. */
export const CUSTOM_SENSOR_ICONS: Record<string, string> = {
  'mes-fan': S(C(256, 256, 40) + ['0', '90', '180', '270'].map(a => `<path transform='rotate(${a} 256 256)' d='M256 216c-56-40-64-120 0-152 64 32 56 112 0 152z'/>`).join('')),
  'mes-wind': S(P('M64 192h208a56 56 0 10-56-56') + P('M64 256h320a64 64 0 11-64 64') + P('M64 320h144a48 48 0 11-48 48')),
  'mes-voltage': S(C(256, 256, 192) + P('M192 192l64 128 64-128')),
  'mes-current': S(C(256, 256, 192) + P('M192 328l64-144 64 144') + P('M214 280h84')),
  'mes-power': S(C(256, 256, 192) + P('M176 192l40 128 40-96 40 96 40-128')),
  'mes-frequency': S(P('M48 256q52-176 104 0t104 0 104 0 104 0')),
  'mes-resistance': S(P('M32 256h72l28-72 48 144 48-144 48 144 48-144 28 72h128')),
  'mes-vibration': S(`<rect x='176' y='96' width='160' height='320' rx='28'/>` + P('M112 176v160') + P('M48 208v96') + P('M400 176v160') + P('M464 208v96')),
  'mes-flow': S(P('M48 176h416') + P('M48 336h416') + P('M160 256h176') + P('M288 208l48 48-48 48')),
  'mes-level': S(`<rect x='112' y='64' width='288' height='384' rx='32'/>` + P('M112 272q36-36 72 0t72 0 72 0 72 0') + P('M176 352h160')),
  'mes-tank': S(`<ellipse cx='256' cy='120' rx='160' ry='56'/>` + P('M96 120v272') + P('M416 120v272') + P('M96 392a160 56 0 00320 0') + P('M96 256a160 56 0 00320 0')),
  'mes-valve': S(P('M64 192v160l192-80z') + P('M448 192v160l-192-80z') + P('M256 272V144') + P('M192 144h128')),
  'mes-pump': S(C(232, 296, 136) + C(232, 296, 32) + P('M232 160h216v80h-92') + P('M136 464h192')),
  'mes-motor': S(`<rect x='80' y='160' width='272' height='192' rx='28'/>` + P('M352 256h96') + P('M448 208v96') + P('M168 160v192') + P('M256 160v192') + P('M128 352v56') + P('M304 352v56') + P('M96 408h240')),
  'mes-compressor': S(`<rect x='64' y='240' width='384' height='144' rx='72'/>` + P('M128 384v64') + P('M384 384v64') + `<rect x='176' y='128' width='128' height='112' rx='16'/>` + P('M304 176h64v64') + C(240, 96, 8, true) + P('M240 128V96')),
  'mes-plug': S(P('M192 48v112') + P('M320 48v112') + P('M128 160h256v64a128 128 0 01-256 0z') + P('M256 352v112')),
  'mes-solar': S(P('M112 224h288l48 192H64z') + P('M256 224v192') + P('M88 320h336') + C(256, 96, 40) + P('M256 16v8') + P('M176 96h-8') + P('M344 96h-8')),
  'mes-ruler': S(`<rect x='48' y='176' width='416' height='160' rx='20'/>` + P('M128 176v64') + P('M208 176v96') + P('M288 176v64') + P('M368 176v96')),
  'mes-angle': S(P('M80 416h368') + P('M80 416L336 112') + P('M256 416a176 176 0 00-63-135')),
  'mes-proximity': S(C(104, 256, 36) + P('M208 176a112 112 0 010 160') + P('M288 112a208 208 0 010 288') + P('M368 56a296 296 0 010 400')),
  'mes-counter': S(`<rect x='48' y='144' width='416' height='224' rx='32'/>` + P('M187 144v224') + P('M325 144v224') + P('M100 256h36') + P('M238 256h36') + P('M376 256h36')),
  'mes-door': S(P('M112 464V80a16 16 0 0116-16h256a16 16 0 0116 16v384') + P('M48 464h416') + C(328, 272, 20, true)),
  'mes-smoke': S(P('M96 320a160 160 0 01320 0z') + P('M64 320h384') + P('M256 384v48') + P('M176 384v24') + P('M336 384v24') + P('M256 96V72')),
  'mes-ph': S(P('M256 56C192 152 128 232 128 320a128 128 0 00256 0c0-88-64-168-128-264z') + P('M208 320h96') + P('M256 272v96')),
  'mes-torque': S(P('M256 200l48 28v56l-48 28-48-28v-56z') + P('M96 256a160 160 0 1148 114') + P('M80 376l64-6 6 64')),
  'mes-conveyor': S(`<rect x='64' y='320' width='384' height='96' rx='48'/>` + C(120, 368, 10, true) + C(256, 368, 10, true) + C(392, 368, 10, true) + `<rect x='184' y='176' width='144' height='144' rx='12'/>`),
  'mes-relay': S(C(104, 320, 28) + C(408, 320, 28) + P('M128 304L376 168') + P('M32 320h44') + P('M436 320h44')),
  'mes-heater': S(P('M96 112h320') + P('M96 416h320') + P('M160 176q-48 44 0 88t0 88') + P('M256 176q-48 44 0 88t0 88') + P('M352 176q-48 44 0 88t0 88')),
  'mes-stack-light': S(`<rect x='192' y='48' width='128' height='96' rx='12'/>` + `<rect x='192' y='144' width='128' height='96' rx='4'/>` + `<rect x='192' y='240' width='128' height='96' rx='12'/>` + P('M256 336v64') + `<rect x='160' y='400' width='192' height='56' rx='16'/>`),
  'mes-gauge-bar': S(P('M96 432V160') + P('M208 432V80') + P('M320 432V240') + P('M432 432V128') + P('M48 432h416')),
  'mes-pipe': S(P('M48 208h176a80 80 0 0180 80v176') + P('M48 304h160a16 16 0 0116 16v144') + P('M48 176v160') + P('M192 464h144')),
  'mes-filter': S(P('M64 96h384L304 272v144l-96 48V272z')),
  'mes-oven': S(`<rect x='64' y='64' width='384' height='384' rx='32'/>` + P('M64 176h384') + `<rect x='144' y='240' width='224' height='144' rx='16'/>` + C(144, 120, 10, true) + C(208, 120, 10, true)),
  'mes-robot': S(P('M96 448h160') + P('M176 448V304') + P('M176 304L304 176') + P('M304 176l96 64') + P('M400 240l48-32') + P('M400 240l16 56') + C(176, 304, 28) + C(304, 176, 28)),
  'mes-turbine': S(C(256, 256, 44) + P('M256 212V56c64 24 88 96 44 156') + P('M294 278l135 78c-52 43-126 28-157-40') + P('M218 278L83 356c-11-67 39-124 113-130')),
  'mes-drop-percent': S(P('M256 56C192 152 128 232 128 320a128 128 0 00256 0c0-88-64-168-128-264z') + P('M208 368l96-96') + C(212, 280, 10, true) + C(300, 360, 10, true)),
};

const I = (name: string, label: string, group: string, kw: string, kind?: SensorKind): SensorIcon =>
  ({ name, label, group, kw: kw.split(' ').filter(Boolean), kind });

export const SENSOR_ICONS: SensorIcon[] = [
  // ---- Ambiente
  I('thermometer-outline', 'Temperatura', 'Ambiente', 'temp temperatura termo thermo calor grados celsius fahrenheit sellado horno', 'temperature'),
  I('water-outline', 'Humedad', 'Ambiente', 'humedad hum humidity rocio', 'humidity'),
  I('mes-drop-percent', 'Humedad relativa', 'Ambiente', 'hr relativa', 'humidity'),
  I('sunny-outline', 'Luz', 'Ambiente', 'luz lux luminosidad iluminacion light uv radiacion solar', 'light'),
  I('moon-outline', 'Noche', 'Ambiente', 'noche oscuridad', 'light'),
  I('snow-outline', 'Frío', 'Ambiente', 'frio refrigeracion congelador cooling chiller hielo', 'temperature'),
  I('flame-outline', 'Fuego / gas', 'Ambiente', 'fuego flama llama quemador combustion gas lp', 'gas'),
  I('mes-heater', 'Calefacción', 'Ambiente', 'calefaccion heater resistencia calentador', 'temperature'),
  I('cloud-outline', 'Gas / CO₂', 'Ambiente', 'co2 co gases voc calidad aire ppm emision', 'gas'),
  I('mes-smoke', 'Humo', 'Ambiente', 'humo smoke detector incendio', 'alarm'),
  I('mes-wind', 'Viento', 'Ambiente', 'viento wind anemometro aire velocidad_aire', 'speed'),
  I('rainy-outline', 'Lluvia', 'Ambiente', 'lluvia rain pluviometro precipitacion'),
  I('thunderstorm-outline', 'Tormenta', 'Ambiente', 'tormenta rayo'),
  I('partly-sunny-outline', 'Clima', 'Ambiente', 'clima weather estacion'),
  I('leaf-outline', 'Ambiental', 'Ambiente', 'ambiental eco verde suelo planta invernadero'),
  I('volume-high-outline', 'Ruido', 'Ambiente', 'ruido sonido db decibel sound microfono mic audio', 'sound'),
  I('mes-ph', 'pH / química', 'Ambiente', 'ph orp conductividad quimica cloro turbidez oxigeno'),
  I('flask-outline', 'Laboratorio', 'Ambiente', 'laboratorio muestra concentracion densidad brix'),
  I('nuclear-outline', 'Radiación', 'Ambiente', 'radiacion nuclear'),
  // ---- Eléctrico
  I('flash-outline', 'Energía', 'Eléctrico', 'energia kwh consumo electricidad energy', 'energy'),
  I('mes-power', 'Potencia', 'Eléctrico', 'potencia kw watts watt power kva', 'power'),
  I('mes-voltage', 'Voltaje', 'Eléctrico', 'voltaje volt volts tension vac vdc', 'voltage'),
  I('mes-current', 'Corriente', 'Eléctrico', 'corriente amper amperes amp amperaje', 'current'),
  I('mes-frequency', 'Frecuencia', 'Eléctrico', 'frecuencia hz hertz onda', 'frequency'),
  I('mes-resistance', 'Resistencia', 'Eléctrico', 'ohm ohms impedancia aislamiento'),
  I('mes-plug', 'Toma / carga', 'Eléctrico', 'toma enchufe carga contacto plug'),
  I('mes-solar', 'Solar', 'Eléctrico', 'panel fotovoltaico pv inversor'),
  I('battery-half-outline', 'Batería', 'Eléctrico', 'bateria battery pila ups', 'battery'),
  I('battery-charging-outline', 'Cargando', 'Eléctrico', 'cargador cargando charging', 'battery'),
  I('bulb-outline', 'Lámpara', 'Eléctrico', 'lampara foco luminaria', 'onoff'),
  I('power-outline', 'Encendido', 'Eléctrico', 'encendido on off estado power arranque marcha run pantalla display screen', 'onoff'),
  I('mes-relay', 'Relevador', 'Eléctrico', 'relevador relay contactor interruptor switch salida entrada digital di do', 'onoff'),
  I('toggle-outline', 'Interruptor', 'Eléctrico', 'toggle selector habilitado', 'onoff'),
  I('pulse-outline', 'Señal', 'Eléctrico', 'senal signal analogica 4-20 ma pulso', 'signal'),
  I('magnet-outline', 'Magnético', 'Eléctrico', 'magnetico iman hall campo'),
  // ---- Fluidos
  I('speedometer-outline', 'Presión', 'Fluidos', 'presion pressure psi bar kpa manometro vacio', 'pressure'),
  I('mes-flow', 'Caudal', 'Fluidos', 'caudal flujo flow gasto lpm gpm m3h', 'flow'),
  I('mes-level', 'Nivel', 'Fluidos', 'nivel level llenado', 'level'),
  I('mes-tank', 'Tanque', 'Fluidos', 'tanque tank cisterna silo deposito tinaco', 'level'),
  I('mes-valve', 'Válvula', 'Fluidos', 'valvula valve apertura compuerta', 'percent'),
  I('mes-pump', 'Bomba', 'Fluidos', 'bomba pump bombeo', 'onoff'),
  I('mes-pipe', 'Tubería', 'Fluidos', 'tuberia pipe linea ducto'),
  I('mes-filter', 'Filtro', 'Fluidos', 'filtro filter saturacion diferencial'),
  I('mes-compressor', 'Compresor', 'Fluidos', 'compresor compressor aire_comprimido', 'onoff'),
  I('color-fill-outline', 'Dosificación', 'Fluidos', 'dosificacion llenadora dosis pintura tinta'),
  I('beaker-outline', 'Mezcla', 'Fluidos', 'mezcla reactor batch receta'),
  // ---- Mecánico
  I('mes-motor', 'Motor', 'Mecánico', 'motor drive variador vfd', 'onoff'),
  I('sync-outline', 'RPM / giro', 'Mecánico', 'rpm giro rotacion revoluciones husillo spindle', 'speed'),
  I('mes-vibration', 'Vibración', 'Mecánico', 'vibracion vibration aceleracion acelerometro accel accelerometer acc imu mm/s rodamiento', 'vibration'),
  I('mes-torque', 'Torque', 'Mecánico', 'torque par apriete nm'),
  I('mes-fan', 'Ventilador', 'Mecánico', 'ventilador fan extractor soplador blower', 'onoff'),
  I('mes-turbine', 'Turbina', 'Mecánico', 'turbina turbine helice agitador'),
  I('cog-outline', 'Engrane', 'Mecánico', 'engrane transmision reductor caja gear'),
  I('scale-outline', 'Peso', 'Mecánico', 'peso weight bascula kg carga celda tonelada', 'weight'),
  I('barbell-outline', 'Fuerza', 'Mecánico', 'fuerza force newton prensa tonelaje'),
  I('construct-outline', 'Herramienta', 'Mecánico', 'herramienta tool desgaste mantenimiento'),
  I('mes-robot', 'Robot', 'Mecánico', 'robot brazo eje axis'),
  I('mes-oven', 'Horno', 'Mecánico', 'estufa secador autoclave'),
  // ---- Producción
  I('mes-counter', 'Contador', 'Producción', 'contador conteo count piezas pzs unidades total acumulado produccion', 'counter'),
  I('cube-outline', 'Piezas', 'Producción', 'pieza producto caja cajas paquete empaque', 'counter'),
  I('layers-outline', 'Lotes', 'Producción', 'lote lotes capas tarima pallet'),
  I('mes-conveyor', 'Banda', 'Producción', 'banda conveyor transportador linea', 'speed'),
  I('trending-up-outline', 'Velocidad', 'Producción', 'velocidad speed ppm cadencia ritmo tasa rate', 'speed'),
  I('timer-outline', 'Ciclo', 'Producción', 'ciclo cycle takt tiempo_ciclo intervalo interval periodo muestreo', 'time'),
  I('time-outline', 'Tiempo', 'Producción', 'tiempo horas horometro uptime duracion', 'time'),
  I('hourglass-outline', 'Paro', 'Producción', 'paro downtime espera detenido', 'time'),
  I('stats-chart-outline', 'OEE', 'Producción', 'oee disponibilidad rendimiento calidad eficiencia kpi', 'percent'),
  I('mes-gauge-bar', 'Porcentaje', 'Producción', 'porcentaje percent avance', 'percent'),
  I('checkmark-circle-outline', 'Buenas', 'Producción', 'buenas ok aprobado aceptadas', 'counter'),
  I('close-circle-outline', 'Rechazos', 'Producción', 'rechazo rechazos scrap merma defecto malas', 'counter'),
  I('barcode-outline', 'Código', 'Producción', 'codigo barcode lector scanner'),
  I('print-outline', 'Impresión', 'Producción', 'impresora etiqueta etiquetadora'),
  // ---- Estado y seguridad
  I('warning-outline', 'Alarma', 'Seguridad', 'alarma alarm falla fault error paro_emergencia', 'alarm'),
  I('mes-stack-light', 'Torreta', 'Seguridad', 'torreta andon baliza semaforo', 'alarm'),
  I('notifications-outline', 'Aviso', 'Seguridad', 'aviso alerta notificacion timbre', 'alarm'),
  I('mes-door', 'Puerta', 'Seguridad', 'puerta door acceso guarda porton abierto cerrado', 'onoff'),
  I('lock-closed-outline', 'Bloqueo', 'Seguridad', 'bloqueo candado lock interlock seguro', 'onoff'),
  I('shield-checkmark-outline', 'Seguridad', 'Seguridad', 'seguridad safety proteccion'),
  I('eye-outline', 'Presencia', 'Seguridad', 'presencia deteccion fotocelda vision sensor_optico', 'onoff'),
  I('walk-outline', 'Movimiento', 'Seguridad', 'movimiento pir motion persona', 'onoff'),
  I('videocam-outline', 'Cámara', 'Seguridad', 'camara video cctv'),
  I('skull-outline', 'Tóxico', 'Seguridad', 'toxico peligro h2s amoniaco', 'gas'),
  I('medkit-outline', 'Emergencia', 'Seguridad', 'emergencia botiquin'),
  // ---- Posición
  I('location-outline', 'GPS', 'Posición', 'gps ubicacion latitud longitud posicion', 'position'),
  I('compass-outline', 'Rumbo', 'Posición', 'rumbo orientacion brujula heading'),
  I('mes-ruler', 'Distancia', 'Posición', 'distancia longitud largo espesor altura ancho mm cm metros', 'distance'),
  I('mes-angle', 'Ángulo', 'Posición', 'angulo inclinacion tilt grados_angulo'),
  I('mes-proximity', 'Proximidad', 'Posición', 'proximidad ultrasonico radar inductivo capacitivo', 'distance'),
  I('move-outline', 'Posición', 'Posición', 'encoder carrera desplazamiento eje_x', 'position'),
  I('car-outline', 'Vehículo', 'Posición', 'vehiculo camion flotilla montacargas'),
  I('navigate-outline', 'Ruta', 'Posición', 'ruta navegacion'),
  // ---- Conectividad
  I('wifi-outline', 'Wi-Fi', 'Conectividad', 'wifi rssi red wlan', 'signal'),
  I('cellular-outline', 'Celular', 'Conectividad', 'celular lte 4g gsm cobertura', 'signal'),
  I('bluetooth-outline', 'Bluetooth', 'Conectividad', 'bluetooth ble beacon'),
  I('radio-outline', 'Radio', 'Conectividad', 'radio lora rf antena'),
  I('hardware-chip-outline', 'Equipo', 'Conectividad', 'plc cpu chip controlador gateway esp32'),
  I('server-outline', 'Servidor', 'Conectividad', 'servidor memoria disco'),
  // ---- Otros
  I('analytics-outline', 'Tendencia', 'Otros', 'tendencia promedio indice'),
  I('calculator-outline', 'Cálculo', 'Otros', 'calculo calculado formula'),
  I('cash-outline', 'Costo', 'Otros', 'costo precio dinero'),
  I('help-outline', 'Sin tipo', 'Otros', ''),
];

/** Iconos de Ionicons del catálogo (importados uno a uno: no se empaquetan los ~1300). */
const ION: Record<string, string> = {
  thermometerOutline, waterOutline, sunnyOutline, moonOutline, snowOutline, flameOutline, cloudOutline, rainyOutline, thunderstormOutline,
  partlySunnyOutline, leafOutline, volumeHighOutline, flaskOutline, nuclearOutline, flashOutline, batteryHalfOutline,
  batteryChargingOutline, bulbOutline, powerOutline, toggleOutline, pulseOutline, magnetOutline, speedometerOutline, colorFillOutline,
  beakerOutline, syncOutline, cogOutline, scaleOutline, barbellOutline, constructOutline, cubeOutline, layersOutline, trendingUpOutline,
  timerOutline, timeOutline, hourglassOutline, statsChartOutline, checkmarkCircleOutline, closeCircleOutline, barcodeOutline, printOutline,
  warningOutline, notificationsOutline, lockClosedOutline, shieldCheckmarkOutline, eyeOutline, walkOutline, videocamOutline, skullOutline,
  medkitOutline, locationOutline, compassOutline, moveOutline, carOutline, navigateOutline, wifiOutline, cellularOutline, bluetoothOutline,
  radioOutline, hardwareChipOutline, serverOutline, analyticsOutline, calculatorOutline, cashOutline, helpOutline
};
const ION_NAMES = [...new Set(SENSOR_ICONS.map(i => i.name).filter(n => !n.startsWith('mes-')))];
const camel = (n: string) => n.replace(/-([a-z0-9])/g, (_, c) => c.toUpperCase());

let registered = false;
/** Da de alta todos los iconos del catálogo (una vez). */
export function registerSensorIcons() {
  if (registered) return;
  registered = true;
  const map: Record<string, string> = { ...CUSTOM_SENSOR_ICONS };
  for (const n of ION_NAMES) { const data = ION[camel(n)]; if (data) map[n] = data; }
  addIcons(map);
}

export const norm = (t: any) => String(t ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

/** Entrada del catálogo que mejor coincide con el texto (nombre o variable), o null. */
export function matchSensorIcon(text: string): SensorIcon | null {
  const t = norm(text).replace(/[^a-z0-9/%]+/g, ' ').trim();
  if (!t) return null;
  const words = t.split(' ');
  let best: SensorIcon | null = null, score = 0;
  for (const ic of SENSOR_ICONS) {
    for (const k of ic.kw) {
      // palabra completa vale más que un prefijo; las palabras clave largas ganan a las cortas
      const full = words.includes(k), pre = !full && k.length >= 4 && words.some(w => w.startsWith(k) || (w.length >= 4 && k.startsWith(w)));
      const s = full ? 100 + k.length : pre ? 50 + k.length : 0;
      if (s > score) { score = s; best = ic; }
    }
  }
  return best;
}
export function suggestSensorIcon(text: string): string | null { return matchSensorIcon(text)?.name ?? null; }

/** Tipo de medición de un sensor: por su icono y, si no dice nada, por su nombre o variable. */
export function sensorKind(sensor: { sensor_icon?: string; icon?: string; sensor_name?: string; name?: string; sensor_var?: string; var?: string }): SensorKind {
  const byName = matchSensorIcon(`${sensor.sensor_name ?? sensor.name ?? ''} ${sensor.sensor_var ?? sensor.var ?? ''}`);
  const byIcon = SENSOR_ICONS.find(i => i.name === (sensor.sensor_icon ?? sensor.icon));
  return byName?.kind ?? byIcon?.kind ?? 'generic';
}

export function sensorIconLabel(name: string): string { return SENSOR_ICONS.find(i => i.name === name)?.label ?? ''; }
export const SENSOR_ICON_GROUPS: string[] = [...new Set(SENSOR_ICONS.map(i => i.group))];
