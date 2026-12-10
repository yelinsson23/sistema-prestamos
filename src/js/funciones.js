const regexClave = /^(?=.*[A-Za-z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;
const regexCorreo = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

// icon: success, error, warning, info, question
function showMessage(title, message = "", icon = "info", allowEnterKey = true) {
  return Promise.resolve(
    Swal.fire({
      title: title,
      text: message,
      icon: icon,
      showCancelButton: false,
      confirmButtonText: "Ok",
      confirmButtonColor: "#0d6efd",
      allowEnterKey: allowEnterKey,
    }).then((result) => {
      return result;
    }),
  );
}

function showConfirmationMessage(
  title,
  message,
  icon,
  yesText = "Yes",
  noText = "No",
) {
  return Promise.resolve(
    Swal.fire({
      title: title,
      text: message,
      icon: icon,
      showCancelButton: true,
      confirmButtonColor: "#007bff",
      cancelButtonColor: "#dc3545",
      confirmButtonText: `${yesText} <i class="fa-regular fa-thumbs-up"></i>`,
      cancelButtonText: `${noText} <i class="fas fa-circle-xmark"></i>`,
    }).then((result) => {
      if (result.isConfirmed) {
        return true;
      } else {
        return false;
      }
    }),
  );
}

function validarInputVacios(forulario) {
  let cont = 0;
  $.each(forulario, function (i, d) {
    console.log($(d).attr("disabled"));
    if (!$(d).attr("disabled")) {
      if ($(d).val() == "" || $(d).val() == null) {
        $(d).addClass("is-invalid").removeClass("is-valid");
        cont++;
      } else {
        $(d).removeClass("is-invalid").addClass("is-valid");
      }
    }
  });

  if (cont > 0) {
    return false;
  } else {
    return true;
  }
}

function validarPass(texto) {
  return regexClave.test(texto);
}
function validarCorreo(texto) {
  return regexCorreo.test(texto);
}
function limpiarFormulario(f) {
  $(f)
    .find("input, select")
    .val("")
    .removeClass("is-valid")
    .removeClass("is-invalid");
}

function getTipoPrestamo() {
  return $.ajax({
    type: "POST",
    url: "../ajax/Prestamos.php",
    data: { getTipoPrestamo: 1 },
    dataType: "json"
  });
}

function getTipoAmortizacion() {
  return $.ajax({
    type: "POST",
    url: "../ajax/Prestamos.php",
    data: { getTipoAmortizacion: 1 },
    dataType: "json"
  });
}

function getTipoCuota() {
  return $.ajax({
    type: "POST",
    url: "../ajax/Prestamos.php",
    data: { getTipoCuota: 1 },
    dataType: "json"
  });
}

function getTipoPago() {
  return $.ajax({
    type: "POST",
    url: "../ajax/Prestamos.php",
    data: { getTipoPago: 1 },
    dataType: "json"
  });
}

// Formatea el límite de crédito para mostrarlo en pesos sin cambiar su valor numérico.
function formatearMoneda(data, type = "display") {
  
  if (data === null || data === undefined || data === "") {
    return "RD$ 0.00";
  }

  if (type !== "display") {
    return data;
  }

  return (
    "RD$ " +
    Number(data).toLocaleString("es-DO", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })
  );
}