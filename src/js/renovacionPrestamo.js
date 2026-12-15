let dtCuotasLiquidar = null;
let dtPrestamosModalRenovar = null;
let dtPreviaAmortizacion = null;

$(document).ready(function () {
  let prestamoActual = null;
  let cuotasActuales = [];
  let frecuenciasMap = {};

  getTipoAmortizacion().done(function (resultado) {
    let opciones = '<option value="" selected disabled>Seleccione...</option>';
    resultado.data.forEach(function (item) {
      opciones += `<option value="${item.id_tipo_amortizacion}">${item.nombre_amortizacion}</option>`;
    });
    $("#nuevo_amortizacion").html(opciones);
  });

  // Cargar frecuencias de pago
  $.post(
    "../ajax/Renovaciones.php",
    { getTiposCuotas: 1 },
    function (res) {
      if (res.status !== "ok") return;
      let opts = '<option value="" disabled>Seleccione...</option>';
      res.data.forEach((f) => {
        frecuenciasMap[f.id_tipo_cuota] = parseInt(f.dias);
        opts += `<option value="${f.id_tipo_cuota}">${f.descripcion}</option>`;
      });
      $("#nuevo_frecuencia").html(opts);
    },
    "json",
  );

  // 1. Inicializar DataTable de cuotas pendientes a liquidar
  dtCuotasLiquidar = $("#dtCuotasLiquidar").DataTable({
    dom: "rt",
    paging: false,
    ordering: false,
    language: {
      emptyTable:
        "Seleccione un préstamo activo para ver las cuotas a liquidar.",
    },
    columns: [
      { data: "numero_cuota", className: "text-center fw-bold" },
      { data: "fecha_pago" },
      {
        data: null,
        className: "text-end",
        render: (d, t, r) =>
          formatearMoneda(
            Math.max(
              0,
              parseFloat(r.capital || 0) - parseFloat(r.capital_pagado || 0),
            ),
          ),
      },
      {
        data: null,
        className: "text-end text-danger",
        render: (d, t, r) =>
          formatearMoneda(
            Math.max(
              0,
              parseFloat(r.mora_acumulada || 0) -
                parseFloat(r.mora_pagada || 0),
            ),
          ),
      },
      {
        data: "balance",
        className: "text-end fw-bold",
        render: (d) => formatearMoneda(d),
      },
      {
        data: "estado",
        className: "text-center",
        render: (est) => {
          const cls =
            est === "Vencida"
              ? "bg-danger"
              : est === "Parcial"
                ? "bg-warning text-dark"
                : "bg-secondary";
          return `<span class="badge ${cls}">${est}</span>`;
        },
      },
    ],
    createdRow: function (row, data) {
      if (data.estado === "Vencida") $(row).addClass("table-danger");
    },
  });

  // 2. Inicializar DataTable de previsualización de amortización
  dtPreviaAmortizacion = $("#dtPreviaAmortizacion").DataTable({
    dom: "rtip",
    pageLength: 10,
    ordering: false,
    columns: [
      { data: "numero_cuota", className: "text-center fw-bold" },
      { data: "fecha_pago" },
      {
        data: "capital",
        className: "text-end",
        render: (d) => formatearMoneda(d),
      },
      {
        data: "interes",
        className: "text-end",
        render: (d) => formatearMoneda(d),
      },
      {
        data: "seguro",
        className: "text-end",
        render: (d) => formatearMoneda(d),
      },
      {
        data: "gasto_cierre",
        className: "text-end",
        render: (d) => formatearMoneda(d),
      },
      {
        data: "valor_cuota",
        className: "text-end fw-bold text-primary",
        render: (d) => formatearMoneda(d),
      },
      {
        data: "saldo_cap",
        className: "text-end",
        render: (d) => formatearMoneda(d),
      },
    ],
  });

  // Si llega ?prestamo_id=X por URL, cargarlo automáticamente
  const idInicial = parseInt($("#prestamo_id_inicial").val() || 0);
  if (idInicial > 0) {
    cargarPrestamoParaRenovar(idInicial);
  }

  // Buscador rápido en vivo
  let timerBusq;
  $("#buscarPrestamoRenovar").on("keyup", function () {
    clearTimeout(timerBusq);
    const q = $(this).val().trim();
    if (q.length < 1) {
      $("#resultadosBusquedaRenovar").hide();
      return;
    }
    timerBusq = setTimeout(() => {
      $.post(
        "../ajax/Recibos.php",
        { buscarPrestamosActivos: 1, q: q },
        function (res) {
          if (res.status !== "ok") return;
          let html = "";
          if (res.data.length === 0) {
            html = `<div class="list-group-item small text-muted">No se encontraron préstamos activos.</div>`;
          } else {
            res.data.forEach((p) => {
              html += `
              <button type="button" class="list-group-item list-group-item-action py-2 small btn-elegir-renovar" data-id="${p.id_prestamos}">
                  <div class="d-flex justify-content-between">
                      <strong>#${p.numero_prestamo} - ${p.cliente}</strong>
                      <span class="text-danger fw-bold">${formatearMoneda(p.capital_pendiente)}</span>
                  </div>
                  <small class="text-muted">Cédula: ${p.numero_documento}</small>
              </button>`;
            });
          }
          $("#resultadosBusquedaRenovar").html(html).show();
        },
        "json",
      );
    }, 250);
  });

  $(document).on("click", ".btn-elegir-renovar", function () {
    $("#resultadosBusquedaRenovar").hide();
    cargarPrestamoParaRenovar($(this).data("id"));
  });

  // Modal de Préstamos Activos con DataTable + search().draw() + doble clic
  $("#modalPrestamosRenovar").on("show.bs.modal", function () {
    $("#buscadorModalRenovar").val("");
    if (!dtPrestamosModalRenovar) {
      dtPrestamosModalRenovar = $("#dtPrestamosActivosRenovar").DataTable({
        dom: "rtip",
        pageLength: 8,
        order: [[0, "desc"]],
        columns: [
          {
            data: "numero_prestamo",
            render: (d) => `<span class="fw-bold">#${d}</span>`,
          },
          { data: "numero_documento" },
          { data: "cliente" },
          {
            data: "capital_pendiente",
            className: "text-end fw-semibold",
            render: (d) => formatearMoneda(d),
          },
          {
            data: "cuotas_vencidas",
            className: "text-center",
            render: (d) =>
              `<span class="badge ${parseInt(d) > 0 ? "bg-danger" : "bg-success"}">${d}</span>`,
          },
        ],
      });
    }

    $.post(
      "../ajax/Recibos.php",
      { buscarPrestamosActivos: 1, q: "" },
      function (res) {
        if (res.status === "ok") {
          dtPrestamosModalRenovar.clear().rows.add(res.data).search("").draw();
        }
      },
      "json",
    );
  });

  $("#buscadorModalRenovar").on("keyup input", function () {
    if (dtPrestamosModalRenovar)
      dtPrestamosModalRenovar.search($(this).val()).draw();
  });

  $("#dtPrestamosActivosRenovar tbody").on("dblclick", "tr", function () {
    const data = dtPrestamosModalRenovar.row(this).data();
    if (!data) return;
    bootstrap.Modal.getInstance("#modalPrestamosRenovar").hide();
    cargarPrestamoParaRenovar(data.id_prestamos);
  });

  // Cargar datos del préstamo seleccionado
  function cargarPrestamoParaRenovar(idPrestamo) {
    console.log("d", idPrestamo);

    const fechaRen = $("#fecha_renovacion").val();
    $.post(
      "../ajax/Renovaciones.php",
      {
        obtenerPrestamoRenovar: 1,
        id_prestamo: idPrestamo,
        fecha: fechaRen,
      },
      function (res) {
        if (res.status !== "ok") {
          Swal.fire("Aviso", res.message, "warning");
          return;
        }

        prestamoActual = res.prestamo;
        cuotasActuales = res.cuotas;

        const limite = parseFloat(prestamoActual.limite_credito || 0);
        const otros = parseFloat(prestamoActual.deuda_otros_prestamos || 0);
        const disponible = Math.max(0, limite - otros);

        $("#ren_prestamo_anterior_id").val(prestamoActual.id_prestamos);
        $("#ren_cliente_id").val(prestamoActual.clientes_id);
        $("#ren_num_prestamo").text(prestamoActual.numero_prestamo);
        $("#ren_cliente_nombre").text(prestamoActual.cliente);
        $("#ren_cliente_cedula").text(prestamoActual.numero_documento);
        $("#ren_monto_original").text(formatearMoneda(prestamoActual.monto));
        $("#ren_limite_credito").text(
          limite > 0 ? formatearMoneda(limite) : "Sin límite",
        );
        $("#ren_credito_disponible").text(
          limite > 0 ? formatearMoneda(disponible) : "Ilimitado",
        );
        $("#cardClienteRenovacion").removeClass("d-none");

        dtCuotasLiquidar.clear().rows.add(cuotasActuales).draw();

        // Habilitar formulario derecho y sugerir condiciones base del préstamo anterior
        $(
          "#formGenerarRenovacion input, #formGenerarRenovacion select, #btnPrevisualizarCuotasRenovacion, #btnProcesarRenovacion",
        ).prop("disabled", false);

        $("#nuevo_tasa").val(prestamoActual.tasa);
        $("#nuevo_cuotas").val(prestamoActual.cantidad_cuotas);
        $("#nuevo_frecuencia").val(prestamoActual.tipos_cuotas_id);
        $("#nuevo_amortizacion").val(prestamoActual.tipo_amortizacion);
        $("#nuevo_seguro").val(prestamoActual.seguro);
        $("#nuevo_gasto_cierre").val(prestamoActual.gasto_cierre);
        $("#nuevo_mora").val(prestamoActual.valor_mora);

        recalcularLiquidacionYDesembolso(true);
      },
      "json",
    );
  }

  // Calcular liquidación (total_saldo_cancelado) y desembolso neto (desembolso_final)
  function recalcularLiquidacionYDesembolso(sugerirMonto = false) {
    if (!prestamoActual) return;
    const incluirCorte = $("#checkIncluirInteresVigente").is(":checked");

    let liqCap = 0,
      liqMor = 0,
      liqOtros = 0;

    cuotasActuales.forEach((c, idx) => {
      const pCap = Math.max(
        0,
        parseFloat(c.capital || 0) - parseFloat(c.capital_pagado || 0),
      );
      const pMor = Math.max(
        0,
        parseFloat(c.mora_acumulada || 0) - parseFloat(c.mora_pagada || 0),
      );
      const pInt = Math.max(
        0,
        parseFloat(c.interes || 0) - parseFloat(c.interes_pagado || 0),
      );
      const pSeg = Math.max(
        0,
        parseFloat(c.seguro || 0) - parseFloat(c.seguro_pagado || 0),
      );
      const pGc = Math.max(
        0,
        parseFloat(c.gasto_cierre || 0) -
          parseFloat(c.gasto_cierre_pagado || 0),
      );

      liqCap += pCap;
      liqMor += pMor;

      if (
        incluirCorte &&
        (c.estado === "Vencida" || c.estado === "Parcial" || idx === 0)
      ) {
        liqOtros += pInt + pSeg + pGc;
      }
    });

    const totalCancelado = +(liqCap + liqMor + liqOtros).toFixed(2);
    $("#liq_capital").text(formatearMoneda(liqCap));
    $("#liq_mora").text(formatearMoneda(liqMor));
    $("#liq_otros").text(formatearMoneda(liqOtros));
    $("#liq_total_cancelado").text(formatearMoneda(totalCancelado));
    $("#ren_total_saldo_cancelado").val(totalCancelado.toFixed(2));

    if (sugerirMonto) {
      const montoSugerido = Math.max(
        parseFloat(prestamoActual.monto),
        Math.ceil((totalCancelado + 5000) / 1000) * 1000,
      );
      $("#nuevo_monto").val(montoSugerido.toFixed(2));
    }

    const nuevoMonto = parseFloat($("#nuevo_monto").val() || 0);
    const desembolsoFinal = +(nuevoMonto - totalCancelado).toFixed(2);

    $("#res_nuevo_capital").text(formatearMoneda(nuevoMonto));
    $("#res_saldo_cancelado").text("- " + formatearMoneda(totalCancelado));
    $("#res_desembolso_final")
      .text(formatearMoneda(desembolsoFinal))
      .toggleClass("text-success", desembolsoFinal > 0)
      .toggleClass("text-danger", desembolsoFinal <= 0);
    $("#ren_desembolso_final").val(desembolsoFinal.toFixed(2));
  }

  $("#checkIncluirInteresVigente, #nuevo_monto").on("input change", () =>
    recalcularLiquidacionYDesembolso(false),
  );

  $("#fecha_renovacion").on("change", function () {
    if (prestamoActual) cargarPrestamoParaRenovar(prestamoActual.id_prestamos);
  });

  // Previsualizar tabla de amortización del nuevo préstamo
$("#btnPrevisualizarCuotasRenovacion").on("click", function () {
    // 1. Si falta cualquiera de los campos (Amortización, Cuotas, Frecuencia, Monto, etc.), NO calcula ni abre el modal
    if (!validarFormularioRenovacion(true)) {
      $("#formGenerarRenovacion .is-invalid").first().focus();
      Swal.fire(
        "Faltan datos",
        "Seleccione el Tipo de Amortización, Frecuencia y Cantidad de Cuotas antes de previsualizar.",
        "warning"
      );
      return;
    }

    const monto     = parseFloat($("#nuevo_monto").val());
    const tasa      = parseFloat($("#nuevo_tasa").val()) / 100;
    const cuotas    = parseInt($("#nuevo_cuotas").val(), 10);
    const freqId    = $("#nuevo_frecuencia").val();
    const amort     = $("#nuevo_amortizacion").val(); // "Cuota Fija" | "Capital Fijo" | "Interés Simple"
    const seguro    = parseFloat($("#nuevo_seguro").val() || 0);
    const gc        = parseFloat($("#nuevo_gasto_cierre").val() || 0);
    const fechaBase = new Date($("#fecha_renovacion").val() + "T00:00:00");
    const dias      = frecuenciasMap[freqId] || 30;

    if (!amort || isNaN(cuotas) || cuotas <= 0 || !freqId) return;

    const segCuota = +(seguro / cuotas).toFixed(2);
    const gcCuota  = +(gc / cuotas).toFixed(2);
    let saldo      = monto;
    let cuotaBase  = 0;

    // Fórmula exacta según la opción seleccionada en #nuevo_amortizacion
    if (amort === "Cuota Fija") {
      if (tasa > 0) {
        const f = Math.pow(1 + tasa, cuotas);
        cuotaBase = +(monto * ((tasa * f) / (f - 1))).toFixed(2);
      } else {
        cuotaBase = +(monto / cuotas).toFixed(2);
      }
    }

    const filas = [];
    for (let i = 1; i <= cuotas; i++) {
      const fPago = new Date(fechaBase);
      fPago.setDate(fPago.getDate() + dias * i);
      const fechaStr = fPago.toISOString().split("T")[0];

      let interes = 0;
      let capital = 0;

      if (amort === "Cuota Fija") {
        // Sistema Francés: cuota constante, interés decreciente, capital creciente
        interes = +(saldo * tasa).toFixed(2);
        capital = i === cuotas ? saldo : +(cuotaBase - interes).toFixed(2);
      } else if (amort === "Capital Fijo") {
        // Sistema Alemán: capital constante, interés sobre saldo decreciente
        capital = i === cuotas ? saldo : +(monto / cuotas).toFixed(2);
        interes = +(saldo * tasa).toFixed(2);
      } else if (amort === "Interés Simple") {
        // Directo / Flat: capital constante e interés fijo sobre el monto original
        capital = i === cuotas ? saldo : +(monto / cuotas).toFixed(2);
        interes = +(monto * tasa).toFixed(2);
      }

      saldo = Math.max(0, +(saldo - capital).toFixed(2));
      filas.push({
        numero_cuota: i,
        fecha_pago: fechaStr,
        capital,
        interes,
        seguro: segCuota,
        gasto_cierre: gcCuota,
        valor_cuota: +(capital + interes + segCuota + gcCuota).toFixed(2),
        saldo_cap: saldo,
      });
    }

    dtPreviaAmortizacion.clear().rows.add(filas).draw();
    bootstrap.Modal.getOrCreateInstance("#modalPreviaAmortizacion").show();
  });

  // Guardar Renovación
  $("#formGenerarRenovacion").on("submit", function (e) {
    e.preventDefault();
    const desembolso = parseFloat($("#ren_desembolso_final").val() || 0);

    if (desembolso <= 0) {
      Swal.fire(
        "Validación",
        "El nuevo monto debe ser mayor al saldo cancelado del préstamo anterior.",
        "warning",
      );
      return;
    }

    const payload =
      $(this).serialize() +
      "&procesarRenovacion=1&incluir_cargos_corte=" +
      ($("#checkIncluirInteresVigente").is(":checked") ? 1 : 0);

    Swal.fire({
      title: "¿Confirmar Renovación?",
      html: `Se liquidará el Préstamo <strong>#${prestamoActual.numero_prestamo}</strong> y se entregará un desembolso neto de <strong class="text-success">${formatearMoneda(desembolso)}</strong>.`,
      icon: "question",
      showCancelButton: true,
      confirmButtonText: "Sí, Procesar Renovación",
      cancelButtonText: "Cancelar",
    }).then((result) => {
      
      if (!result.isConfirmed) return;

      $.post(
        "../ajax/Renovaciones.php",
        payload,
        function (res) {
          if (res.status === "ok") {
            Swal.fire({
              icon: "success",
              title: "¡Renovación Completada!",
              html: `
              <div class="text-start small bg-light p-3 rounded border">
                  <div><strong>Préstamo Saldado:</strong> #${res.anterior_numero}</div>
                  <div><strong>Nuevo Préstamo Generado:</strong> #${res.nuevo_numero_prestamo}</div>
                  <div><strong>Saldo Cancelado:</strong> ${formatearMoneda(res.total_saldo_cancelado)}</div>
                  <hr class="my-2">
                  <div class="fw-bold text-success fs-6">Desembolso Neto Entregado: ${formatearMoneda(res.desembolso_final)}</div>
              </div>
            `,
            }).then(() => {
              window.location.href = "consultarPrestamos.php";
            });
          } else {
            Swal.fire("Error", res.message, "error");
          }
        },
        "json",
      ).fail((xhr) => {
        Swal.fire("Error del Servidor", xhr.responseText, "error");
      });
    });
  });

  function validarFormularioRenovacion(mostrarErrores = true) {
    if (!prestamoActual) return false;

    const totalCancelado = parseFloat(
      $("#ren_total_saldo_cancelado").val() || 0,
    );
    const limite = parseFloat(prestamoActual.limite_credito || 0);
    const otros = parseFloat(prestamoActual.deuda_otros_prestamos || 0);
    const disponible = Math.max(0, limite - otros);

    const reglas = [
      {
        $el: $("#nuevo_monto"),
        valido: (() => {
          const v = parseFloat($("#nuevo_monto").val());
          if (isNaN(v) || v <= totalCancelado) return false;
          if (limite > 0 && v > disponible) return false;
          return true;
        })(),
      },
      {
        $el: $("#nuevo_tasa"),
        valido:
          $("#nuevo_tasa").val() !== "" &&
          parseFloat($("#nuevo_tasa").val()) >= 0,
      },
      {
        $el: $("#nuevo_cuotas"),
        valido:
          $("#nuevo_cuotas").val() !== "" &&
          parseInt($("#nuevo_cuotas").val()) >= 1,
      },
      {
        $el: $("#nuevo_frecuencia"),
        valido: Boolean($("#nuevo_frecuencia").val()),
      },
      {
        $el: $("#nuevo_amortizacion"),
        valido: Boolean($("#nuevo_amortizacion").val()),
      },
      {
        $el: $("#fecha_renovacion"),
        valido: Boolean($("#fecha_renovacion").val()),
      },
      {
        $el: $("#nuevo_seguro"),
        valido:
          $("#nuevo_seguro").val() !== "" &&
          parseFloat($("#nuevo_seguro").val()) >= 0,
      },
      {
        $el: $("#nuevo_gasto_cierre"),
        valido:
          $("#nuevo_gasto_cierre").val() !== "" &&
          parseFloat($("#nuevo_gasto_cierre").val()) >= 0,
      },
      {
        $el: $("#nuevo_mora"),
        valido:
          $("#nuevo_mora").val() !== "" &&
          parseFloat($("#nuevo_mora").val()) >= 0,
      },
    ];

    let todoValido = true;
    reglas.forEach((r) => {
      if (mostrarErrores) {
        r.$el
          .toggleClass("is-invalid", !r.valido)
          .toggleClass("is-valid", r.valido);
      }
      if (!r.valido) todoValido = false;
    });

    return todoValido;
  }

  // Validar campo individual al escribir o cambiar
  $("#formGenerarRenovacion").on("input change", "input, select", function () {
    if (prestamoActual) {
      validarFormularioRenovacion(true);
    }
  });
});
