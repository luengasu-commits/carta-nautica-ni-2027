/* ───────── Configuración de la app ───────── */
window.APP_CONFIG = {
  // Dirección de la aplicación web de Google Apps Script (termina en /exec).
  // Mientras esté vacía, la web funciona en MODO DEMOSTRACIÓN (no guarda nada real).
  API_URL: 'https://script.google.com/macros/s/AKfycbx3Ah2tkAln3tOWNfWTVjeYOzwFMSKDLFWhnze5NGGsNUphO1yk2ko1MXLcHkKX1_0u/exec',
  // ID de la hoja de Google Sheets (el texto largo entre /d/ y /edit en su dirección).
  SHEET_ID: '1ZX1QxeKx5AmSKXFaYOrEpY-tHvCwvE2GHcuVmf8-i7M',
  INSTAGRAM_URL: 'https://www.instagram.com/negociosinternacionalesunad?avpt=MTltbXlyZ2hsNWN6dg==',
  SOPORTE: 'negociosiunad@gmail.com',
  APERTURA: '2027-06-01T00:00:00-05:00',
  CIERRE: '2027-06-30T23:59:59-05:00',
  LIMITE_LIBERAR: '2027-06-22T23:59:59-05:00',
  LISTAS: {
    IPIALES: { nombre: 'Aduana de Ipiales', ciudad: 'Ipiales, Nariño', fechas: '12 y 13 de agosto de 2027', cupos: 25 },
    BRISA: { nombre: 'Puerto Brisa', ciudad: 'Dibulla, La Guajira', fechas: '23 de agosto de 2027', cupos: 25 },
    SANTA_MARTA: { nombre: 'Zona Franca de Santa Marta', ciudad: 'Santa Marta, Magdalena', fechas: '24 de agosto de 2027', cupos: 20 },
    BARRANQUILLA: { nombre: 'Puerto de Barranquilla', ciudad: 'Barranquilla, Atlántico', fechas: '25 de agosto de 2027', cupos: 25 },
    SPRC: { nombre: 'Sociedad Portuaria de Cartagena', ciudad: 'Cartagena, Bolívar', fechas: '26 de agosto de 2027', cupos: 25 },
    CONTECAR: { nombre: 'Contecar', ciudad: 'Cartagena, Bolívar', fechas: '27 de agosto de 2027', cupos: 25 }
  },

  ZONAS: [
    ['ZAO', 'Amazonía Orinoquía (ZAO)'], ['ZCAR', 'Caribe (ZCAR)'], ['ZCBC', 'Centro Bogotá Cundinamarca (ZCBC)'],
    ['ZCBOY', 'Centro Boyacá (ZCBOY)'], ['ZCORI', 'Centro Oriente (ZCORI)'], ['ZCSUR', 'Centro Sur (ZCSUR)'],
    ['ZOCC', 'Occidente (ZOCC)'], ['ZSUR', 'Sur (ZSUR)']
  ]
};

/* ───────── Paradas (en orden de fecha) ─────────
   foto:    nombre del archivo de la foto de ese puerto (va en la misma carpeta que index.html)
   enfoque: (opcional) qué parte de la foto se ve al recortarla, por ejemplo '66% 50%'
   Para cambiar una foto, reemplaza el archivo o edita solo la línea foto.                              */
