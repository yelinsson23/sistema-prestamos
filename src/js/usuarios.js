$(document).ready(function(){
  const regexClave = /^(?=.*[A-Za-z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;
  const modalElement = document.getElementById('modalAgregarUsuario');
  const modalUsuario = new bootstrap.Modal(modalElement);

})

function registarUsuario(){

let parametros = {
  nombre:$("#nombre_completo").val(),
  usuario:$("#usuario").val(),
  rol:$("#rol").val(),
  correo:$("#correo").val(),
  password:$("#password").val(),
  estado:$("#estado").val()
}

datos = {
  parametros:parametros,
  registarUsuario:1
}
if(validarInputVacios($("#formAgregarUsuario").find("input, select"))){
  if(regexClave.test($("#password").val())){
     $("#password").removeClass("is-invalid").addClass("is-valid")
    $.ajax({
    type: "POST",
    url: "../ajax/Usuarios.php",
    data: datos,
    success: function (datos) {
      result = JSON.parse(datos)
      if(result==1){
        showMessage("Registro guardado", "El usuario se guardo con exito", "success")
       
      }else{
        showMessage("..Ops", "No se puedo guardar el usuario", "error")
      
      }
      bootstrap.Modal.getOrCreateInstance(modalEl).hide();
    },
  });
}else{
    $("#password").addClass("is-invalid").removeClass("is-valid")

}


}


}

$(document).on('click', '#guardarUsuario', registarUsuario)


// 1. Cómo abrir el modal con jquery
// $('#btnAbrirDesdeJS').on('click', function () {

//   modalUsuario.show();
// });


// $("#tablaUsuarios").ready(funncion(){
// tablaCliente = $("#tablaClientes")
//     .removeAttr("width")
//     .DataTable({
//       autoWidth: false, 
//       columnDefs: [
//         {
//           targets: [0], 
//           visible: false,
//         },
//       ],
//       order: [[1, "asc"]],
//       deferRender: true,
//       scrollToTop: false,
//       dom: "lrtip",
//       columns: [
//         {
          
//           data: "id_cliente",
//           className: "id-cliente",
//         },
//         {
//           data: "nombres_cliente",
//           className: "nombre",
//         },
//         {
//           data: "apellidos_clientes",
//           className: "apellido",
//         },
//         {r
//           data: "numero_documento",
//           className: "documento",
//         },
//         {
//           data: "estado_civil",
//           className: "estado-civil",
//         },
//         {
//           data: "limite_credito",
//           className: "limite-credito",
//         },
//         {
//           data: "numero",
//           className: "telefono-principal",
//         },
//         {
//           data: "descripcion_nacionalidad",
//           className: "nacionalidad",
//         },
//         {
//           data: "estado",
//           className: "estado ",
//           render: function (data) {

//             if (data == "1") {
//               return "<span class='text-success' >Activo</span>";
//             } else {
//               return "<span class='text-danger'>Inactivo</span>";
//             }
//           },
//         },
//         {
//           data: null,
//           className: "action",
//           defaultContent:
//             "<button type='button' class='btn btn-secondary'> <i class='fas fa-eye'></i></button>",
//         },
//       ],
//     });

// })