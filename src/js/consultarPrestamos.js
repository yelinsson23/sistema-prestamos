// Instancia global de DataTables para actualizar sus filas desde las consultas AJAX.
var tablaPrestamos;

$(function () {
  // Evita inicializar el script si esta tabla no existe en la página actual.
  if (!$("#tablaPrestamos").length) {
    return;
  }

  // Configura la tabla y relaciona cada columna con el campo devuelto por el servidor.
  var renderTexto = $.fn.dataTable.render.text();
  tablaPrestamos = $("#tablaPrestamos")
    .removeAttr("width")
    .DataTable({
      autoWidth: false,
      columnDefs: [
        // Oculta el ID interno y fija el ancho de las columnas monetarias.
        { targets: 0, visible: false },
        { width: "120px", targets: [6, 7] },
      ],
      order: [[1, "desc"]],
      deferRender: true,
      scrollX: true,
      dom: "lrtip",
      columns: [
        { data: "id_prestamos", className: "id-prestamo", render: renderTexto },
        { data: "numero_prestamo", className: "numero-prestamo", render: renderTexto },
        { data: "cliente", className: "cliente", render: renderTexto },
        { data: "numero_documento", className: "documento", render: renderTexto },
        { data: "telefono", className: "telefono", render: renderTexto },
        { data: "tipo_prestamo", className: "tipo-prestamo", render: renderTexto },
        {
          data: "monto",
          className: "monto",
          render: formatearMoneda,
        },
        {
          data: "capital_pendiente",
          className: "capital-pendiente",
          render: formatearMoneda,
        },
        { data: "fecha_apertura", className: "fecha-apertura", render: renderTexto },
        { data: "estado", className: "estado", render: renderTexto },
      ],
    });

  // Conecta los controles de búsqueda y limpieza con la recarga de la tabla.
  $("#btnBuscar").on("click", getPrestamos);
  $("#btnLimpiarFiltros").on("click", function () {
    $("#filtroGeneral, #filtroTipoPrestamo, #filtroEstado").val("");
    $("#rangoMinCapitalPendiente").val(0);
    $("#rangoMaxCapitalPendiente").val($("#rangoMaxCapitalPendiente").attr("max"));
    actualizarSliderPrestamos();
    getPrestamos();
  });
  $("#filtroGeneral").on("keydown", function (event) {
    if (event.key === "Enter") {
      event.preventDefault();
      getPrestamos();
    }
  });
  $("#filtroTipoPrestamo, #filtroEstado").on("change", getPrestamos);
  $("#rangoMinCapitalPendiente, #rangoMaxCapitalPendiente").on(
    "input",
    actualizarSliderPrestamos,
  );

  // Carga las opciones de los filtros y los préstamos al abrir la página.
  cargarTiposPrestamo();
  cargarEstadosPrestamo();
  actualizarSliderPrestamos();
  getPrestamos();
});

// Presenta los importes como pesos dominicanos; conserva el valor original para ordenar y filtrar.
function formatearMoneda(data, type) {
  if (data === null || data === undefined || data === "") {
    return "";
  }

  if (type !== "display") {
    return data;
  }

  return "RD$ " + Number(data).toLocaleString("es-DO", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

// Mantiene ordenados los límites y actualiza la etiqueta y el color del rango seleccionado.
function actualizarSliderPrestamos() {
  var minVal = parseInt($("#rangoMinCapitalPendiente").val(), 10);
  var maxVal = parseInt($("#rangoMaxCapitalPendiente").val(), 10);
  var maxLimite = parseInt($("#rangoMaxCapitalPendiente").attr("max"), 10);

  if (minVal > maxVal) {
    var valorAnteriorMinimo = minVal;
    minVal = maxVal;
    maxVal = valorAnteriorMinimo;
    $("#rangoMinCapitalPendiente").val(minVal);
    $("#rangoMaxCapitalPendiente").val(maxVal);
  }

  $("#etiquetaRangoCapitalPendiente").text(
    "RD$ " +
      minVal.toLocaleString("en-US") +
      " - RD$ " +
      maxVal.toLocaleString("en-US"),
  );

  var porcentajeMinimo = (minVal / maxLimite) * 100;
  var porcentajeMaximo = (maxVal / maxLimite) * 100;
  $("#sliderTrack").css(
    "background",
    "linear-gradient(to right, #dee2e6 " +
      porcentajeMinimo +
      "%, #0d6efd " +
      porcentajeMinimo +
      "%, #0d6efd " +
      porcentajeMaximo +
      "%, #dee2e6 " +
      porcentajeMaximo +
      "%)",
  );
}

// Solicita al servidor los tipos de préstamo activos y los agrega al filtro.
function cargarTiposPrestamo() {
  $.ajax({
    type: "POST",
    url: "../ajax/Prestamos.php",
    data: { getTipoPrestamo: 1 },
    dataType: "json",
  })
    .done(function (result) {
      if (!Array.isArray(result.data)) {
        mostrarErrorConsulta();
        return;
      }

      result.data.forEach(function (tipo) {
        $("#filtroTipoPrestamo").append(
          new Option(tipo.nombre_tipo, tipo.id_tipos_prestamos),
        );
      });
    })
    .fail(mostrarErrorConsulta);
}

// Obtiene los estados que existen en la tabla y los agrega al filtro de estado.
function cargarEstadosPrestamo() {
  $.ajax({
    type: "POST",
    url: "../ajax/Prestamos.php",
    data: { getEstadosPrestamo: 1 },
    dataType: "json",
  })
    .done(function (result) {
      if (!Array.isArray(result.data)) {
        mostrarErrorConsulta();
        return;
      }

      result.data.forEach(function (estado) {
        $("#filtroEstado").append(new Option(estado.estado, estado.estado));
      });
    })
    .fail(mostrarErrorConsulta);
}

// Envía los filtros actuales al endpoint y reemplaza las filas de la tabla con la respuesta.
function getPrestamos() {
  var parametros = {
    input: $("#filtroGeneral").val(),
    tipo_prestamo: $("#filtroTipoPrestamo").val(),
    estado: $("#filtroEstado").val(),
    capitalPendienteMin: $("#rangoMinCapitalPendiente").val(),
    capitalPendienteMax: $("#rangoMaxCapitalPendiente").val(),
  };

  $.ajax({
    type: "GET",
    url: "../ajax/Prestamos.php",
    data: {
      getPrestamos: 1,
      parametros: parametros,
    },
    dataType: "json",
  })
    .done(function (result) {
      if (!Array.isArray(result.data)) {
        mostrarErrorConsulta();
        return;
      }

      tablaPrestamos.clear().rows.add(result.data).draw();
    })
    .fail(mostrarErrorConsulta);
}

// Informa al usuario cuando falla una petición o la respuesta no tiene el formato esperado.
function mostrarErrorConsulta() {
  if (window.Swal) {
    window.Swal.fire({
      icon: "error",
      title: "No se pudo completar la consulta",
      text: "Verifica tu sesión o inténtalo nuevamente.",
    });
    return;
  }

  window.alert("No se pudo completar la consulta de préstamos.");
}