window.PARADAS = [
  {
    id: 'ipiales', ruta: false, titulo: 'Aduana de Ipiales', ciudad: 'Ipiales, Nariño', encuentro: 'Sede UNAD en Ipiales',
    fecha: 'Jueves 12 y viernes 13 de agosto de 2027', corta: '12 y 13 ago', lon: -77.64, lat: 0.83,
    rotulo: 'Aduana de Ipiales', etiqueta: { dx: 12, dy: -12, ancla: 'start' },
    desc: 'En el puente de Rumichaca, Colombia termina y Ecuador empieza. La visita muestra de cerca cómo una frontera controla, registra y deja pasar la carga que mueve el comercio andino. Es una salida aparte, con inscripción propia.',
    foto: 'foto-ipiales.jpg'
  },
  {
    id: 'brisa', ruta: true, rv: 0, titulo: 'Puerto Brisa', ciudad: 'Dibulla, La Guajira', encuentro: 'Sede UNAD en La Guajira',
    fecha: 'Lunes 23 de agosto de 2027', corta: '23 ago', lon: -73.35, lat: 11.30,
    rotulo: 'Puerto Brisa', etiqueta: { dx: 12, dy: 25, ancla: 'start' },
    desc: 'Puerto multipropósito sobre la costa de La Guajira, pensado para mover carga a granel y carga general. Es el primer escalón de la ruta, donde el Caribe colombiano se asoma al mar abierto.',
    foto: 'foto-brisa.jpg'
  },
  {
    id: 'santamarta', ruta: true, rv: 2, titulo: 'Zona Franca de Santa Marta', ciudad: 'Santa Marta, Magdalena', encuentro: 'Sede UNAD en Santa Marta',
    fecha: 'Martes 24 de agosto de 2027', corta: '24 ago', lon: -74.22, lat: 11.27,
    rotulo: 'Santa Marta', etiqueta: { dx: 0, dy: -15, ancla: 'middle' },
    desc: 'Un recinto donde las empresas producen y almacenan con beneficios tributarios y aduaneros. La visita muestra cómo una zona franca conecta a la industria con el puerto y con los mercados externos.',
    foto: 'foto-santa-marta.jpg'
  },
  {
    id: 'barranquilla', ruta: true, rv: 4, titulo: 'Puerto de Barranquilla', ciudad: 'Barranquilla, Atlántico', encuentro: 'Sede UNAD en Barranquilla',
    fecha: 'Miércoles 25 de agosto de 2027', corta: '25 ago', lon: -74.85, lat: 11.12,
    rotulo: 'Barranquilla', etiqueta: { dx: -10, dy: -12, ancla: 'end' },
    desc: 'Puerto fluvial y marítimo junto a la desembocadura del río Magdalena. Por aquí entra y sale carga de buena parte del país, y la ciudad se ganó el apodo de Puerta de Oro de Colombia.',
    foto: 'foto-barranquilla.jpg', enfoque: '66% 50%'
  },
  {
    id: 'sprc', ruta: true, rv: 6, titulo: 'Sociedad Portuaria Regional de Cartagena', ciudad: 'Cartagena, Bolívar', encuentro: 'Sede UNAD en Cartagena',
    fecha: 'Jueves 26 de agosto de 2027', corta: '26 ago', lon: -75.56, lat: 10.42,
    rotulo: 'Cartagena (SPRC)', etiqueta: { dx: 12, dy: -6, ancla: 'start' },
    desc: 'Terminal de contenedores en la bahía de Cartagena, de las más activas del Caribe colombiano. Se ven de cerca las grúas, los patios y el recorrido de un contenedor desde el buque hasta el camión.',
    foto: 'foto-sprc.jpg'
  },
  {
    id: 'contecar', ruta: true, rv: 7, titulo: 'Contecar', ciudad: 'Cartagena, Bolívar', encuentro: 'Sede UNAD en Cartagena',
    fecha: 'Viernes 27 de agosto de 2027', corta: '27 ago', lon: -75.50, lat: 10.29,
    rotulo: 'Contecar', etiqueta: { dx: 12, dy: 18, ancla: 'start' },
    desc: 'Terminal de contenedores en la zona industrial de Mamonal, también en la bahía de Cartagena. Cierra la gira y permite comparar su operación con la del terminal vecino.',
    foto: 'foto-contecar.jpg'
  }
];

/* Ruta marítima (vértices en lon, lat). Los vértices 0, 2, 4, 6 y 7 son paradas. */
window.RUTA = [[-73.35, 11.30], [-73.80, 11.42], [-74.22, 11.27], [-74.55, 11.22], [-74.85, 11.12], [-75.20, 10.78], [-75.56, 10.42], [-75.50, 10.29]];
