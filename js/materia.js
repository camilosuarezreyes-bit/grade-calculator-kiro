/*
 * js/materia.js — Calculadora de Notas Universitaria (Desarrollador A)
 *
 * Cálculos e interfaz de la pestaña "Por materia". Publica un solo objeto global:
 * window.CalcMateria = { calcular, iniciar, obtenerEstado, recalcular }.
 *
 * Se carga con <script defer> después de js/app.js y usa CalcNum y App desde el ámbito global.
 * No usa import/export ni type="module".
 *
 * ---------------------------------------------------------------------------------------
 * Lógica pura: CalcMateria.calcular(filas, notaMinima) -> ResultadoMateria
 * ---------------------------------------------------------------------------------------
 * filas: [{ nombre, notaTexto, porcentajeTexto }] con los textos tal como los escribió el
 * usuario. No toca el DOM. Devuelve los campos de design.md:
 *   notaAcumulada, porcentajeEvaluado, porcentajeRegistrado, porcentajeRestante,
 *   notaNecesariaExacta, estado, filasInvalidas, mensajesFila, avisoPorcentaje, mensaje,
 *   textoGuiaPendiente
 * y estos campos extra, que usa la interfaz para marcar cada campo por separado:
 *   tiposFila:       arreglo por índice de fila: 'calificada' | 'pendiente' | 'invalida' | 'ignorada'.
 *   camposInvalidos: { indice: { nota: bool, porcentaje: bool } } solo para las filas con algún
 *                    campo inválido (Req 4.6, 4.7). Una nota válida sin porcentaje (Req 4.8)
 *                    no marca el campo como inválido; solo lleva mensaje.
 *   mensajesCampo:   { indice: { nota: texto | null, porcentaje: texto | null } } solo para las
 *                    filas con algún mensaje. mensajesFila[indice] une esos mismos textos.
 *
 * Para evitar el ruido del punto flotante (Req 6.5), los porcentajes se suman en centésimas
 * enteras y la Nota_Acumulada se calcula como Σ(notaCent × porcentajeCent) / 1e6. La
 * Nota_Necesaria sale de una sola división entre enteros.
 *
 * ---------------------------------------------------------------------------------------
 * Interfaz (contrato con App, documentado al inicio de js/app.js)
 * ---------------------------------------------------------------------------------------
 *   iniciar(panel, estadoGuardado | null, onCambioEstado): construye la pestaña en panel.
 *   obtenerEstado(): { nombre, evaluaciones: [{ nombre, nota, porcentaje }] } con strings,
 *                    o null si todavía no se llamó iniciar().
 *   recalcular(): calcula con App.getNotaMinima() y pinta. No llama a onCambioEstado.
 * Las filas se reconstruyen solo al iniciar, agregar, eliminar o limpiar. recalcular() nunca
 * reconstruye los campos, así el usuario no pierde el foco ni el cursor mientras escribe.
 * Los textos del usuario se ponen con value y textContent, nunca con innerHTML.
 */
