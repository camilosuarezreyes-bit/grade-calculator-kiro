/*
 * js/app.js — Calculadora de Notas Universitaria
 *
 * Maneja el cambio de pestaña y la nota mínima compartida. Publica dos objetos globales:
 *   - CalcNum: núcleo numérico (analizar, validar, formatear, truncar y redondear).
 *   - App: Nota_Minima compartida, pestañas, guardado en localStorage y arranque.
 *
 * Se carga con <script defer> en este orden: js/app.js, js/materia.js, js/promedio.js.
 * No usa import/export ni type="module" para funcionar con file:// y en GitHub Pages.
 * App.init() se ejecuta en DOMContentLoaded, cuando los tres scripts defer ya se ejecutaron.
 *
 * ---------------------------------------------------------------------------------------
 * Contrato con las pestañas (Desarrollador A: CalcMateria; Desarrollador B: CalcPromedio)
 * ---------------------------------------------------------------------------------------
 * Cada módulo publica su objeto en window (window.CalcMateria, window.CalcPromedio) y puede
 * ofrecer los métodos de abajo. Todos son opcionales: App solo llama un método si el objeto
 * existe y el método es una función.
 *
 *   iniciar(panel, estadoGuardado, onCambioEstado)
 *     App.init() lo llama una vez, solo si existe el panel de la pestaña.
 *     - panel: el elemento #panel-materia o #panel-promedio donde se construye la interfaz.
 *     - estadoGuardado: copia de los datos guardados de la pestaña, o null si no hay datos.
 *         Materia:  { nombre: '...', evaluaciones: [{ nombre, nota, porcentaje }, ...] }
 *         Promedio: { materias: [{ nombre, nota, creditos }, ...] }
 *       Todos los valores son textos tal como los escribió el usuario (por ejemplo "3,5").
 *     - onCambioEstado: función sin argumentos que el módulo llama cada vez que el usuario
 *       cambia algo en la pestaña (escribe, agrega, elimina o limpia filas). App recalcula la
 *       pestaña activa con recalcular() y guarda.
 *
 *   obtenerEstado()
 *     Devuelve los textos actuales de la pestaña, con la misma forma de estadoGuardado.
 *     App lo usa al guardar. Si el método no existe o devuelve otra forma, App conserva los
 *     datos que ya tenía de esa pestaña.
 *
 *   recalcular()
 *     Vuelve a calcular y pintar los resultados usando App.getNotaMinima().
 *     App lo llama justo después de iniciar(), en ambas pestañas cuando cambia la
 *     Nota_Minima y en la pestaña activa desde onCambioEstado.
 *     No debe llamar a onCambioEstado, para no entrar en un ciclo.
 * ---------------------------------------------------------------------------------------
 */
