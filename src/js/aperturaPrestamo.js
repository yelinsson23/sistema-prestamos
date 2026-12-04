

$(document).ready(function () {
  var tablaClienteSelect
  // 1. Cargar Tipos de Préstamo
  getTipoPrestamo().done(function (resultado) {
    let opciones = '<option value="" selected disabled>Seleccione...</option>';
    resultado.data.forEach(function (item) {
      opciones += `<option value="${item.id_tipos_prestamos}">${item.nombre_tipo}</option>`;
    });
    $("#tipos_prestamos_id").html(opciones);
  });

  // 2. Cargar Tipos de Amortización
  getTipoAmortizacion().done(function (resultado) {
    let opciones = '<option value="" selected disabled>Seleccione...</option>';
    resultado.data.forEach(function (item) {
      opciones += `<option value="${item.id_tipo_amortizacion}">${item.nombre_amortizacion}</option>`;
    });
    $("#tipos_amortizacion_id").html(opciones);
  });

  // 3. Cargar Tipos de Cuotas
  getTipoCuota().done(function (resultado) {
    let opciones = '<option value="" selected disabled>Seleccione...</option>';
    resultado.data.forEach(function (item) {
      opciones += `<option value="${item.id_tipo_cuota}" data-dias="${item.dias}">${item.descripcion}</option>`;
    });
    $("#tipos_cuotas_id").html(opciones);
  });
});

if ($("#tablaSeleccionClientes").length) {
  tablaClienteSelect = $("#tablaSeleccionClientes")
    .removeAttr("width")
    .DataTable({
      autoWidth: false,
      columnDefs: [
        {
          targets: [0],
          visible: false,
        },
      ],
      order: [[1, "asc"]],
      deferRender: true,
      scrollToTop: false,
      dom: "lrtip",
      columns: [
        {
          data: "id_cliente",
          className: "id-cliente",
        },
        {
          data: "numero_documento",
          className: "documento",
        },
        {
          data: "nombres_cliente",
          className: "nombre",
        },
        { data: "apellidos_clientes", className: "apellido" },
        { data: "numero", className: "telefono" },
        { data: "limite_credito", className: "limite-credito" },
      ],
    });
}

$("#modalBuscarCliente").on("show.bs.modal", function (e) {
  var datos = {
    seleccionarClientes: 1
  }
  $.ajax({
    type: "GET",
    url: "../ajax/Clientes.php",
    data: datos,
    success: function (datos) {
      var result = JSON.parse(datos);

      tablaClienteSelect.clear().draw()

      if (result.data != null) {

        tablaClienteSelect.rows.add(result.data).draw();
      }


    },
  });

})