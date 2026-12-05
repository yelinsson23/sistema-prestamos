

$(document).ready(function () {
  var tablaClienteSelect, clienteSeleccionado = null;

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
      layout: {
        topStart: 'pageLength', // Mantiene el selector "10 entries per page"
        topEnd: null,           // Elimina el buscador predeterminado
        bottomStart: 'info',
        bottomEnd: 'paging'
      },
      columnDefs: [
        {
          targets: [0],
          visible: false,
        },
      ],
      order: [[1, "asc"]],
      deferRender: true,
      scrollToTop: false,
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
        { data: "prestamos_activos", className: "text-center prestamos-activos" },
      ],
    });
  getCliente()
}



$('#filtroClienteModal').on('input', function () {
  tablaClienteSelect.search(this.value).draw();
});

$("#tablaSeleccionClientes tbody").on("dblclick", "tr", function () {
  var data = tablaClienteSelect.row(this).data();
  clienteSeleccionado = data;
  console.log("Cliente seleccionado:", clienteSeleccionado);
  $("#modalBuscarCliente").modal("hide");
  setIformacionCliente()
})

$("#txtBuscarCliente").on("keydown", function (event) {
  if (event.key === "Enter") {
    event.preventDefault();

    $("#filtroClienteModal").val($(this).val());

    tablaClienteSelect.search($(this).val()).draw();
    let filas = tablaClienteSelect.rows({ search: 'applied' }).count()
    if (filas != 1) {
      $("#modalBuscarCliente").modal("show");
    } else {
      clienteSeleccionado = tablaClienteSelect.rows({ search: 'applied' }).data().toArray()[0];
      setIformacionCliente()
    }
  }
})

function setIformacionCliente() {   
  $("#infoDoc").text(clienteSeleccionado.numero_documento);
  $("#txtBuscarCliente").val(clienteSeleccionado.nombres_cliente + " " + clienteSeleccionado.apellidos_clientes);
  $("#infoTel").text(clienteSeleccionado.numero);
  $("#infoActivos").text(clienteSeleccionado.prestamos_activos);
  $("#infoLimite").text("RD$ " + clienteSeleccionado.limite_credito);

  $("#txtBuscarCliente").attr("disabled", true);
  $(".btnBuscarCliente").attr("disabled", true);

}


function getCliente() {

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
}