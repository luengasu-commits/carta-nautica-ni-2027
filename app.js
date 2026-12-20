(function () {
  'use strict';
  var C = window.APP_CONFIG, STOPS = window.PARADAS, G = window.GEO, RUTA = window.RUTA;
  var K = 60, LON0 = -79.2, LAT0 = 12.8; // píxeles de la carta por grado, y origen
  var reduce = false; // la web mantiene sus animaciones aunque el teléfono tenga activado «reducir movimiento»
  var NS = 'http://www.w3.org/2000/svg';

  function $(s, el) { return (el || document).querySelector(s); }
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function proj(lon, lat) { return [(lon - LON0) * K, (LAT0 - lat) * K]; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function guardar(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* sin almacenamiento */ } }
  function leer(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }

  /* ───────── La carta ───────── */
  var carta = $('#carta'), mapa = $('#mapa'), rot = $('#rotulos');
  rot.setAttribute('aria-hidden', 'true');
  rot.removeAttribute('aria-label');

  function pts(arr) { return arr.map(function (p) { var q = proj(p[0], p[1]); return q[0].toFixed(1) + ',' + q[1].toFixed(1); }).join(' '); }
  var contorno = [].concat(G.costaCaribe, G.fronteraPanama, G.costaPacifico, G.fronteraEcuador, G.fronteraPeru, G.fronteraBrasil, G.fronteraVenezuela);
  var rutaPx = RUTA.map(function (p) { return proj(p[0], p[1]); });
  var cum = [0];
  for (var i = 1; i < rutaPx.length; i++) cum.push(cum[i - 1] + Math.hypot(rutaPx[i][0] - rutaPx[i - 1][0], rutaPx[i][1] - rutaPx[i - 1][1]));
  var total = cum[cum.length - 1];

  var halos = [[96, '#86adc8', .45], [62, '#b2cde0', .7], [30, '#d8e6f0', .95]].map(function (h) {
    return ['costaCaribe', 'costaPacifico'].map(function (k) {
      return '<polyline points="' + pts(G[k]) + '" fill="none" stroke="' + h[1] + '" stroke-opacity="' + h[2] + '" stroke-width="' + h[0] + '" stroke-linecap="round" stroke-linejoin="round"/>';
    }).join('');
  }).join('');
  mapa.innerHTML = halos +
    '<polygon points="' + pts(contorno) + '" fill="#f3e0b5" stroke="#083a5a" stroke-width="1.4" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>' +
    '<polyline points="' + pts(RUTA) + '" fill="none" stroke="#094770" stroke-opacity=".55" stroke-width="2" stroke-dasharray="1 7" stroke-linecap="round" vector-effect="non-scaling-stroke"/>' +
    '<polyline id="ruta-hecha" points="" fill="none" stroke="#E07B1A" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>';
  var rutaHecha = $('#ruta-hecha');

  var VIEWS = { general: { lon: -72.9, lat: 4.3, w: 15.4 }, caribe: { lon: -74.35, lat: 10.6, w: 4.7 }, ipiales: { lon: -77.35, lat: 1.0, w: 3.4 }, vuelo: { lon: -73.8, lat: 5.9, w: 13.6 } };
  function camOf(v) { var c = proj(v.lon, v.lat); return { cx: c[0], cy: c[1], w: v.w * K }; }
  var cam = camOf(VIEWS.general), hecha = 0, sel = 1, actual = null, animId = 0, W = 400, H = 480;
  var vuelo = null, onda = null; // flecha en vuelo y destello de llegada
  var NAR = '#E07B1A', AMA = '#F9C803', AZUL = '#083a5a', ONDA_MS = 1400;

  function medir() { W = carta.clientWidth || 400; H = carta.clientHeight || 480; rot.setAttribute('viewBox', '0 0 ' + W + ' ' + H); }

  function posRuta(d) {
    d = Math.max(0, Math.min(total, d));
    for (var j = 1; j < cum.length; j++) {
      if (d <= cum[j] || j === cum.length - 1) {
        var t = cum[j] === cum[j - 1] ? 0 : (d - cum[j - 1]) / (cum[j] - cum[j - 1]);
        var a = rutaPx[j - 1], b = rutaPx[j];
        return { x: lerp(a[0], b[0], t), y: lerp(a[1], b[1], t), dx: b[0] - a[0], dy: b[1] - a[1], seg: j };
      }
    }
  }

  function trazo(pts) {
    var c = [0];
    for (var j = 1; j < pts.length; j++) c.push(c[j - 1] + Math.hypot(pts[j][0] - pts[j - 1][0], pts[j][1] - pts[j - 1][1]));
    return { pts: pts, cum: c, len: c[c.length - 1], t: 0 };
  }
  function puntoVuelo(v, t) {
    var d = v.len * t;
    for (var j = 1; j < v.cum.length; j++) {
      if (d <= v.cum[j] || j === v.cum.length - 1) {
        var l = v.cum[j] - v.cum[j - 1], u = l ? (d - v.cum[j - 1]) / l : 0, a = v.pts[j - 1], b = v.pts[j];
        return { x: lerp(a[0], b[0], u), y: lerp(a[1], b[1], u), dx: b[0] - a[0], dy: b[1] - a[1], k: j };
      }
    }
  }

  function fmtGrado(v, pos, neg) {
    var a = Math.abs(v), g = Math.floor(a + 1e-9), m = Math.round((a - g) * 60);
    return g + '°' + (m ? m + '′' : '') + (v < 0 ? neg : pos);
  }

  function render() {
    var h = cam.w * H / W, vb = { x: cam.cx - cam.w / 2, y: cam.cy - h / 2, w: cam.w, h: h };
    mapa.setAttribute('viewBox', vb.x.toFixed(1) + ' ' + vb.y.toFixed(1) + ' ' + vb.w.toFixed(1) + ' ' + vb.h.toFixed(1));
    var s = W / vb.w, ppg = s * K;
    function sx(x) { return (x - vb.x) * s; }
    function sy(y) { return (y - vb.y) * s; }

    // Parte recorrida de la ruta
    var p = posRuta(hecha), recorrido = [];
    for (var j = 0; j < p.seg; j++) recorrido.push(rutaPx[j][0].toFixed(1) + ',' + rutaPx[j][1].toFixed(1));
    recorrido.push(p.x.toFixed(1) + ',' + p.y.toFixed(1));
    rutaHecha.setAttribute('points', recorrido.join(' '));

    var o = '';
    // Retícula y marcas de latitud y longitud
    var wdeg = vb.w / K, paso = wdeg > 9 ? 2 : wdeg > 3.8 ? 1 : .5;
    var lonMin = LON0 + vb.x / K, lonMax = lonMin + wdeg, latMax = LAT0 - vb.y / K, latMin = latMax - vb.h / K;
    for (var lo = Math.ceil(lonMin / paso) * paso; lo <= lonMax; lo += paso) {
      var x = sx((lo - LON0) * K);
      o += '<line x1="' + x.toFixed(1) + '" y1="0" x2="' + x.toFixed(1) + '" y2="' + H + '" stroke="#083a5a" stroke-opacity=".13" stroke-width=".8"/>' +
        '<text class="t-marca" x="' + (x + 3).toFixed(1) + '" y="19">' + fmtGrado(lo, 'E', 'O') + '</text>';
    }
    for (var la = Math.ceil(latMin / paso) * paso; la <= latMax; la += paso) {
      var y = sy((LAT0 - la) * K);
      o += '<line x1="0" y1="' + y.toFixed(1) + '" x2="' + W + '" y2="' + y.toFixed(1) + '" stroke="#083a5a" stroke-opacity=".13" stroke-width=".8"/>' +
        '<text class="t-marca" x="11" y="' + (y - 3).toFixed(1) + '">' + fmtGrado(la, 'N', 'S') + '</text>';
    }
    // Rótulos de mares y países
    G.rotulos.forEach(function (r) {
      var q = proj(r.lon, r.lat), x = sx(q[0]), y = sy(q[1]);
      if (x < 30 || x > W - 30 || y < 30 || y > H - 20) return;
      if (r.c === 'tierra' && ppg > 50) return;
      o += '<text class="t-' + r.c + '" x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" text-anchor="middle">' + esc(r.t) + '</text>';
    });
    // Paradas
    STOPS.forEach(function (st, i) {
      var q = proj(st.lon, st.lat), x = sx(q[0]), y = sy(q[1]);
      if (x < -20 || x > W + 20 || y < -20 || y > H + 20) return;
      var act = i === sel;
      o += '<g class="parada" data-i="' + i + '"><circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="16" fill="transparent"/>';
      if (act) o += '<circle class="pulso" cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="9" fill="#E07B1A" fill-opacity=".45"/>';
      o += '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="' + (act ? 7.5 : 5.5) + '" fill="' + (act ? '#E07B1A' : '#fff') + '" stroke="#E07B1A" stroke-width="2.4"/>';
      if (act || ppg >= 55) {
        o += '<text class="t-parada' + (act ? ' sel' : '') + '" x="' + (x + st.etiqueta.dx).toFixed(1) + '" y="' + (y + st.etiqueta.dy).toFixed(1) + '" text-anchor="' + st.etiqueta.ancla + '">' + esc(st.rotulo || st.titulo) + '</text>';
      }
      o += '</g>';
    });
    // Flecha que sale del puerto de origen hacia el siguiente
    if (vuelo) {
      var q = puntoVuelo(vuelo, vuelo.t), tr = [];
      for (var k = 0; k < q.k; k++) tr.push(sx(vuelo.pts[k][0]).toFixed(1) + ',' + sy(vuelo.pts[k][1]).toFixed(1));
      tr.push(sx(q.x).toFixed(1) + ',' + sy(q.y).toFixed(1));
      var ang = Math.atan2(q.dy, q.dx) * 180 / Math.PI;
      o += '<polyline points="' + tr.join(' ') + '" fill="none" stroke="' + NAR + '" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>' +
        '<g transform="translate(' + sx(q.x).toFixed(1) + ' ' + sy(q.y).toFixed(1) + ') rotate(' + ang.toFixed(1) + ')">' +
        '<path d="M14 0 L-9 -10 L-4 0 L-9 10 Z" fill="' + NAR + '" stroke="#fff" stroke-width="2" stroke-linejoin="round"/></g>';
    }
    // Destello en ondas al llegar al puerto
    if (onda) {
      var edad = performance.now() - onda.t0, ox = sx(onda.x).toFixed(1), oy = sy(onda.y).toFixed(1);
      if (edad < ONDA_MS) {
        var f = Math.min(1, edad / 380);
        o += '<circle cx="' + ox + '" cy="' + oy + '" r="' + (9 + 16 * f).toFixed(1) + '" fill="' + AMA + '" fill-opacity="' + (0.55 * (1 - edad / ONDA_MS)).toFixed(2) + '"/>';
        for (var w = 0; w < 3; w++) {
          var a = (edad - w * 230) / 1000;
          if (a > 0 && a < 1) o += '<circle cx="' + ox + '" cy="' + oy + '" r="' + (8 + a * 58).toFixed(1) + '" fill="none" stroke="' + NAR + '" stroke-width="' + (4.2 * (1 - a) + .6).toFixed(1) + '" stroke-opacity="' + (0.95 * (1 - a)).toFixed(2) + '"/>';
        }
      }
    }
    // Rosa de los vientos
    o += '<g transform="translate(' + (W - 38) + ' 62)" fill="#083a5a"><circle r="21" fill="rgba(251,253,253,.7)" stroke="#083a5a" stroke-width="1"/>' +
      '<path d="M0 -20 L4 0 L0 20 L-4 0Z M-20 0 L0 -4 L20 0 L0 4Z" opacity=".85"/><path d="M0 -20 L4 0 L-4 0Z" fill="#E07B1A"/>' +
      '<text x="0" y="-25" text-anchor="middle" style="font:700 11px Georgia,serif">N</text></g>';
    rot.innerHTML = o;
  }

  function fac(u) { return u < .5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; }
  function mezcla(a, b, e) { return { cx: lerp(a.cx, b.cx, e), cy: lerp(a.cy, b.cy, e), w: a.w * Math.pow(b.w / a.w, e) }; }
  function posParada(st) { return st.ruta ? rutaPx[st.rv] : proj(st.lon, st.lat); }

  // Mueve la cámara y lanza la flecha desde el puerto de origen (de) hasta el de destino (a)
  function viajar(de, a, ms) {
    var id = ++animId, sA = STOPS[a], camA = camOf(sA.ruta ? VIEWS.caribe : VIEWS.ipiales);
    var hechaA = sA.ruta ? cum[sA.rv] : 0;
    vuelo = null; onda = null;
    if (reduce || ms <= 0) { cam = camA; hecha = hechaA; render(); return; }
    var camD = { cx: cam.cx, cy: cam.cy, w: cam.w }, t0 = performance.now();
    if (de == null || de === a) {
      hecha = hechaA;
      (function paso(t) {
        if (id !== animId) return;
        var u = Math.min(1, (t - t0) / ms);
        cam = mezcla(camD, camA, fac(u)); render();
        if (u < 1) requestAnimationFrame(paso);
      })(t0);
      return;
    }
    var sD = STOPS[de], ambas = sD.ruta && sA.ruta, camG = camOf(VIEWS.vuelo), dur = ambas ? ms : ms * 1.8;
    var pts = ambas ? (de < a ? rutaPx.slice(sD.rv, sA.rv + 1) : rutaPx.slice(sA.rv, sD.rv + 1).reverse()) : [posParada(sD), posParada(sA)];
    hecha = sD.ruta ? cum[sD.rv] : 0;
    vuelo = trazo(pts);
    (function paso(t) {
      if (id !== animId) return;
      var u = Math.min(1, (t - t0) / dur), te;
      if (ambas) { cam = mezcla(camD, camA, fac(u)); te = fac(Math.min(1, Math.max(0, (u - .05) / .85))); }
      else {
        cam = u < .3 ? mezcla(camD, camG, fac(u / .3)) : u < .7 ? camG : mezcla(camG, camA, fac((u - .7) / .3));
        te = fac(Math.min(1, Math.max(0, (u - .25) / .5)));
      }
      if (vuelo) {
        vuelo.t = te;
        if (te >= 1) { var fin = pts[pts.length - 1]; hecha = hechaA; vuelo = null; onda = { x: fin[0], y: fin[1], t0: t }; }
      }
      render();
      if (u < 1 || (onda && t - onda.t0 < ONDA_MS)) requestAnimationFrame(paso); else { onda = null; render(); }
    })(t0);
  }

  /* ───────── Fichas y lista de paradas ───────── */
  function renderFicha() {
    var s = STOPS[sel], el = $('#ficha');
    el.classList.remove('entra'); void el.offsetWidth; el.classList.add('entra');
    function m(i, html, cl) { return '<div class="rev' + (cl ? ' ' + cl : '') + '"><span style="--i:' + i + '">' + html + '</span></div>'; }
    el.innerHTML = (s.foto ? '<figure><div class="foto"><img alt="' + esc(s.titulo + ', ' + s.ciudad) + '" src="' + esc(s.foto) + '" decoding="async"' + (s.enfoque ? ' style="object-position:' + esc(s.enfoque) + '"' : '') + '></div></figure>' : '') +
      '<div class="texto">' + m(0, '<span class="fecha">' + esc(s.fecha) + '</span>', 'fecha-m') + '<h2 class="rev"><span style="--i:1">' + esc(s.titulo) + '</span></h2>' +
      '<p class="ciudad rev"><span style="--i:2">' + esc(s.ciudad) + '</span></p>' + '<p class="rev"><span style="--i:3">' + esc(s.desc) + '</span></p>' +
      m(4, '<dl><dt>Encuentro</dt><dd>7:00 a. m., ' + esc(s.encuentro) + '</dd><dt>Bus UNAD</dt><dd>Unos $65.000 por visita</dd><dt>Hotel y almuerzo</dt><dd>Por cuenta de cada estudiante</dd></dl>') + '</div>';
    var img = $('img', el);
    if (img) img.addEventListener('error', function () { var f = $('figure', el); if (f) f.remove(); });
  }

  STOPS.forEach(function (st) { if (st.foto) { var im = new Image(); im.src = st.foto; } }); // carga todas las fotos de una vez

  function renderLista() {
    $('#paradas').innerHTML = STOPS.map(function (s, i) {
      return '<li><button type="button" data-i="' + i + '"' + (i === sel ? ' aria-current="true"' : '') + '><span class="f">' + esc(s.corta) + '</span><span class="n">' + esc(s.titulo) + '<small>' + esc(s.ciudad) + '</small></span></button></li>';
    }).join('');
  }

  function seleccionar(i, ms) {
    var de = actual; actual = i; sel = i; renderFicha(); renderLista();
    viajar(de, i, ms == null ? 1500 : ms);
  }

  $('#paradas').addEventListener('click', function (e) { var b = e.target.closest('button[data-i]'); if (b) { seleccionar(+b.dataset.i); if (window.innerWidth < 900) $('#ficha').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' }); } });
  rot.addEventListener('click', function (e) { var g = e.target.closest('.parada'); if (g) { seleccionar(+g.getAttribute('data-i')); } });


  /* ───────── Portada: las tres opciones ───────── */
  (function () {
    $('#opciones').innerHTML = Object.keys(C.LISTAS).map(function (k, n) {
      var L = C.LISTAS[k];
      return '<li class="op-card aparece" style="--i:' + (n % 3) + '"><h3>' + esc(L.nombre) + '</h3><p class="op-desc">' + esc(L.ciudad || '') + '</p><div class="pies"><span class="pil fecha-pil">' + esc(L.fechas) + '</span><span class="pil">' + L.cupos + ' cupos</span></div></li>';
    }).join('');
  })();

  /* ───────── Conexión con Google (o demostración) ───────── */
  function enviar(accion, datos) {
    return fetch(C.API_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(Object.assign({ action: accion }, datos)) })
      .then(function (r) { return r.json(); });
  }
  var real = {
    estado: function () { return fetch(C.API_URL + '?action=estado').then(function (r) { return r.json(); }); },
    inscribir: function (d) { return enviar('inscribir', d); },
    consultar: function (t) { return enviar('consultar', { token: t }); },
    liberar: function (t) { return enviar('liberar', { token: t }); },
    aceptar: function (t) { return enviar('aceptar', { token: t }); }
  };
  var demo = (function () {
    var q = new URLSearchParams(location.search), n = {}, cola = {};
    Object.keys(C.LISTAS).forEach(function (k) { n[k] = 0; cola[k] = 0; });
    n.IPIALES = 18; n.BRISA = 25; cola.BRISA = 3;
    function r(x) { return new Promise(function (ok) { setTimeout(function () { ok(x); }, 350); }); }
    return {
      estado: function () {
        var l = {};
        Object.keys(C.LISTAS).forEach(function (k) { l[k] = { nombre: C.LISTAS[k].nombre, cupos: C.LISTAS[k].cupos, ocupados: n[k], libres: C.LISTAS[k].cupos - n[k], cola: cola[k] }; });
        return r({ ok: true, fase: (q.get('fase') || 'abierta').toUpperCase().replace('ANTES', 'ANTES'), listas: l });
      },
      inscribir: function (d) {
        var libre = n[d.lista] < C.LISTAS[d.lista].cupos;
        if (libre) n[d.lista]++; else cola[d.lista]++;
        return r({ ok: true, estado: libre ? 'CONFIRMADO' : 'COLA', puesto: libre ? 0 : cola[d.lista], token: 'demo-' + (libre ? 'confirmado' : 'cola'),
          listaNombre: C.LISTAS[d.lista].nombre, whatsappUrl: 'https://wa.me/' + String(d.whatsapp).replace(/\D/g, '') });
      },
      consultar: function (t) {
        var e = { 'demo-confirmado': 'CONFIRMADO', 'demo-cola': 'COLA', 'demo-oferta': 'OFERTA' }[t];
        if (!e) return r({ ok: false, mensaje: 'Este enlace no es válido.' });
        return r({ ok: true, estado: e, listaNombre: 'Puerto Brisa', nombre: 'Camila', puesto: 2, puedeLiberar: true,
          ofertaVence: new Date(Date.now() + 20 * 3600000).toISOString(), whatsappUrl: 'https://wa.me/573001234567' });
      },
      liberar: function () { return r({ ok: true, mensaje: 'Listo, esto es una demostración: no se cambió nada real.' }); },
      aceptar: function () { return r({ ok: true, mensaje: 'Demostración: el cupo quedaría aceptado.' }); }
    };
  })();
  var API = C.API_URL ? real : demo;
  function fallo() { return { ok: false, mensaje: 'No pudimos conectarnos. Revisa tu internet e intenta de nuevo.' }; }

  /* ───────── Inscripción ───────── */
  var st = { fase: 'ABIERTA', listas: {}, igOk: false };
  var elegidas = {};
  Object.keys(C.LISTAS).forEach(function (k) { elegidas[k] = false; });
  var fmtFecha = new Intl.DateTimeFormat('es-CO', { dateStyle: 'full', timeStyle: 'short', timeZone: 'America/Bogota' });

  $('#btn-ig').href = C.INSTAGRAM_URL;
  // Paso a paso, cada vez que se abre la página: 1) abrir Instagram, 2) «Ya la sigo», 3) se habilita la inscripción.
  // Solo se recuerda el paso 1 mientras la pestaña siga abierta, por si el celular recarga la página al volver de Instagram.
  function guardarSesion(k, v) { try { sessionStorage.setItem(k, v); } catch (e) { /* sin almacenamiento */ } }
  function leerSesion(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }
  if (leerSesion('ni2027_ig_abierto') === '1') $('#btn-ig-ok').disabled = false;
  $('#btn-ig').addEventListener('click', function () { guardarSesion('ni2027_ig_abierto', '1'); setTimeout(function () { $('#btn-ig-ok').disabled = false; }, 400); });
  $('#btn-ig-ok').addEventListener('click', function () { if ($('#btn-ig-ok').disabled) return; st.igOk = true; pintarEstado(); });
  C.ZONAS.forEach(function (z) { var o = document.createElement('option'); o.value = z[0]; o.textContent = z[1]; $('select[name="zona"]').appendChild(o); });
  if (!C.API_URL) $('#demo-aviso').hidden = false;

  function pintarEstado() {
    var box = $('#estado-insc'), f = st.fase;
    box.className = 'estado-insc ' + (f === 'ABIERTA' ? 'abierta' : f === 'CERRADA' ? 'cerrada' : '');
    if (f === 'ANTES') {
      var dias = Math.max(1, Math.ceil((new Date(C.APERTURA) - new Date()) / 864e5));
      box.textContent = 'La inscripción abre el 1 de junio de 2027. Faltan ' + dias + ' días.';
    } else if (f === 'CERRADA') box.textContent = 'La inscripción cerró el 30 de junio de 2027.';
    else box.textContent = 'Inscripciones abiertas desde el 1 hasta el 30 de junio de 2027. Los cupos se asignan por orden de llegada, y quien llega después queda en cola.';
    $('#paso-form').hidden = !(f === 'ABIERTA' && st.igOk);
    pintarListas();
  }

  function pintarListas() {
    $('#listas').innerHTML = Object.keys(C.LISTAS).map(function (k) {
      var L = C.LISTAS[k], e = st.listas[k], cupos;
      if (!e) cupos = 'Consultando cupos…';
      else if (e.libres > 0) cupos = e.libres + ' cupos libres de ' + e.cupos;
      else cupos = 'Cupos llenos. Puedes inscribirte y quedar en la cola (hoy hay ' + e.cola + ').';
      return '<button type="button" class="opcion" data-k="' + k + '" data-tipo="check" aria-pressed="' + elegidas[k] + '">' +
        '<span class="marca"></span><span><strong>' + esc(L.nombre) + '</strong><span class="det">' + esc(L.fechas) + '</span>' +
        '<span class="cupos' + (e && e.libres <= 0 ? ' lleno' : '') + '">' + esc(cupos) + '</span></span></button>';
    }).join('');
  }

  $('#listas').addEventListener('click', function (e) {
    var b = e.target.closest('.opcion'); if (!b) return;
    var k = b.dataset.k;
    elegidas[k] = !elegidas[k];
    pintarListas();
  });

  function cargarEstado() {
    return API.estado().then(function (e) { if (e && e.ok) { st.fase = e.fase; st.listas = e.listas; } pintarEstado(); }).catch(function () { pintarEstado(); });
  }

  function tarjeta(clase, titulo, cuerpo, extra) { return '<div class="res ' + clase + '"><h3>' + esc(titulo) + '</h3><p>' + cuerpo + '</p>' + (extra || '') + '</div>'; }

  $('#form').addEventListener('submit', function (ev) {
    ev.preventDefault();
    var f = ev.target, err = $('#error-form'), btn = $('#enviar');
    function mal(m) { err.textContent = m; err.hidden = false; }
    err.hidden = true;
    var lista = Object.keys(elegidas).filter(function (k) { return elegidas[k]; });
    if (!lista.length) return mal('Elige al menos un puerto.');
    if (!f.checkValidity()) { f.reportValidity(); return; }
    if (!/^[^@\s]+@unad\.edu\.co$/i.test(f.correo.value.trim())) return mal('Usa tu correo institucional, que termina en @unad.edu.co.');
    if (!f.datos.checked) return mal('Debes aceptar el tratamiento de datos personales.');
    var datos = { nombre: f.nombre.value, cedula: f.cedula.value, correo: f.correo.value, whatsapp: f.whatsapp.value, cohorte: f.cohorte.value, zona: f.zona.value, aceptoDatos: true, instagram: st.igOk };
    btn.disabled = true; btn.textContent = 'Enviando…';
    var salida = $('#resultados'); salida.innerHTML = '';
    var cadena = Promise.resolve();
    lista.forEach(function (k) {
      cadena = cadena.then(function () {
        return API.inscribir(Object.assign({ lista: k }, datos)).catch(fallo).then(function (r) {
          var nombre = C.LISTAS[k].nombre;
          if (!r.ok) { salida.insertAdjacentHTML('beforeend', tarjeta('mal', nombre, esc(r.mensaje))); return; }
          var acc = '<div class="fila-botones"><a class="btn btn-mag" target="_blank" rel="noopener noreferrer" href="' + esc(r.whatsappUrl) + '">Recibir por WhatsApp</a>' +
            '<a class="btn btn-claro" href="?t=' + encodeURIComponent(r.token) + '">Administrar mi cupo</a></div>';
          var guard = []; try { guard = JSON.parse(leer('ni2027_cupos') || '[]'); } catch (x) { guard = []; }
          guard.push({ lista: k, token: r.token }); guardar('ni2027_cupos', JSON.stringify(guard));
          if (r.estado === 'CONFIRMADO') salida.insertAdjacentHTML('beforeend', tarjeta('ok', nombre + ': cupo confirmado', 'Te enviamos la confirmación a ' + esc(datos.correo.trim().toLowerCase()) + '. Revisa también la carpeta de spam.', acc));
          else salida.insertAdjacentHTML('beforeend', tarjeta('cola', nombre + ': estás en la cola, puesto ' + r.puesto, 'Los cupos se llenaron. Si alguien libera el suyo, te escribimos por correo y tendrás 24 horas para aceptarlo.', acc));
        });
      });
    });
    cadena.then(function () { btn.disabled = false; btn.textContent = 'Inscribirme'; salida.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'nearest' }); return cargarEstado(); });
  });

  /* ───────── Mi cupo (enlace del correo) ───────── */
  function abrirMiCupo(token) {
    var sec = $('#mi-cupo'); sec.hidden = false;
    sec.innerHTML = '<div><h2>Mi cupo</h2><p>Consultando…</p></div>';
    API.consultar(token).catch(fallo).then(function (r) {
      if (!r.ok) { sec.innerHTML = '<div><h2>Mi cupo</h2><p>' + esc(r.mensaje) + '</p></div>'; return; }
      var wa = r.whatsappUrl ? '<a class="btn btn-claro" target="_blank" rel="noopener noreferrer" href="' + esc(r.whatsappUrl) + '">Recibir por WhatsApp</a>' : '';
      var h = '', acc = '';
      if (r.estado === 'CONFIRMADO') {
        h = '<h2>Hola, ' + esc(r.nombre) + '. Tu cupo está confirmado.</h2><p>' + esc(r.listaNombre) + '.</p>';
        acc = r.puedeLiberar ? '<button type="button" class="btn btn-mag" data-acc="pre-liberar">Liberar mi cupo</button>' : '<p>El plazo para liberar el cupo terminó el 22 de junio. Si necesitas ayuda, escribe a ' + esc(C.SOPORTE) + '.</p>';
      } else if (r.estado === 'COLA') {
        h = '<h2>Hola, ' + esc(r.nombre) + '. Estás en la cola, puesto ' + r.puesto + '.</h2><p>' + esc(r.listaNombre) + '. Si se libera un cupo, te escribimos por correo.</p>';
        acc = '<button type="button" class="btn btn-ink" data-acc="liberar">Salir de la cola</button>';
      } else if (r.estado === 'OFERTA') {
        h = '<h2>Hola, ' + esc(r.nombre) + '. Se liberó un cupo para ti.</h2><p>' + esc(r.listaNombre) + '. Tienes hasta el ' + esc(fmtFecha.format(new Date(r.ofertaVence))) + ' para aceptarlo.</p>';
        acc = '<button type="button" class="btn btn-mag" data-acc="aceptar">Aceptar el cupo</button><button type="button" class="btn btn-claro" data-acc="liberar">No lo quiero</button>';
      } else {
        h = '<h2>Esta inscripción ya no está activa.</h2><p>Si cambiaste de opinión, puedes <a href="./#inscripcion">volver a inscribirte</a>.</p>';
      }
      sec.innerHTML = '<div>' + h + '<div class="fila-botones" id="acciones">' + acc + wa + '</div><p id="resp-cupo" role="status"></p></div>';
      sec.scrollIntoView({ block: 'start' });
    });
    sec.onclick = function (e) {
      var b = e.target.closest('[data-acc]'); if (!b) return;
      var a = b.dataset.acc, resp = $('#resp-cupo');
      if (a === 'pre-liberar') {
        $('#acciones').innerHTML = '<p>¿Seguro? Tu cupo se abre para el siguiente compañero de la cola.</p><button type="button" class="btn btn-mag" data-acc="liberar">Sí, liberar mi cupo</button><button type="button" class="btn btn-claro" data-acc="cancelar">No, conservarlo</button>';
        return;
      }
      if (a === 'cancelar') { abrirMiCupo(token); return; }
      b.disabled = true;
      API[a](token).catch(fallo).then(function (r) {
        resp.textContent = r.mensaje || '';
        if (r.ok) $('#acciones').innerHTML = a === 'liberar' ? '<a class="btn btn-claro" href="./">Ir al inicio</a>' : '';
        else b.disabled = false;
      });
    };
  }

  /* ───────── Arranque ───────── */
  var exp = $('#exportar');
  if (C.SHEET_ID) exp.href = 'https://docs.google.com/spreadsheets/d/' + C.SHEET_ID + '/export?format=xlsx&authuser=' + encodeURIComponent(C.SOPORTE);
  else exp.addEventListener('click', function (e) { e.preventDefault(); exp.textContent = 'Falta el ID de la hoja'; });


  /* ───────── Introducción de 5 segundos, apariciones al bajar y escala del mapa ───────── */
  (function () {
    var html = document.documentElement, el = $('#intro');
    function listo() { html.classList.add('listo'); }
    var visto = leerSesion('ni27intro') === '1' && !/[?&]intro=1/.test(location.search);
    if (!el) { listo(); return; }
    if (reduce || visto || /[?&]t=/.test(location.search)) { el.remove(); listo(); return; }
    var n = 0, lineas = ['Carta náutica', 'Negocios', 'Internacionales', '2027'];
    $('#intro-titulo').innerHTML = lineas.map(function (t, k) {
      var w = t.split(' ').map(function (p) { return '<span style="display:inline-block">' + p.split('').map(function (ch) { return '<span class="l" style="--i:' + (n++) + '">' + esc(ch) + '</span>'; }).join('') + '</span>'; }).join(' ');
      return '<span class="intro-linea">' + w + (k === lineas.length - 1 ? '<i class="intro-punto"></i>' : '') + '</span>';
    }).join('');
    html.classList.add('con-intro');
    var tListo, tFin;
    function fin() { clearTimeout(tListo); clearTimeout(tFin); el.remove(); html.classList.remove('con-intro'); guardarSesion('ni27intro', '1'); listo(); }
    requestAnimationFrame(function () { requestAnimationFrame(function () { el.classList.add('corre', 'sale'); }); });
    tListo = setTimeout(listo, 4500); tFin = setTimeout(fin, 5100);
    el.addEventListener('click', function () { clearTimeout(tListo); clearTimeout(tFin); el.classList.remove('sale'); el.classList.add('sale-ya'); listo(); setTimeout(fin, 480); });
  })();

  (function () {
    var els = [].slice.call(document.querySelectorAll('.aparece, .gris'));
    if (!('IntersectionObserver' in window)) { els.forEach(function (e) { e.classList.add('visto'); }); return; }
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('visto'); io.unobserve(e.target); } });
    }, { threshold: .12, rootMargin: '0px 0px -6% 0px' });
    els.forEach(function (e) { io.observe(e); });
  })();

  (function () {
    var cartaEl = $('#carta'), espera = false;
    function escala() {
      espera = false;
      var r = cartaEl.getBoundingClientRect(), vh = window.innerHeight || 800;
      var p = Math.max(0, Math.min(1, (vh - r.top) / (vh * .7)));
      cartaEl.style.setProperty('--esc', (0.9 + 0.1 * p).toFixed(3));
    }
    window.addEventListener('scroll', function () { if (!espera) { espera = true; requestAnimationFrame(escala); } }, { passive: true });
    window.addEventListener('resize', escala);
    escala();
  })();

  medir();
  if (window.ResizeObserver) new ResizeObserver(function () { medir(); render(); }).observe(carta); else window.addEventListener('resize', function () { medir(); render(); });
  renderFicha(); renderLista(); render();
  setTimeout(function () { seleccionar(1, 1800); }, reduce ? 0 : (document.documentElement.classList.contains('con-intro') ? 4700 : 500));
  pintarListas(); cargarEstado();
  var t = new URLSearchParams(location.search).get('t');
  if (t) abrirMiCupo(t);
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) navigator.serviceWorker.register('sw.js').catch(function () {});
})();