(function (global) {
  'use strict';

  // =======================================================================================
  // Lógica pura
  // =======================================================================================

  // Margen para comparar contra 0, 5 y la Nota_Minima sin que el ruido cambie el estado.
  var EPSILON = 1e-9;
  var NOTA_MINIMA_POR_DEFECTO = 3;
  var NOTA_MAXIMA_CENT = 500;
  // 100 % expresado en centésimas de punto porcentual.
  var CIEN_POR_CIENTO_CENT = 10000;
  // Escala de Σ(notaCent × porcentajeCent): 100 (nota) × 100 (porcentaje) × 100 (el "/ 100").
  var ESCALA_ACUMULADA = 1e6;

  var MENSAJE_NOTA_INVALIDA = 'La nota debe estar entre 0,0 y 5,0';
  var MENSAJE_PORCENTAJE_INVALIDO = 'El porcentaje debe ser mayor que 0 y máximo 100';
  var MENSAJE_FALTA_PORCENTAJE = 'Escribe el porcentaje de esta evaluación';

  var TIPO_CALIFICADA = 'calificada';
  var TIPO_PENDIENTE = 'pendiente';
  var TIPO_INVALIDA = 'invalida';
  var TIPO_IGNORADA = 'ignorada';

  function esNumeroFinito(n) {
    return typeof n === 'number' && isFinite(n);
  }

  function esObjeto(x) {
    return x !== null && typeof x === 'object' && !Array.isArray(x);
  }

  function textoLimpio(valor) {
    return typeof valor === 'string' ? valor.trim() : '';
  }

  // Devuelve el número si el texto se puede analizar y cumple el validador; si no, null.
  function leerNumero(texto, esValido) {
    var resultado = global.CalcNum.parse(texto);
    return resultado.ok && esValido(resultado.valor) ? resultado.valor : null;
  }

  function aCentesimas(n) {
    return Math.round(n * 100);
  }

  // Clasifica una fila según la tabla de design.md (Req 4.5 a 4.9).
  function clasificarFila(fila) {
    var CalcNum = global.CalcNum;
    var datos = esObjeto(fila) ? fila : {};
    var notaTexto = textoLimpio(datos.notaTexto);
    var porcentajeTexto = textoLimpio(datos.porcentajeTexto);
    var c = {
      tipo: TIPO_IGNORADA,
      notaCent: 0,
      porcentajeCent: 0,
      notaInvalida: false,
      porcentajeInvalido: false,
      mensajeNota: null,
      mensajePorcentaje: null
    };

    // Nota y porcentaje vacíos: se ignora sin mensajes (Req 4.9).
    if (notaTexto === '' && porcentajeTexto === '') {
      return c;
    }

    var nota = notaTexto === '' ? null : leerNumero(notaTexto, CalcNum.esNotaValida);
    var porcentaje = porcentajeTexto === '' ? null : leerNumero(porcentajeTexto, CalcNum.esPorcentajeValido);

    if (notaTexto !== '' && nota === null) {
      c.notaInvalida = true;
      c.mensajeNota = MENSAJE_NOTA_INVALIDA;
    }
    if (porcentajeTexto !== '' && porcentaje === null) {
      c.porcentajeInvalido = true;
      c.mensajePorcentaje = MENSAJE_PORCENTAJE_INVALIDO;
    }
    if (c.notaInvalida || c.porcentajeInvalido) {
      c.tipo = TIPO_INVALIDA;
      return c;
    }

    // Nota válida sin porcentaje: se excluye y se pide el porcentaje (Req 4.8).
    if (porcentaje === null) {
      c.tipo = TIPO_INVALIDA;
      c.mensajePorcentaje = MENSAJE_FALTA_PORCENTAJE;
      return c;
    }

    c.porcentajeCent = aCentesimas(porcentaje);
    if (nota === null) {
      // Porcentaje válido sin nota: pendiente, sin marcar la nota (Req 4.5).
      c.tipo = TIPO_PENDIENTE;
      return c;
    }
    c.notaCent = aCentesimas(nota);
    c.tipo = TIPO_CALIFICADA;
    return c;
  }

  // Nota_Minima en la escala de la acumulada. Si tiene hasta 2 decimales (siempre, cuando
  // viene de App) el valor es un entero exacto.
  function minimaEscalada(notaMinima) {
    var cent = notaMinima * 100;
    var centRedondo = Math.round(cent);
    var base = Math.abs(cent - centRedondo) < EPSILON ? centRedondo : cent;
    return base * (ESCALA_ACUMULADA / 100);
  }

  function calcular(filas, notaMinima) {
    var CalcNum = global.CalcNum;
    var f = CalcNum.formatear;
    var lista = Array.isArray(filas) ? filas : [];
    var minima = esNumeroFinito(notaMinima) ? notaMinima : NOTA_MINIMA_POR_DEFECTO;

    var r = {
      notaAcumulada: 0,
      porcentajeEvaluado: 0,
      porcentajeRegistrado: 0,
      porcentajeRestante: 100,
      notaNecesariaExacta: null,
      estado: 'vacio',
      filasInvalidas: [],
      mensajesFila: {},
      avisoPorcentaje: null,
      mensaje: null,
      textoGuiaPendiente: null,
      // Campos extra (ver el comentario del inicio del archivo).
      tiposFila: [],
      camposInvalidos: {},
      mensajesCampo: {}
    };

    var evaluadoCent = 0;
    var registradoCent = 0;
    var acumuladaEscalada = 0;
    var calificadas = 0;
    var pendientes = 0;

    // ---------- Clasificación y sumas (Req 4.5 a 4.9, 6.1) ----------
    lista.forEach(function (fila, i) {
      var c = clasificarFila(fila);
      r.tiposFila.push(c.tipo);

      if (c.notaInvalida || c.porcentajeInvalido) {
        r.camposInvalidos[i] = { nota: c.notaInvalida, porcentaje: c.porcentajeInvalido };
      }
      if (c.mensajeNota || c.mensajePorcentaje) {
        r.mensajesCampo[i] = { nota: c.mensajeNota, porcentaje: c.mensajePorcentaje };
        r.mensajesFila[i] = [c.mensajeNota, c.mensajePorcentaje].filter(Boolean).join('. ');
      }

      if (c.tipo === TIPO_INVALIDA) {
        r.filasInvalidas.push(i);
      } else if (c.tipo === TIPO_CALIFICADA) {
        calificadas += 1;
        evaluadoCent += c.porcentajeCent;
        registradoCent += c.porcentajeCent;
        acumuladaEscalada += c.notaCent * c.porcentajeCent;
      } else if (c.tipo === TIPO_PENDIENTE) {
        pendientes += 1;
        registradoCent += c.porcentajeCent;
      }
    });

    var restanteCent = CIEN_POR_CIENTO_CENT - evaluadoCent;
    var hayRegistradas = calificadas + pendientes > 0;

    r.notaAcumulada = acumuladaEscalada / ESCALA_ACUMULADA;
    r.porcentajeEvaluado = evaluadoCent / 100;
    r.porcentajeRegistrado = registradoCent / 100;
    // Siempre 100 − Porcentaje_Evaluado, aunque haya pendientes (Req 5.3, Propiedad 8).
    r.porcentajeRestante = 100 - r.porcentajeEvaluado;

    var textoMinima = f(minima);
    var textoAcumulada = f(CalcNum.truncar2(r.notaAcumulada));
    var textoRegistrado = f(r.porcentajeRegistrado);

    // ---------- 1. Suma excedida (Req 5.5, 8.4) ----------
    // El aviso reemplaza la Nota_Necesaria y su mensaje, por eso mensaje queda en null.
    if (registradoCent > CIEN_POR_CIENTO_CENT) {
      r.estado = 'suma_excedida';
      r.avisoPorcentaje = 'Los porcentajes suman ' + textoRegistrado + ' %: sobran ' +
        f((registradoCent - CIEN_POR_CIENTO_CENT) / 100) + ' %. Revisa tus evaluaciones.';
      return r;
    }

    // Aviso de porcentaje faltante (Req 5.2). Con exactamente 100 % queda en null (Req 5.4).
    if (hayRegistradas && registradoCent < CIEN_POR_CIENTO_CENT) {
      r.avisoPorcentaje = 'Los porcentajes suman ' + textoRegistrado + ' %: faltan ' +
        f((CIEN_POR_CIENTO_CENT - registradoCent) / 100) + ' % por registrar.';
    }

    // ---------- 2. Materia completa (Req 7.4, 7.5) ----------
    if (evaluadoCent === CIEN_POR_CIENTO_CENT) {
      if (r.notaAcumulada >= minima - EPSILON) {
        r.estado = 'completa_aprobada';
        r.mensaje = 'La materia está completa (100,00 % evaluado) y aprobada con ' + textoAcumulada +
          ': alcanzas la nota mínima de ' + textoMinima + '.';
      } else {
        r.estado = 'completa_reprobada';
        r.mensaje = 'La materia está completa (100,00 % evaluado) y reprobada con ' + textoAcumulada +
          ': no alcanzas la nota mínima de ' + textoMinima + '.';
      }
      return r;
    }

    // ---------- 3. Sin evaluaciones calificadas ni pendientes (Req 6.6) ----------
    if (!hayRegistradas) {
      r.estado = 'vacio';
      r.notaNecesariaExacta = minima;
      r.mensaje = 'Aún no registras evaluaciones con un porcentaje válido: necesitas sacar ' + textoMinima +
        ' en el 100,00 % de la materia para aprobar. Agrega cada evaluación con su porcentaje y, ' +
        'si ya la tienes, su nota.';
      return r;
    }

    // ---------- 4. Nota_Necesaria con Porcentaje_Restante > 0 (Req 6.3, 6.4, 6.6) ----------
    // (Nota_Minima − Nota_Acumulada) × 100 / Porcentaje_Restante, en una sola división:
    // (minima × 1e6 − Σ notaCent × porcentajeCent) / (100 × restanteCent).
    var necesaria = (minimaEscalada(minima) - acumuladaEscalada) / (100 * restanteCent);
    var textoRestante = f(r.porcentajeRestante);
    var textoGuia;
    r.notaNecesariaExacta = necesaria;

    if (necesaria <= EPSILON) {
      // Ya aprobó (Req 7.2, 8.2, 8.7).
      r.estado = 'ya_aprobo';
      textoGuia = '0,00';
      r.mensaje = 'Ya aprobaste la materia con ' + textoAcumulada + ': alcanzas la nota mínima de ' +
        textoMinima + ' sin importar lo que saques en el ' + textoRestante + ' % restante.' +
        (pendientes > 0 ? ' En tus evaluaciones pendientes necesitas 0,00.' : '');
    } else if (necesaria > 5 + EPSILON) {
      // No es posible aprobar (Req 7.3, 8.3, 8.7).
      var maxima = CalcNum.truncar2((acumuladaEscalada + NOTA_MAXIMA_CENT * restanteCent) / ESCALA_ACUMULADA);
      r.estado = 'imposible';
      textoGuia = '> 5,00';
      r.mensaje = 'No es posible aprobar con ' + textoMinima + ': necesitarías más de 5,00 en el ' +
        textoRestante + ' % restante. Llevas ' + textoAcumulada + ' y, aunque saques 5,00 en todo lo ' +
        'que falta, tu nota final máxima posible es ' + f(maxima) + '.';
    } else {
      // Puede aprobar (Req 7.1, 8.1). Math.min solo actúa si el ruido dejó el valor apenas
      // por encima de 5 dentro de la tolerancia.
      var textoNecesaria = f(Math.min(CalcNum.redondearArriba2(necesaria), 5));
      r.estado = 'puede_aprobar';
      textoGuia = textoNecesaria;
      r.mensaje = 'Necesitas sacar ' + textoNecesaria + ' en el ' + textoRestante +
        ' % restante para aprobar con ' + textoMinima + '.';
    }

    // El texto guía solo aplica a las Evaluaciones_Pendientes (Req 8.1 a 8.3).
    r.textoGuiaPendiente = pendientes > 0 ? textoGuia : null;
    return r;
  }

  // =======================================================================================
  // Interfaz
  // =======================================================================================

  // Presentación de cada estado (Req 7.6): texto visible y tono de color. Con etiqueta null
  // no se muestra la caja de estado (en 'suma_excedida' el aviso de porcentajes la reemplaza).
  var ESTADOS_UI = {
    puede_aprobar: { etiqueta: 'Puedes aprobar', tono: 'primario' },
    ya_aprobo: { etiqueta: 'Ya aprobaste', tono: 'exito' },
    completa_aprobada: { etiqueta: 'Ya aprobaste', tono: 'exito' },
    imposible: { etiqueta: 'No es posible aprobar', tono: 'error' },
    completa_reprobada: { etiqueta: 'Reprobada', tono: 'error' },
    suma_excedida: { etiqueta: null, tono: 'error' },
    vacio: { etiqueta: 'Sin evaluaciones', tono: 'neutro' }
  };

  // Colores de cada tono. Solo usan variables CSS existentes de styles.css y se aplican en
  // línea porque estas tareas no editan styles.css. Cada caja lleva además data-tono (y la
  // zona de resultados data-estado), así que la tarea 9 puede pasar estas reglas a styles.css.
  var TONOS = {
    primario: { borde: 'var(--color-primario)', fondo: 'var(--color-primario-suave)', texto: 'var(--color-primario)' },
    exito: { borde: 'var(--color-exito)', fondo: 'var(--color-exito-suave)', texto: 'var(--color-exito)' },
    advertencia: { borde: 'var(--color-advertencia)', fondo: 'var(--color-advertencia-suave)', texto: 'var(--color-advertencia)' },
    error: { borde: 'var(--color-error)', fondo: 'var(--color-error-suave)', texto: 'var(--color-error)' },
    neutro: { borde: 'var(--color-borde)', fondo: 'var(--color-fondo)', texto: 'var(--color-texto-suave)' }
  };

  function aplicarTono(elemento, nombreTono, etiqueta) {
    var tono = TONOS[nombreTono] || TONOS.neutro;
    elemento.setAttribute('data-tono', nombreTono);
    elemento.style.setProperty('border-left-color', tono.borde);
    elemento.style.setProperty('background-color', tono.fondo);
    if (etiqueta) {
      etiqueta.style.setProperty('color', tono.texto);
    }
  }

  // Estilos de diseño mínimos, solo con variables CSS (apilado vertical, sin desbordes a 360 px).
  var ESTILOS = {
    apilado: { display: 'grid', gap: 'var(--espacio-m)', 'min-width': '0' },
    apiladoCorto: { display: 'grid', gap: 'var(--espacio-s)', 'min-width': '0' },
    fila: {
      'min-width': '0',
      margin: '0',
      padding: 'var(--espacio-s) var(--espacio-m) var(--espacio-m)',
      border: 'var(--ancho-borde) solid var(--color-borde)',
      'border-radius': 'var(--radio)'
    },
    tituloFila: { padding: '0 var(--espacio-xs)', 'font-weight': '600' },
    acciones: { display: 'flex', 'flex-wrap': 'wrap', gap: 'var(--espacio-s)' },
    caja: {
      margin: '0',
      padding: 'var(--espacio-s) var(--espacio-m)',
      // Propiedades largas: un atajo con var() se rompe al cambiar después border-left-color.
      'border-left-width': '4px',
      'border-left-style': 'solid',
      'border-left-color': 'var(--color-borde)',
      'border-radius': 'var(--radio)'
    },
    sinMargen: { margin: '0' }
  };

  var ui = null;            // Referencias del DOM; null mientras no se llame iniciar().
  var filasUi = [];         // Una entrada por fila de evaluación, en el orden de la pantalla.
  var avisarCambio = null;  // onCambioEstado recibido de App.
  var contadorIds = 0;      // Para ids únicos de los campos de cada fila.

  function aplicarEstilos(elemento, estilos) {
    Object.keys(estilos).forEach(function (propiedad) {
      elemento.style.setProperty(propiedad, estilos[propiedad]);
    });
    return elemento;
  }

  // Crea un elemento con atributos y texto. El texto siempre va por textContent.
  function crear(etiqueta, atributos, texto) {
    var elemento = document.createElement(etiqueta);
    if (atributos) {
      Object.keys(atributos).forEach(function (nombre) {
        elemento.setAttribute(nombre, atributos[nombre]);
      });
    }
    if (texto !== undefined) {
      elemento.textContent = texto;
    }
    return elemento;
  }

  // Campo con <label for> visible. Los numéricos llevan inputmode="decimal" (Req 3.1) y un
  // mensaje de error enlazado con aria-describedby.
  function crearCampo(id, textoEtiqueta, esNumerico) {
    var contenedor = crear('div', { 'class': 'campo' });
    var entrada = crear('input', {
      'class': 'campo__entrada',
      type: 'text',
      id: id,
      autocomplete: 'off'
    });
    contenedor.appendChild(crear('label', { 'class': 'campo__etiqueta', 'for': id }, textoEtiqueta));
    contenedor.appendChild(entrada);

    var error = null;
    if (esNumerico) {
      entrada.setAttribute('inputmode', 'decimal');
      entrada.setAttribute('spellcheck', 'false');
      error = crear('p', { 'class': 'mensaje-error', id: id + '-error', 'aria-live': 'polite' });
      entrada.setAttribute('aria-describedby', error.id);
      contenedor.appendChild(error);
    }
    return { contenedor: contenedor, entrada: entrada, error: error };
  }

  function textoGuardado(valor) {
    return typeof valor === 'string' ? valor : '';
  }

  // Cambia el texto solo si es distinto, para no repetir anuncios de las regiones aria-live.
  function ponerTexto(elemento, texto) {
    if (elemento.textContent !== texto) {
      elemento.textContent = texto;
    }
  }

  function construirInterfaz(panel) {
    var raiz = aplicarEstilos(crear('div', { 'class': 'materia' }), ESTILOS.apilado);

    // Encabezado e instrucciones.
    var encabezado = crear('div');
    encabezado.appendChild(crear('h2', { 'class': 'tarjeta__titulo', id: 'materia-titulo' },
      '¿Cuánto necesitas para aprobar?'));
    encabezado.appendChild(crear('p', { 'class': 'campo__ayuda' },
      'Escribe la nota y el porcentaje de cada evaluación calificada. En las evaluaciones pendientes ' +
      'escribe solo el porcentaje y deja la nota vacía: ahí verás en gris la nota que necesitas.'));
    raiz.appendChild(encabezado);

    // Nombre de la materia (Req 4.1).
    var nombre = crearCampo('materia-nombre', 'Nombre de la materia (opcional)', false);
    raiz.appendChild(nombre.contenedor);

    // Lista de evaluaciones y botones (Req 4.2, 4.10).
    var seccionEvaluaciones = aplicarEstilos(
      crear('section', { 'class': 'materia__evaluaciones', 'aria-labelledby': 'materia-evaluaciones-titulo' }),
      ESTILOS.apiladoCorto);
    seccionEvaluaciones.appendChild(aplicarEstilos(
      crear('h3', { 'class': 'tarjeta__titulo', id: 'materia-evaluaciones-titulo' }, 'Evaluaciones'),
      ESTILOS.sinMargen));
    var lista = aplicarEstilos(crear('div', { 'class': 'materia__lista' }), ESTILOS.apiladoCorto);
    seccionEvaluaciones.appendChild(lista);
    var sinFilas = crear('p', { 'class': 'campo__ayuda materia__sin-filas' },
      'No hay evaluaciones. Pulsa "Agregar evaluación" para registrar la primera.');
    seccionEvaluaciones.appendChild(sinFilas);

    var acciones = aplicarEstilos(crear('div', { 'class': 'materia__acciones' }), ESTILOS.acciones);
    var agregar = crear('button', { type: 'button', 'class': 'boton', 'data-accion': 'agregar' },
      'Agregar evaluación');
    var limpiar = crear('button', { type: 'button', 'class': 'boton boton--secundario', 'data-accion': 'limpiar' },
      'Limpiar materia');
    acciones.appendChild(agregar);
    acciones.appendChild(limpiar);
    seccionEvaluaciones.appendChild(acciones);
    raiz.appendChild(seccionEvaluaciones);

    // Resultados (Req 5.1, 6.2, 7).
    var resultados = aplicarEstilos(
      crear('section', {
        'class': 'materia__resultados',
        'aria-labelledby': 'materia-resultado-titulo',
        'data-estado': 'vacio'
      }),
      ESTILOS.apiladoCorto);
    resultados.appendChild(aplicarEstilos(
      crear('h3', { 'class': 'tarjeta__titulo', id: 'materia-resultado-titulo' }, 'Resultado'),
      ESTILOS.sinMargen));

    function crearDato(texto) {
      var dato = crear('div', { 'class': 'materia__dato' });
      var valor = crear('strong', null, '');
      dato.appendChild(crear('span', null, texto + ' '));
      dato.appendChild(valor);
      resultados.appendChild(dato);
      return valor;
    }
    var acumulada = crearDato('Nota acumulada:');
    var evaluado = crearDato('Porcentaje evaluado:');
    var registrado = crearDato('Porcentaje registrado:');

    var zonaMensaje = aplicarEstilos(crear('div', { 'class': 'materia__mensajes', 'aria-live': 'polite' }),
      ESTILOS.apiladoCorto);
    var aviso = aplicarEstilos(crear('p', { 'class': 'aviso materia__aviso' }), ESTILOS.sinMargen);
    aviso.hidden = true;
    var caja = aplicarEstilos(crear('div', { 'class': 'materia__estado' }), ESTILOS.caja);
    var etiqueta = crear('strong', { 'class': 'materia__etiqueta' });
    var lineaEtiqueta = aplicarEstilos(crear('p'), ESTILOS.sinMargen);
    lineaEtiqueta.appendChild(etiqueta);
    var mensaje = aplicarEstilos(crear('p', { 'class': 'materia__mensaje' }), ESTILOS.sinMargen);
    caja.appendChild(lineaEtiqueta);
    caja.appendChild(mensaje);
    zonaMensaje.appendChild(aviso);
    zonaMensaje.appendChild(caja);
    resultados.appendChild(zonaMensaje);
    raiz.appendChild(resultados);

    panel.textContent = '';
    panel.appendChild(raiz);

    return {
      panel: panel,
      nombre: nombre.entrada,
      lista: lista,
      sinFilas: sinFilas,
      agregar: agregar,
      limpiar: limpiar,
      resultados: resultados,
      acumulada: acumulada,
      evaluado: evaluado,
      registrado: registrado,
      aviso: aviso,
      caja: caja,
      etiqueta: etiqueta,
      mensaje: mensaje
    };
  }

  // Crea una fila con nombre, nota, porcentaje y botón "Eliminar" (Req 4.2, 12.5).
  function crearFila(datos) {
    contadorIds += 1;
    var base = 'materia-evaluacion-' + contadorIds;
    var grupo = aplicarEstilos(crear('fieldset', { 'class': 'materia__evaluacion' }), ESTILOS.fila);
    var titulo = aplicarEstilos(crear('legend', { 'class': 'materia__evaluacion-titulo' }), ESTILOS.tituloFila);
    var campos = aplicarEstilos(crear('div', { 'class': 'materia__campos' }), ESTILOS.apiladoCorto);
    var nombre = crearCampo(base + '-nombre', 'Nombre de la evaluación (opcional)', false);
    var nota = crearCampo(base + '-nota', 'Nota (0,0 a 5,0)', true);
    var porcentaje = crearCampo(base + '-porcentaje', 'Porcentaje (%)', true);
    var eliminar = crear('button', { type: 'button', 'class': 'boton boton--eliminar', 'data-accion': 'eliminar' },
      'Eliminar');

    nombre.entrada.value = textoGuardado(datos.nombre);
    nota.entrada.value = textoGuardado(datos.nota);
    porcentaje.entrada.value = textoGuardado(datos.porcentaje);

    campos.appendChild(nombre.contenedor);
    campos.appendChild(nota.contenedor);
    campos.appendChild(porcentaje.contenedor);
    var lineaEliminar = crear('div');
    lineaEliminar.appendChild(eliminar);
    campos.appendChild(lineaEliminar);
    grupo.appendChild(titulo);
    grupo.appendChild(campos);

    return {
      raiz: grupo,
      titulo: titulo,
      nombre: nombre.entrada,
      nota: nota.entrada,
      notaError: nota.error,
      porcentaje: porcentaje.entrada,
      porcentajeError: porcentaje.error,
      eliminar: eliminar
    };
  }

  function agregarFila(datos) {
    var fila = crearFila(esObjeto(datos) ? datos : {});
    filasUi.push(fila);
    ui.lista.appendChild(fila.raiz);
    return fila;
  }

  // Numera las filas y el nombre accesible de "Eliminar", que contiene el texto visible.
  function renumerar() {
    filasUi.forEach(function (fila, i) {
      var numero = i + 1;
      ponerTexto(fila.titulo, 'Evaluación ' + numero);
      fila.eliminar.setAttribute('aria-label', 'Eliminar evaluación ' + numero);
    });
    ui.sinFilas.hidden = filasUi.length > 0;
  }

  function notificarCambio() {
    if (typeof avisarCambio === 'function') {
      avisarCambio();
    } else {
      recalcular();
    }
  }

  // ---------- Acciones del usuario (Req 4.2, 4.3, 4.4, 4.10) ----------

  function alAgregar() {
    var fila = agregarFila({});
    renumerar();
    fila.nombre.focus();
    notificarCambio();
  }

  function alEliminar(boton) {
    var indice = -1;
    for (var i = 0; i < filasUi.length; i++) {
      if (filasUi[i].eliminar === boton) {
        indice = i;
        break;
      }
    }
    if (indice < 0) {
      return;
    }
    var fila = filasUi.splice(indice, 1)[0];
    fila.raiz.parentNode.removeChild(fila.raiz);
    renumerar();
    // El foco pasa a la fila siguiente, a la anterior o al botón "Agregar evaluación".
    var destino = filasUi[indice] || filasUi[indice - 1];
    (destino ? destino.nombre : ui.agregar).focus();
    notificarCambio();
  }

  function alLimpiar() {
    ui.nombre.value = '';
    filasUi.forEach(function (fila) {
      fila.raiz.parentNode.removeChild(fila.raiz);
    });
    filasUi = [];
    renumerar();
    notificarCambio();
  }

  // Delegación de eventos en el panel.
  function alEscribir(evento) {
    var objetivo = evento.target;
    if (ui && objetivo && objetivo.tagName === 'INPUT' && ui.panel.contains(objetivo)) {
      notificarCambio();
    }
  }

  function alPulsar(evento) {
    var objetivo = evento.target;
    var boton = objetivo && typeof objetivo.closest === 'function' ? objetivo.closest('button[data-accion]') : null;
    if (!ui || !boton || !ui.panel.contains(boton)) {
      return;
    }
    var accion = boton.getAttribute('data-accion');
    if (accion === 'agregar') {
      alAgregar();
    } else if (accion === 'eliminar') {
      alEliminar(boton);
    } else if (accion === 'limpiar') {
      alLimpiar();
    }
  }

  function desconectar() {
    ui.panel.removeEventListener('input', alEscribir);
    ui.panel.removeEventListener('click', alPulsar);
    ui.panel.textContent = '';
    ui = null;
    filasUi = [];
  }

  // ---------- Contrato con App ----------

  function iniciar(panel, estadoGuardado, onCambioEstado) {
    if (!panel || typeof panel.appendChild !== 'function') {
      return;
    }
    if (ui) {
      desconectar();
    }
    avisarCambio = typeof onCambioEstado === 'function' ? onCambioEstado : null;
    ui = construirInterfaz(panel);

    // Primera vez: una fila vacía. Con datos guardados: exactamente sus filas, aunque sean cero.
    var datos = esObjeto(estadoGuardado) ? estadoGuardado : null;
    var evaluaciones = [{}];
    if (datos) {
      ui.nombre.value = textoGuardado(datos.nombre);
      evaluaciones = Array.isArray(datos.evaluaciones) ? datos.evaluaciones : [];
    }
    evaluaciones.forEach(agregarFila);
    renumerar();

    panel.addEventListener('input', alEscribir);
    panel.addEventListener('click', alPulsar);
  }

  function obtenerEstado() {
    if (!ui) {
      return null;
    }
    return {
      nombre: ui.nombre.value,
      evaluaciones: filasUi.map(function (fila) {
        return { nombre: fila.nombre.value, nota: fila.nota.value, porcentaje: fila.porcentaje.value };
      })
    };
  }

  function leerNotaMinima() {
    var app = global.App;
    var valor = app && typeof app.getNotaMinima === 'function' ? app.getNotaMinima() : NaN;
    return esNumeroFinito(valor) ? valor : NOTA_MINIMA_POR_DEFECTO;
  }

  // Marca o desmarca un campo numérico y su mensaje (Req 4.6, 4.7, 4.8).
  function marcarCampo(entrada, error, invalido, mensaje) {
    entrada.classList.toggle('invalido', invalido);
    if (invalido) {
      entrada.setAttribute('aria-invalid', 'true');
    } else {
      entrada.removeAttribute('aria-invalid');
    }
    ponerTexto(error, mensaje || '');
  }

  function pintar(r) {
    var CalcNum = global.CalcNum;

    // Campos inválidos y texto guía gris en las pendientes (Req 4.6 a 4.8, 8.1 a 8.6).
    filasUi.forEach(function (fila, i) {
      var invalidos = r.camposInvalidos[i] || {};
      var mensajes = r.mensajesCampo[i] || {};
      marcarCampo(fila.nota, fila.notaError, invalidos.nota === true, mensajes.nota);
      marcarCampo(fila.porcentaje, fila.porcentajeError, invalidos.porcentaje === true, mensajes.porcentaje);

      var guia = r.tiposFila[i] === TIPO_PENDIENTE ? r.textoGuiaPendiente : null;
      if (guia) {
        fila.nota.setAttribute('placeholder', guia);
      } else {
        fila.nota.removeAttribute('placeholder');
      }
    });

    // Valores (Req 5.1, 6.2).
    ponerTexto(ui.acumulada, CalcNum.formatear(CalcNum.truncar2(r.notaAcumulada)));
    ponerTexto(ui.evaluado, CalcNum.formatear(r.porcentajeEvaluado) + ' %');
    ponerTexto(ui.registrado, CalcNum.formatear(r.porcentajeRegistrado) + ' %');

    var presentacion = ESTADOS_UI[r.estado] || ESTADOS_UI.vacio;
    ui.resultados.setAttribute('data-estado', r.estado);

    // Aviso de porcentajes (Req 5.2, 5.4, 5.5): advertencia si faltan, error si sobran.
    if (r.avisoPorcentaje) {
      ponerTexto(ui.aviso, r.avisoPorcentaje);
      aplicarTono(ui.aviso, r.estado === 'suma_excedida' ? 'error' : 'advertencia');
      ui.aviso.hidden = false;
    } else {
      ui.aviso.hidden = true;
      ponerTexto(ui.aviso, '');
    }

    // Estado con texto y color, y Mensaje_Explicativo (Req 7, 8.7).
    if (presentacion.etiqueta && r.mensaje) {
      ponerTexto(ui.etiqueta, presentacion.etiqueta);
      ponerTexto(ui.mensaje, r.mensaje);
      aplicarTono(ui.caja, presentacion.tono, ui.etiqueta);
      ui.caja.hidden = false;
    } else {
      ui.caja.hidden = true;
      ponerTexto(ui.etiqueta, '');
      ponerTexto(ui.mensaje, '');
    }
  }

  // Calcula y pinta con la Nota_Minima compartida. Antes de iniciar() no hace nada.
  function recalcular() {
    if (!ui) {
      return;
    }
    var filas = filasUi.map(function (fila) {
      return { nombre: fila.nombre.value, notaTexto: fila.nota.value, porcentajeTexto: fila.porcentaje.value };
    });
    pintar(calcular(filas, leerNotaMinima()));
  }

  global.CalcMateria = {
    calcular: calcular,
    iniciar: iniciar,
    obtenerEstado: obtenerEstado,
    recalcular: recalcular
  };
})(window);
