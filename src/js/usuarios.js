$(document).ready(function () {
  var tablaUsuarios;
});

function registarUsuario() {
  let parametros = {
    nombre: $("#nombre_completo").val(),
    usuario: $("#usuario").val(),
    rol: $("#rol_registar").val(),
    correo: $("#correo").val(),
    password: $("#password").val(),
    estado: $("#estado").val(),
  };
  console.log(parametros);
  datos = {
    parametros: parametros,
    registarUsuario: 1,
  };
  if (validarInputVacios($("#formAgregarUsuario").find("input, select"))) {
    if (validarPass($("#password").val())) {
      $("#password").removeClass("is-invalid").addClass("is-valid");
      if (validarCorreo($("#correo").val())) {
        $("#correo").removeClass("is-invalid").addClass("is-valid");
        $.ajax({
          type: "POST",
          url: "../ajax/Usuarios.php",
          data: datos,
          success: function (datos) {
            result = JSON.parse(datos);
            console.log(result);
            if (result.estatus == 1) {
              showMessage(
                "Registro guardado",
                "El usuario se guardo con exito",
                "success",
              );
              limpiarFormulario($("#formAgregarUsuario"));
              bootstrap.Modal.getInstance($("#modalAgregarUsuario")[0]).hide();
            } else {
              showMessage(
                "Hubo un Error",
                "No se puedo guardar el usuario",
                "error",
              );
            }
          },
        });
      } else {
        $("#correo").addClass("is-invalid").removeClass("is-valid");
      }
    } else {
      $("#password").addClass("is-invalid").removeClass("is-valid");
    }
  }
}

$(document).on("click", "#guardarUsuario", registarUsuario);

$("#tablaUsuarios").ready(function () {
  tablaUsuarios = $("#tablaUsuarios")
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
          data: "id_usuario",
          className: "id-usuario",
        },
        {
          data: "nombre_completo",
          className: "nombre",
        },
        {
          data: "usuario",
          className: "usuario",
        },
        {
          data: "correo",
          className: "documento",
        },
        {
          data: "rol",
          className: "rol",
        },
        {
          data: "fecha_creacion",
          className: "limite-credito",
        },
        {
          data: "estado",
          className: "estado ",
          render: function (data) {
            if (data == "1") {
              return "<span class='text-success' >Activo</span>";
            } else {
              return "<span class='text-danger'>Inactivo</span>";
            }
          },
        },
        {
          data: null,
          className: "action",
          defaultContent:
            "<button type='button' class='btn btn-secondary'> <i class='fas fa-eye'></i></button>",
        },
      ],
    });
});

function getUsuarios() {
  let parametros = {
    input: $("#filtroGeneral").val(),
    rol: $("#consultaRol").val(),
    estado: $("#consultaEstado").val(),
  };
  let datos = {
    parametros: parametros,
    getUsuarios: 1,
  };
  $.ajax({
    type: "GET",
    url: "../ajax/Usuarios.php",
    data: datos,
    success: function (datos) {
      tablaCliente.clear().draw();
      result = JSON.parse(datos);

      if (result.data != null) {
        tablaUsuarios.rows.add(result.data).draw();
      }
    },
  });
}
