/*
 * js/promedio.js — Calculadora de Notas Universitaria (Desarrollador B)
 *
 * Cálculos e interfaz de la pestaña "Promedio general". Publica un solo objeto global:
 * window.CalcPromedio = { calcular, iniciar, obtenerEstado, recalcular }.
 *
 * Se carga con <script defer> después de js/materia.js y usa CalcNum y App desde el ámbito
 * global. No depende de CalcMateria. No usa import/export ni type="module".
 *
 * ---------------------------------------------------------------------------------------
 * Lógica pura: CalcPromedio.calcular(filas, notaMinima) -> ResultadoPromedio
 * ---------------------------------------------------------------------------------------
 * filas: [{ nombre, notaTexto, creditosTexto }] con los textos tal como los escribió el
 * usuario. No toca el DOM. Devuelve los campos de design.md:
 *   promedioPonderado, totalCreditos, estado, filasInvalidas, mensajesFila, mensaje
 * y estos campos extra, que usa la interfaz para marcar cada campo por separado:
 *   tiposFila:       arreglo por índice de fila: 'valida' | 'invalida' | 'ignorada'.
 *   camposInvalidos: { indice: { nota: bool, creditos: bool } } solo para las filas con algún
 *                    campo inválido (Req 9.5, 9.6).
 *   mensajesCampo:   { indice: { nota: texto | null, creditos: texto | null } } solo para las
 *                    filas con algún mensaje. mensajesFila[indice] une esos mismos textos.
 *
 * Clasificación de cada fila, después de quitar los espacios del inicio y del final:
 *   - Nota y créditos vacíos: 'ignorada', sin mensajes.
 *   - Nota escrita e inválida, créditos escritos e inválidos, o ambos: 'invalida'. Se marca
 *     cada campo inválido con su mensaje (Req 9.5, 9.6).
 *   - Nota válida y créditos vacíos: 'invalida'. Los créditos se marcan con el mensaje del
 *     Req 9.6, porque un campo vacío no es un número entero entre 1 y 15.
 *   - Créditos válidos y nota vacía: 'invalida'. Se pide la nota sin marcar el campo.
 *   - Nota y créditos válidos: 'valida' (Materia_Cursada válida).
 * Las filas 'invalida' se excluyen del cálculo y su índice va en filasInvalidas.
 *
 * El Promedio_Ponderado se calcula con enteros, Σ(notaCent × créditos) / (100 × Σ créditos),
 * para que la única fuente de ruido del punto flotante sea esa división final. El estado
 * compara el promedio exacto (sin truncar) con la Nota_Minima, con una tolerancia de 1e-9.
 *
 * ---------------------------------------------------------------------------------------
 * Interfaz (contrato con App, documentado al inicio de js/app.js)
 * ---------------------------------------------------------------------------------------
 *   iniciar(panel, estadoGuardado | null, onCambioEstado): construye la pestaña en panel.
 *   obtenerEstado(): { materias: [{ nombre, nota, creditos }] } con strings, o null si
 *                    todavía no se llamó iniciar().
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

  // Margen para comparar el promedio con la Nota_Minima sin que el ruido cambie el estado.
  var EPSILON = 1e-9;
  var NOTA_MINIMA_POR_DEFECTO = 3;
  var CREDITOS_MINIMOS = 1;
  var CREDITOS_MAXIMOS = 15;

  var MENSAJE_NOTA_INVALIDA = 'La nota debe estar entre 0,0 y 5,0';
  var MENSAJE_CREDITOS_INVALIDOS = 'Los créditos deben ser un número entero entre 1 y 15';
  var MENSAJE_FALTA_NOTA = 'Escribe la nota de esta materia';
  var MENSAJE_VACIO = 'Agrega al menos una materia con nota y créditos para calcular tu promedio.';

  var TIPO_VALIDA = 'valida';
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

  // Devuelve la Nota si el texto es válido; si no, null (Req 9.5).
  function leerNota(texto) {
    var CalcNum = global.CalcNum;
    var resultado = CalcNum.parse(texto);
    return resultado.ok && CalcNum.esNotaValida(resultado.valor) ? resultado.valor : null;
  }

  // Devuelve los Creditos si el texto es un entero entre 1 y 15; si no, null (Req 9.6).
  function leerCreditos(texto) {
    var resultado = global.CalcNum.parseEntero(texto);
    var valido = resultado.ok && resultado.valor >= CREDITOS_MINIMOS && resultado.valor <= CREDITOS_MAXIMOS;
    return valido ? resultado.valor : null;
  }

  // Clasifica una fila según el comentario del inicio del archivo.
  function clasificarFila(fila) {
    var datos = esObjeto(fila) ? fila : {};
    var notaTexto = textoLimpio(datos.notaTexto);
    var creditosTexto = textoLimpio(datos.creditosTexto);
    var c = {
      tipo: TIPO_IGNORADA,
      notaCent: 0,
      creditos: 0,
      notaInvalida: false,
      creditosInvalidos: false,
      mensajeNota: null,
      mensajeCreditos: null
    };

    if (notaTexto === '' && creditosTexto === '') {
      return c;
    }

    var nota = notaTexto === '' ? null : leerNota(notaTexto);
    var creditos = creditosTexto === '' ? null : leerCreditos(creditosTexto);

    if (notaTexto !== '' && nota === null) {
      c.notaInvalida = true;
      c.mensajeNota = MENSAJE_NOTA_INVALIDA;
    }
    if (creditosTexto !== '' && creditos === null) {
      c.creditosInvalidos = true;
      c.mensajeCreditos = MENSAJE_CREDITOS_INVALIDOS;
    }
    if (c.notaInvalida || c.creditosInvalidos) {
      c.tipo = TIPO_INVALIDA;
      return c;
    }

    // Nota válida y créditos vacíos: vacío no es un entero entre 1 y 15 (Req 9.6).
    if (creditos === null) {
      c.tipo = TIPO_INVALIDA;
      c.creditosInvalidos = true;
      c.mensajeCreditos = MENSAJE_CREDITOS_INVALIDOS;
      return c;
    }

    // Créditos válidos y nota vacía: fila a medio llenar; se pide la nota sin marcarla.
    if (nota === null) {
      c.tipo = TIPO_INVALIDA;
      c.mensajeNota = MENSAJE_FALTA_NOTA;
      return c;
    }

    c.tipo = TIPO_VALIDA;
    c.notaCent = Math.round(nota * 100);
    c.creditos = creditos;
    return c;
  }

  function textoCreditos(total) {
    return total + (total === 1 ? ' crédito' : ' créditos');
  }

  function calcular(filas, notaMinima) {
    var CalcNum = global.CalcNum;
    var f = CalcNum.formatear;
    var lista = Array.isArray(filas) ? filas : [];
    var minima = esNumeroFinito(notaMinima) ? notaMinima : NOTA_MINIMA_POR_DEFECTO;

    var r = {
      promedioPonderado: null,
      totalCreditos: 0,
      estado: 'vacio',
      filasInvalidas: [],
      mensajesFila: {},
      mensaje: MENSAJE_VACIO,
      // Campos extra (ver el comentario del inicio del archivo).
      tiposFila: [],
      camposInvalidos: {},
      mensajesCampo: {}
    };

    var sumaPonderadaCent = 0; // Σ(notaCent × créditos)
    var totalCreditos = 0;

    // ---------- Clasificación y sumas (Req 9.5, 9.6, 10.1) ----------
    lista.forEach(function (fila, i) {
      var c = clasificarFila(fila);
      r.tiposFila.push(c.tipo);

      if (c.notaInvalida || c.creditosInvalidos) {
        r.camposInvalidos[i] = { nota: c.notaInvalida, creditos: c.creditosInvalidos };
      }
      if (c.mensajeNota || c.mensajeCreditos) {
        r.mensajesCampo[i] = { nota: c.mensajeNota, creditos: c.mensajeCreditos };
        r.mensajesFila[i] = [c.mensajeNota, c.mensajeCreditos].filter(Boolean).join('. ');
      }

      if (c.tipo === TIPO_INVALIDA) {
        r.filasInvalidas.push(i);
      } else if (c.tipo === TIPO_VALIDA) {
        sumaPonderadaCent += c.notaCent * c.creditos;
        totalCreditos += c.creditos;
      }
    });

    // ---------- Sin Materias_Cursadas válidas (Req 10.6) ----------
    if (totalCreditos === 0) {
      return r;
    }

    // ---------- Promedio_Ponderado y Mensaje_Explicativo (Req 10.1 a 10.5) ----------
    r.totalCreditos = totalCreditos;
    r.promedioPonderado = sumaPonderadaCent / (100 * totalCreditos);

    var textoMinima = f(minima);
    var diferencia = r.promedioPonderado - minima;
    var frase;
    if (diferencia > EPSILON) {
      r.estado = 'encima';
      frase = 'Tu promedio está por encima de la nota mínima de ' + textoMinima + '.';
    } else if (diferencia >= -EPSILON) {
      // Igual a la Nota_Minima: cuenta como por encima (Req 10.4).
      r.estado = 'encima';
      frase = 'Tu promedio es igual a la nota mínima de ' + textoMinima +
        ', así que cuenta como por encima de la nota mínima.';
    } else {
      r.estado = 'debajo';
      frase = 'Tu promedio está por debajo de la nota mínima de ' + textoMinima + '.';
    }

    r.mensaje = 'Tu promedio ponderado es ' + f(CalcNum.truncar2(r.promedioPonderado)) + ' con ' +
      textoCreditos(totalCreditos) + '. ' + frase;
    return r;
  }

  // =======================================================================================
  // Interfaz
  // =======================================================================================

  // Presentación de cada estado (Req 10.4, 10.5): texto visible y tono de color.
  var ESTADOS_UI = {
    encima: { etiqueta: 'Por encima de la nota mínima', tono: 'exito' },
    debajo: { etiqueta: 'Por debajo de la nota mínima', tono: 'error' },
    vacio: { etiqueta: 'Sin materias', tono: 'neutro' }
  };

  // Colores de cada tono, con los mismos nombres que js/materia.js. Solo usan variables CSS
  // existentes de styles.css y se aplican en línea porque estas tareas no editan styles.css.
  // Cada caja lleva además data-tono (y la zona de resultados data-estado), así que la
  // tarea 9 puede pasar estas reglas a styles.css.
  var TONOS = {
    exito: { borde: 'var(--color-exito)', fondo: 'var(--color-exito-suave)', texto: 'var(--color-exito)' },
    error: { borde: 'var(--color-error)', fondo: 'var(--color-error-suave)', texto: 'var(--color-error)' },
    neutro: { borde: 'var(--color-borde)', fondo: 'var(--color-fondo)', texto: 'var(--color-texto-suave)' }
  };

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
      // Propiedades largas: el atajo border-left con var() deja vacíos el ancho y el estilo
      // al cambiar después border-left-color.
      'border-left-width': '4px',
      'border-left-style': 'solid',
      'border-left-color': 'var(--color-borde)',
      'border-radius': 'var(--radio)'
    },
    sinMargen: { margin: '0' }
  };

  var SIN_PROMEDIO = '—';

  var ui = null;            // Referencias del DOM; null mientras no se llame iniciar().
  var filasUi = [];         // Una entrada por Materia_Cursada, en el orden de la pantalla.
  var avisarCambio = null;  // onCambioEstado recibido de App.
  var contadorIds = 0;      // Para ids únicos de los campos de cada fila.

  function aplicarEstilos(elemento, estilos) {
    Object.keys(estilos).forEach(function (propiedad) {
      elemento.style.setProperty(propiedad, estilos[propiedad]);
    });
    return elemento;
  }

  function aplicarTono(elemento, nombreTono, etiqueta) {
    var tono = TONOS[nombreTono] || TONOS.neutro;
    elemento.setAttribute('data-tono', TONOS[nombreTono] ? nombreTono : 'neutro');
    elemento.style.setProperty('border-left-color', tono.borde);
    elemento.style.setProperty('background-color', tono.fondo);
    if (etiqueta) {
      etiqueta.style.setProperty('color', tono.texto);
    }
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

  // Campo con <label for> visible (Req 12.5). Si se indica modoTeclado ('decimal' o
  // 'numeric'), es un campo numérico: lleva inputmode (Req 9.4) y un mensaje de error
  // enlazado con aria-describedby.
  function crearCampo(id, textoEtiqueta, modoTeclado) {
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
    if (modoTeclado) {
      entrada.setAttribute('inputmode', modoTeclado);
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
    var raiz = aplicarEstilos(crear('div', { 'class': 'promedio' }), ESTILOS.apilado);

    // Encabezado e instrucciones.
    var encabezado = crear('div');
    encabezado.appendChild(crear('h2', { 'class': 'tarjeta__titulo', id: 'promedio-titulo' },
      '¿Cuál es tu promedio del semestre?'));
    encabezado.appendChild(crear('p', { 'class': 'campo__ayuda' },
      'Escribe la nota final y los créditos de cada materia. Las materias con más créditos pesan más ' +
      'en el promedio ponderado.'));
    raiz.appendChild(encabezado);

    // Lista de materias y botones (Req 9.1, 9.7).
    var seccionMaterias = aplicarEstilos(
      crear('section', { 'class': 'promedio__materias', 'aria-labelledby': 'promedio-materias-titulo' }),
      ESTILOS.apiladoCorto);
    seccionMaterias.appendChild(aplicarEstilos(
      crear('h3', { 'class': 'tarjeta__titulo', id: 'promedio-materias-titulo' }, 'Materias'),
      ESTILOS.sinMargen));
    var lista = aplicarEstilos(crear('div', { 'class': 'promedio__lista' }), ESTILOS.apiladoCorto);
    seccionMaterias.appendChild(lista);
    var sinFilas = crear('p', { 'class': 'campo__ayuda promedio__sin-filas' },
      'No hay materias. Pulsa "Agregar materia" para registrar la primera.');
    seccionMaterias.appendChild(sinFilas);

    var acciones = aplicarEstilos(crear('div', { 'class': 'promedio__acciones' }), ESTILOS.acciones);
    var agregar = crear('button', { type: 'button', 'class': 'boton', 'data-accion': 'agregar' },
      'Agregar materia');
    var limpiar = crear('button', { type: 'button', 'class': 'boton boton--secundario', 'data-accion': 'limpiar' },
      'Limpiar materias');
    acciones.appendChild(agregar);
    acciones.appendChild(limpiar);
    seccionMaterias.appendChild(acciones);
    raiz.appendChild(seccionMaterias);

    // Resultados (Req 10.2 a 10.6).
    var resultados = aplicarEstilos(
      crear('section', {
        'class': 'promedio__resultados',
        'aria-labelledby': 'promedio-resultado-titulo',
        'data-estado': 'vacio'
      }),
      ESTILOS.apiladoCorto);
    resultados.appendChild(aplicarEstilos(
      crear('h3', { 'class': 'tarjeta__titulo', id: 'promedio-resultado-titulo' }, 'Resultado'),
      ESTILOS.sinMargen));

    function crearDato(texto) {
      var dato = crear('div', { 'class': 'promedio__dato' });
      var valor = crear('strong', null, '');
      dato.appendChild(crear('span', null, texto + ' '));
      dato.appendChild(valor);
      resultados.appendChild(dato);
      return valor;
    }
    var promedio = crearDato('Promedio ponderado:');
    var creditos = crearDato('Total de créditos:');

    var zonaMensaje = aplicarEstilos(crear('div', { 'class': 'promedio__mensajes', 'aria-live': 'polite' }),
      ESTILOS.apiladoCorto);
    var caja = aplicarEstilos(crear('div', { 'class': 'promedio__estado' }), ESTILOS.caja);
    var etiqueta = crear('strong', { 'class': 'promedio__etiqueta' });
    var lineaEtiqueta = aplicarEstilos(crear('p'), ESTILOS.sinMargen);
    lineaEtiqueta.appendChild(etiqueta);
    var mensaje = aplicarEstilos(crear('p', { 'class': 'promedio__mensaje' }), ESTILOS.sinMargen);
    caja.appendChild(lineaEtiqueta);
    caja.appendChild(mensaje);
    zonaMensaje.appendChild(caja);
    resultados.appendChild(zonaMensaje);
    raiz.appendChild(resultados);

    panel.textContent = '';
    panel.appendChild(raiz);

    return {
      panel: panel,
      lista: lista,
      sinFilas: sinFilas,
      agregar: agregar,
      limpiar: limpiar,
      resultados: resultados,
      promedio: promedio,
      creditos: creditos,
      caja: caja,
      etiqueta: etiqueta,
      mensaje: mensaje
    };
  }

  // Crea una fila con nombre, nota, créditos y botón "Eliminar" (Req 9.1, 9.4, 12.5).
  function crearFila(datos) {
    contadorIds += 1;
    var base = 'promedio-m' + contadorIds;
    var grupo = aplicarEstilos(crear('fieldset', { 'class': 'promedio__materia' }), ESTILOS.fila);
    var titulo = aplicarEstilos(crear('legend', { 'class': 'promedio__materia-titulo' }), ESTILOS.tituloFila);
    var campos = aplicarEstilos(crear('div', { 'class': 'promedio__campos' }), ESTILOS.apiladoCorto);
    var nombre = crearCampo(base + '-nombre', 'Nombre de la materia (opcional)', null);
    var nota = crearCampo(base + '-nota', 'Nota final (0,0 a 5,0)', 'decimal');
    var creditos = crearCampo(base + '-creditos', 'Créditos (1 a 15)', 'numeric');
    var eliminar = crear('button', { type: 'button', 'class': 'boton boton--eliminar', 'data-accion': 'eliminar' },
      'Eliminar');

    nombre.entrada.value = textoGuardado(datos.nombre);
    nota.entrada.value = textoGuardado(datos.nota);
    creditos.entrada.value = textoGuardado(datos.creditos);

    campos.appendChild(nombre.contenedor);
    campos.appendChild(nota.contenedor);
    campos.appendChild(creditos.contenedor);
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
      creditos: creditos.entrada,
      creditosError: creditos.error,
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
      ponerTexto(fila.titulo, 'Materia ' + numero);
      fila.eliminar.setAttribute('aria-label', 'Eliminar materia ' + numero);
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

  // ---------- Acciones del usuario (Req 9.1, 9.2, 9.3, 9.7) ----------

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
    // El foco pasa a la fila siguiente, a la anterior o al botón "Agregar materia".
    var destino = filasUi[indice] || filasUi[indice - 1];
    (destino ? destino.nombre : ui.agregar).focus();
    notificarCambio();
  }

  function alLimpiar() {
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
    var materias = [{}];
    if (datos) {
      materias = Array.isArray(datos.materias) ? datos.materias : [];
    }
    materias.forEach(function (materia) {
      agregarFila(materia);
    });
    renumerar();

    panel.addEventListener('input', alEscribir);
    panel.addEventListener('click', alPulsar);
  }

  function obtenerEstado() {
    if (!ui) {
      return null;
    }
    return {
      materias: filasUi.map(function (fila) {
        return { nombre: fila.nombre.value, nota: fila.nota.value, creditos: fila.creditos.value };
      })
    };
  }

  function leerNotaMinima() {
    var app = global.App;
    var valor = app && typeof app.getNotaMinima === 'function' ? app.getNotaMinima() : NaN;
    return esNumeroFinito(valor) ? valor : NOTA_MINIMA_POR_DEFECTO;
  }

  // Marca o desmarca un campo numérico y pone su mensaje (Req 9.5, 9.6).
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

    // Campos inválidos y mensajes de cada fila.
    filasUi.forEach(function (fila, i) {
      var invalidos = r.camposInvalidos[i] || {};
      var mensajes = r.mensajesCampo[i] || {};
      marcarCampo(fila.nota, fila.notaError, invalidos.nota === true, mensajes.nota);
      marcarCampo(fila.creditos, fila.creditosError, invalidos.creditos === true, mensajes.creditos);
    });

    // Valores (Req 10.2, 10.6): sin Materias_Cursadas válidas no se muestra ningún promedio.
    ponerTexto(ui.promedio, r.promedioPonderado === null
      ? SIN_PROMEDIO
      : CalcNum.formatear(CalcNum.truncar2(r.promedioPonderado)));
    ponerTexto(ui.creditos, String(r.totalCreditos));

    // Estado con texto y color, y Mensaje_Explicativo (Req 10.3 a 10.6).
    var presentacion = ESTADOS_UI[r.estado] || ESTADOS_UI.vacio;
    ui.resultados.setAttribute('data-estado', ESTADOS_UI[r.estado] ? r.estado : 'vacio');
    ponerTexto(ui.etiqueta, presentacion.etiqueta);
    ponerTexto(ui.mensaje, r.mensaje || '');
    aplicarTono(ui.caja, presentacion.tono, ui.etiqueta);
  }

  // Calcula y pinta con la Nota_Minima compartida. Antes de iniciar() no hace nada.
  function recalcular() {
    if (!ui) {
      return;
    }
    var filas = filasUi.map(function (fila) {
      return { nombre: fila.nombre.value, notaTexto: fila.nota.value, creditosTexto: fila.creditos.value };
    });
    pintar(calcular(filas, leerNotaMinima()));
  }

  global.CalcPromedio = {
    calcular: calcular,
    iniciar: iniciar,
    obtenerEstado: obtenerEstado,
    recalcular: recalcular
  };
})(window);