(function (global) {
  'use strict';

  // =======================================================================================
  // CalcNum: núcleo numérico. Funciones puras, sin acceso al DOM.
  // =======================================================================================

  // Margen para absorber el ruido del punto flotante al trabajar en centésimas (Req 6.5).
  var EPSILON = 1e-9;

  // Dígitos y, opcionalmente, un solo separador (coma o punto) seguido de 1 o 2 decimales.
  var PATRON_DECIMAL = /^\d+(?:[.,]\d{1,2})?$/;
  var PATRON_ENTERO = /^\d+$/;

  function esNumeroFinito(n) {
    return typeof n === 'number' && isFinite(n);
  }

  function resultadoNumerico(valor) {
    return isFinite(valor) ? { ok: true, valor: valor } : { ok: false };
  }

  // Convierte el texto del usuario en número. Acepta "3,5" y "3.5" e ignora espacios al
  // inicio y al final. Rechaza vacío, letras, signos, espacios internos, más de un separador
  // y más de 2 decimales (Req 3.2, 3.3, 3.4).
  function parse(texto) {
    if (typeof texto !== 'string') {
      return { ok: false };
    }
    var limpio = texto.trim();
    if (!PATRON_DECIMAL.test(limpio)) {
      return { ok: false };
    }
    return resultadoNumerico(Number(limpio.replace(',', '.')));
  }

  // Solo dígitos, para los créditos. El rango 1..15 lo valida promedio.js (Req 9.6).
  function parseEntero(texto) {
    if (typeof texto !== 'string') {
      return { ok: false };
    }
    var limpio = texto.trim();
    if (!PATRON_ENTERO.test(limpio)) {
      return { ok: false };
    }
    return resultadoNumerico(Number(limpio));
  }

  function tieneMaximo2Decimales(n) {
    var centesimas = n * 100;
    return Math.abs(centesimas - Math.round(centesimas)) < EPSILON;
  }

  // Nota: 0 <= n <= 5 con máximo 2 decimales.
  function esNotaValida(n) {
    return esNumeroFinito(n) && n >= 0 && n <= 5 && tieneMaximo2Decimales(n);
  }

  // Porcentaje: 0 < n <= 100 con máximo 2 decimales.
  function esPorcentajeValido(n) {
    return esNumeroFinito(n) && n > 0 && n <= 100 && tieneMaximo2Decimales(n);
  }

  // Coma decimal y exactamente 2 decimales: 3 -> "3,00", 3.4 -> "3,40" (Req 3.5).
  // Trabaja con centésimas enteras para evitar los fallos de toFixed (1.005 -> "1,01").
  // Nunca produce "-0,00". Si n no es un número finito devuelve una cadena vacía.
  function formatear(n) {
    if (!esNumeroFinito(n)) {
      return '';
    }
    var centesimas = Math.round(Math.abs(n) * 100 + EPSILON);
    var signo = n < 0 && centesimas > 0 ? '-' : '';
    var entero = Math.floor(centesimas / 100);
    var decimales = centesimas % 100;
    return signo + entero + ',' + (decimales < 10 ? '0' : '') + decimales;
  }

  function sinCeroNegativo(n) {
    return n === 0 ? 0 : n;
  }

  // Truncar_2: hacia abajo a 2 decimales. 2.9975 -> 2.99 (Req 6.2, 10.2).
  function truncar2(n) {
    return sinCeroNegativo(Math.floor(n * 100 + EPSILON) / 100);
  }

  // Redondear_Arriba_2: el menor valor con 2 decimales mayor o igual que n.
  // 3.4286 -> 3.43; 3.0000000000000004 -> 3, no 3.01 (Req 6.4, 6.5).
  function redondearArriba2(n) {
    return sinCeroNegativo(Math.ceil(n * 100 - EPSILON) / 100);
  }

  var CalcNum = {
    parse: parse,
    parseEntero: parseEntero,
    formatear: formatear,
    truncar2: truncar2,
    redondearArriba2: redondearArriba2,
    esNotaValida: esNotaValida,
    esPorcentajeValido: esPorcentajeValido
  };

  // =======================================================================================
  // App: Nota_Minima compartida, pestañas, guardado y arranque.
  // =======================================================================================

  var CLAVE_ALMACENAMIENTO = 'calculadora-notas:v1';
  var TEXTO_NOTA_MINIMA_POR_DEFECTO = '3,0';
  var NOTA_MINIMA_POR_DEFECTO = 3;
  var PESTANA_POR_DEFECTO = 'materia';
  var MENSAJE_NOTA_MINIMA_INVALIDA = 'La nota mínima debe estar entre 0,0 y 5,0';
  var MENSAJE_SIN_GUARDADO = 'No se pudieron guardar tus datos en este navegador.';
  var ID_AVISO_GUARDADO = 'aviso-guardado';

  // Nombre del objeto global de cada pestaña.
  var MODULOS = { materia: 'CalcMateria', promedio: 'CalcPromedio' };

  // Estado completo en memoria, con los textos tal como los escribió el usuario.
  var estado = estadoPorDefecto();
  // Número de la última Nota_Minima válida; es el que usan los cálculos (Req 1.4).
  var notaMinima = NOTA_MINIMA_POR_DEFECTO;
  var dom = {};
  var iniciado = false;
  // Solo se guarda automáticamente cuando init() encontró la interfaz de la app.
  // Así, abrir tests/test.html no pisa los datos guardados del usuario.
  var guardadoAutomatico = false;
  var modulosIniciados = { materia: false, promedio: false };

  function estadoPorDefecto() {
    return {
      notaMinima: TEXTO_NOTA_MINIMA_POR_DEFECTO,
      pestanaActiva: PESTANA_POR_DEFECTO,
      materia: { nombre: '', evaluaciones: [] },
      promedio: { materias: [] }
    };
  }

  // ---------- Validación y copia del modelo de datos ----------
  // Cada función devuelve una copia con solo las claves permitidas (Req 11.5),
  // o null si la forma no es válida.

  function esObjeto(x) {
    return x !== null && typeof x === 'object' && !Array.isArray(x);
  }

  function esPestana(x) {
    return x === 'materia' || x === 'promedio';
  }

  function copiarFilas(lista, claves) {
    if (!Array.isArray(lista)) {
      return null;
    }
    var copia = [];
    for (var i = 0; i < lista.length; i++) {
      var fila = lista[i];
      if (!esObjeto(fila)) {
        return null;
      }
      var nueva = {};
      for (var j = 0; j < claves.length; j++) {
        var valor = fila[claves[j]];
        if (typeof valor !== 'string') {
          return null;
        }
        nueva[claves[j]] = valor;
      }
      copia.push(nueva);
    }
    return copia;
  }

  function normalizarMateria(datos) {
    if (!esObjeto(datos) || typeof datos.nombre !== 'string') {
      return null;
    }
    var evaluaciones = copiarFilas(datos.evaluaciones, ['nombre', 'nota', 'porcentaje']);
    return evaluaciones ? { nombre: datos.nombre, evaluaciones: evaluaciones } : null;
  }

  function normalizarPromedio(datos) {
    if (!esObjeto(datos)) {
      return null;
    }
    var materias = copiarFilas(datos.materias, ['nombre', 'nota', 'creditos']);
    return materias ? { materias: materias } : null;
  }

  function normalizarEstado(datos) {
    if (!esObjeto(datos) || typeof datos.notaMinima !== 'string' || !esPestana(datos.pestanaActiva)) {
      return null;
    }
    var materia = normalizarMateria(datos.materia);
    var promedio = normalizarPromedio(datos.promedio);
    if (!materia || !promedio) {
      return null;
    }
    return {
      notaMinima: datos.notaMinima,
      pestanaActiva: datos.pestanaActiva,
      materia: materia,
      promedio: promedio
    };
  }

  // ---------- Módulos de pestaña ----------

  function obtenerModulo(pestana) {
    var modulo = global[MODULOS[pestana]];
    var esValido = modulo !== null && (typeof modulo === 'object' || typeof modulo === 'function');
    return esValido ? modulo : null;
  }

  function iniciarModulo(pestana, panel, datosGuardados) {
    var modulo = obtenerModulo(pestana);
    if (!modulo || !panel) {
      return;
    }
    modulosIniciados[pestana] = true;
    if (typeof modulo.iniciar === 'function') {
      modulo.iniciar(panel, datosGuardados, onCambioEstado);
    }
    recalcularPestana(pestana);
  }

  function recalcularPestana(pestana) {
    var modulo = modulosIniciados[pestana] ? obtenerModulo(pestana) : null;
    if (modulo && typeof modulo.recalcular === 'function') {
      modulo.recalcular();
    }
  }

  // Trae a memoria los textos actuales de una pestaña. Si el módulo no existe, no se
  // inició o no ofrece un estado válido, conserva los datos que ya había.
  function actualizarDesdeModulo(pestana, normalizar) {
    var modulo = modulosIniciados[pestana] ? obtenerModulo(pestana) : null;
    if (!modulo || typeof modulo.obtenerEstado !== 'function') {
      return;
    }
    var datos = normalizar(modulo.obtenerEstado());
    if (datos) {
      estado[pestana] = datos;
    }
  }

  function construirEstado() {
    actualizarDesdeModulo('materia', normalizarMateria);
    actualizarDesdeModulo('promedio', normalizarPromedio);
    return normalizarEstado(estado);
  }

  // ---------- Guardado en localStorage (Req 11) ----------

  function mostrarAvisoGuardado(mostrar) {
    var aviso = document.getElementById(ID_AVISO_GUARDADO);
    if (!mostrar) {
      if (aviso) {
        aviso.hidden = true;
      }
      return;
    }
    if (!aviso) {
      var principal = document.querySelector('main');
      if (!principal) {
        return;
      }
      aviso = document.createElement('p');
      aviso.id = ID_AVISO_GUARDADO;
      aviso.className = 'aviso';
      aviso.setAttribute('role', 'status');
      aviso.textContent = MENSAJE_SIN_GUARDADO;
      var configuracion = principal.querySelector('.configuracion');
      var referencia = configuracion && configuracion.parentNode === principal
        ? configuracion
        : principal.firstChild;
      principal.insertBefore(aviso, referencia);
    }
    aviso.hidden = false;
  }

  // Guarda el estado recibido (o el actual, si no se pasa ninguno) y devuelve true o false.
  // No cambia el estado en memoria. Si el estado no tiene una forma válida, no escribe nada.
  // Si localStorage no está disponible o rechaza el guardado, muestra un aviso y la app
  // sigue calculando con normalidad (Req 11.4).
  function guardar(estadoAGuardar) {
    var datos = normalizarEstado(estadoAGuardar === undefined ? construirEstado() : estadoAGuardar);
    if (!datos) {
      return false;
    }
    try {
      global.localStorage.setItem(CLAVE_ALMACENAMIENTO, JSON.stringify(datos));
    } catch (error) {
      mostrarAvisoGuardado(true);
      return false;
    }
    mostrarAvisoGuardado(false);
    return true;
  }

  // Devuelve una copia validada del estado guardado, o null si no hay datos, si no se pueden
  // leer o si tienen un formato inválido (Req 11.3).
  function cargar() {
    var texto;
    try {
      texto = global.localStorage.getItem(CLAVE_ALMACENAMIENTO);
    } catch (error) {
      return null;
    }
    if (typeof texto !== 'string') {
      return null;
    }
    var datos;
    try {
      datos = JSON.parse(texto);
    } catch (error) {
      return null;
    }
    return normalizarEstado(datos);
  }

  function guardarSiCorresponde() {
    if (guardadoAutomatico) {
      guardar(construirEstado());
    }
  }

  // ---------- Nota_Minima compartida (Req 1) ----------

  // Devuelve el número si el texto es una Nota válida, o null si no lo es.
  function leerNotaMinima(texto) {
    var resultado = parse(texto);
    return resultado.ok && esNotaValida(resultado.valor) ? resultado.valor : null;
  }

  function marcarNotaMinima(valida) {
    if (dom.notaMinima) {
      dom.notaMinima.classList.toggle('invalido', !valida);
      if (valida) {
        dom.notaMinima.removeAttribute('aria-invalid');
      } else {
        dom.notaMinima.setAttribute('aria-invalid', 'true');
      }
    }
    if (dom.notaMinimaError) {
      dom.notaMinimaError.textContent = valida ? '' : MENSAJE_NOTA_MINIMA_INVALIDA;
    }
  }

  function alCambiarNotaMinima() {
    var texto = dom.notaMinima.value;
    var valor = leerNotaMinima(texto);
    if (valor === null) {
      // Se conserva la última Nota_Minima válida para los cálculos y para el guardado.
      marcarNotaMinima(false);
      return;
    }
    notaMinima = valor;
    estado.notaMinima = texto;
    marcarNotaMinima(true);
    recalcularPestana('materia');
    recalcularPestana('promedio');
    guardarSiCorresponde();
  }

  function getNotaMinima() {
    return notaMinima;
  }

  // ---------- Pestañas (Req 2) ----------

  // Los paneles solo se ocultan con el atributo hidden; su contenido no se borra (Req 2.5).
  function aplicarPestana(pestana) {
    var esMateria = pestana === 'materia';
    estado.pestanaActiva = pestana;
    if (dom.tabMateria) {
      dom.tabMateria.setAttribute('aria-selected', esMateria ? 'true' : 'false');
    }
    if (dom.tabPromedio) {
      dom.tabPromedio.setAttribute('aria-selected', esMateria ? 'false' : 'true');
    }
    if (dom.panelMateria) {
      dom.panelMateria.hidden = !esMateria;
    }
    if (dom.panelPromedio) {
      dom.panelPromedio.hidden = esMateria;
    }
  }

  function setPestana(pestana) {
    if (!esPestana(pestana)) {
      return;
    }
    aplicarPestana(pestana);
    guardarSiCorresponde();
  }

  // ---------- Cambios desde las pestañas ----------

  function onCambioEstado() {
    recalcularPestana(estado.pestanaActiva);
    guardarSiCorresponde();
  }

  // ---------- Arranque ----------

  function init() {
    if (iniciado) {
      return;
    }
    iniciado = true;

    dom = {
      notaMinima: document.getElementById('nota-minima'),
      notaMinimaError: document.getElementById('nota-minima-error'),
      tabMateria: document.getElementById('tab-materia'),
      tabPromedio: document.getElementById('tab-promedio'),
      panelMateria: document.getElementById('panel-materia'),
      panelPromedio: document.getElementById('panel-promedio')
    };

    var hayInterfaz = Boolean(dom.notaMinima || dom.tabMateria || dom.tabPromedio ||
      dom.panelMateria || dom.panelPromedio);
    if (!hayInterfaz) {
      // Página sin la interfaz (por ejemplo tests/test.html): se usan los valores por
      // defecto y no se lee ni se escribe localStorage.
      return;
    }

    var guardado = cargar();
    if (guardado) {
      estado = guardado;
    }

    var valor = leerNotaMinima(estado.notaMinima);
    if (valor === null) {
      estado.notaMinima = TEXTO_NOTA_MINIMA_POR_DEFECTO;
      valor = NOTA_MINIMA_POR_DEFECTO;
    }
    notaMinima = valor;

    if (dom.notaMinima) {
      dom.notaMinima.value = estado.notaMinima;
      dom.notaMinima.addEventListener('input', alCambiarNotaMinima);
    }
    marcarNotaMinima(true);

    // Son <button>: se alcanzan con Tab y Enter o Espacio disparan click (Req 2.4).
    if (dom.tabMateria) {
      dom.tabMateria.addEventListener('click', function () {
        setPestana('materia');
      });
    }
    if (dom.tabPromedio) {
      dom.tabPromedio.addEventListener('click', function () {
        setPestana('promedio');
      });
    }
    aplicarPestana(estado.pestanaActiva);

    iniciarModulo('materia', dom.panelMateria, guardado ? normalizarMateria(estado.materia) : null);
    iniciarModulo('promedio', dom.panelPromedio, guardado ? normalizarPromedio(estado.promedio) : null);

    guardadoAutomatico = true;
  }

  var App = {
    init: init,
    getNotaMinima: getNotaMinima,
    setPestana: setPestana,
    guardar: guardar,
    cargar: cargar,
    onCambioEstado: onCambioEstado
  };

  global.CalcNum = CalcNum;
  global.App = App;

  // Los scripts defer ya se ejecutaron cuando llega DOMContentLoaded, así que CalcMateria y
  // CalcPromedio (si existen) están disponibles para init().
  document.addEventListener('DOMContentLoaded', init);
})(window);
