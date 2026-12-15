<?php
session_start();
if (!isset($_SESSION['user_login_status']) || $_SESSION['user_login_status'] != 1) {
    header("Location: /sistema-prestamos/login.php");
    exit;
}
$ventana = "Renovaciones";
$tituloPagina = "Renovar Préstamo | CrediGest";
$prestamo_id_url = isset($_GET['prestamo_id']) ? (int)$_GET['prestamo_id'] : 0;
?>

<!DOCTYPE html>
<html lang="es">

<head>
    <title><?= $tituloPagina ?></title>
    <?php include '../head.php'; ?>
</head>

<body class="bg-light">

    <div class="d-flex vh-100">
        <?php include '../bar.php'; ?>

        <div class="flex-grow-1 d-flex flex-column overflow-hidden" style="min-width: 0;">

            <header class="navbar navbar-light bg-white border-bottom px-4 py-2 shadow-sm flex-shrink-0">
                <div class="d-flex align-items-center">
                    <button class="btn btn-outline-secondary btn-sm me-3" id="btnToggleSidebar">
                        <i class="fas fa-bars"></i>
                    </button>
                    <h5 class="mb-0 fw-semibold text-secondary" id="tituloModuloActual"><?= $ventana ?></h5>
                </div>
                <div class="text-muted small">
                    <i class="far fa-calendar-alt me-1"></i> <span id="fechaActual"></span>
                </div>
            </header>

            <main class="p-4 flex-grow-1 overflow-y-auto" id="contenedorVistas">
                <div class="contenedor">
                    <div class="container-fluid">

                        <!-- ENCABEZADO -->
                        <div class="d-flex justify-content-between align-items-center mb-3">
                            <div>
                                <h4 class="mb-0 fw-bold text-dark">
                                    <i class="fa-solid fa-arrows-rotate text-primary me-2"></i>Renovación de Préstamo
                                </h4>
                                <small class="text-muted">Liquide el saldo pendiente de un préstamo activo y genere un nuevo desembolso neto</small>
                            </div>
                            <div class="d-flex gap-2">
                                <a href="consultar.php" class="btn btn-outline-secondary btn-sm">
                                    <i class="fa-solid fa-clock-rotate-left me-1"></i> Historial de Renovaciones
                                </a>
                            </div>
                        </div>

                        <input type="hidden" id="prestamo_id_inicial" value="<?= $prestamo_id_url ?>">

                        <div class="row g-3">
                            <!-- ============================================================== -->
                            <!-- COLUMNA IZQUIERDA (6 cols): PRÉSTAMO ANTERIOR A LIQUIDAR        -->
                            <!-- ============================================================== -->
                            <div class="col-lg-6">
                                <!-- Buscador de Préstamo Activo -->
                                <div class="card border-0 shadow-sm mb-3">
                                    <div class="card-body py-2 px-3 position-relative">
                                        <label for="buscarPrestamoRenovar" class="form-label small fw-bold text-muted mb-1">
                                            1. Seleccionar Préstamo Activo a Renovar
                                        </label>
                                        <div class="input-group input-group-sm">
                                            <span class="input-group-text bg-white"><i class="fa-solid fa-magnifying-glass text-primary"></i></span>
                                            <input type="text" class="form-control" id="buscarPrestamoRenovar" placeholder="# Préstamo, cédula o nombre del cliente...">
                                            <button class="btn btn-primary" type="button" data-bs-toggle="modal" data-bs-target="#modalPrestamosRenovar">
                                                Ver Activos
                                            </button>
                                        </div>
                                        <div id="resultadosBusquedaRenovar" class="list-group position-absolute shadow-sm mt-1" style="z-index: 1050; width: 95%; display: none;"></div>
                                    </div>
                                </div>

                                <!-- Ficha del Cliente y Crédito Disponible -->
                                <div class="card border-0 shadow-sm mb-3 d-none" id="cardClienteRenovacion">
                                    <div class="card-header bg-dark text-white py-2 d-flex justify-content-between align-items-center">
                                        <span class="fw-bold small">
                                            <i class="fa-solid fa-user-check text-info me-1"></i>
                                            Préstamo #<span id="ren_num_prestamo">-</span> · <span id="ren_cliente_nombre">-</span>
                                        </span>
                                        <span class="badge bg-info text-dark" id="ren_cliente_cedula">-</span>
                                    </div>
                                    <div class="card-body py-2 px-3 bg-white">
                                        <div class="row text-center g-2 small">
                                            <div class="col-4 border-end">
                                                <span class="text-muted d-block">Monto Original</span>
                                                <strong id="ren_monto_original">RD$ 0.00</strong>
                                            </div>
                                            <div class="col-4 border-end">
                                                <span class="text-muted d-block">Límite Crédito</span>
                                                <strong class="text-primary" id="ren_limite_credito">RD$ 0.00</strong>
                                            </div>
                                            <div class="col-4">
                                                <span class="text-muted d-block">Disponible al Renovar</span>
                                                <strong class="text-success" id="ren_credito_disponible">RD$ 0.00</strong>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                <!-- Liquidación del Préstamo Anterior (total_saldo_cancelado) -->
                                <div class="card border-0 shadow-sm mb-3">
                                    <div class="card-header bg-white py-2 d-flex justify-content-between align-items-center">
                                        <h6 class="mb-0 fw-bold small text-danger">
                                            <i class="fa-solid fa-calculator me-1"></i> Liquidación de Deuda Actual
                                        </h6>
                                        <div class="form-check form-switch mb-0 small">
                                            <input class="form-check-input" type="checkbox" id="checkIncluirInteresVigente" checked>
                                            <label class="form-check-label text-muted" for="checkIncluirInteresVigente">Incluir cargos vencidos/corte</label>
                                        </div>
                                    </div>
                                    <div class="card-body p-3 small">
                                        <div class="d-flex justify-content-between mb-1">
                                            <span class="text-muted">Capital Pendiente por Amortizar:</span>
                                            <strong id="liq_capital">RD$ 0.00</strong>
                                        </div>
                                        <div class="d-flex justify-content-between mb-1">
                                            <span class="text-muted">Mora Acumulada Pendiente:</span>
                                            <strong class="text-danger" id="liq_mora">RD$ 0.00</strong>
                                        </div>
                                        <div class="d-flex justify-content-between mb-1">
                                            <span class="text-muted">Interés / Seguro / G. Cierre Vencidos:</span>
                                            <strong id="liq_otros">RD$ 0.00</strong>
                                        </div>
                                        <hr class="my-2">
                                        <div class="d-flex justify-content-between fs-6">
                                            <span class="fw-bold text-dark">Total Saldo Cancelado:</span>
                                            <strong class="text-danger" id="liq_total_cancelado">RD$ 0.00</strong>
                                        </div>
                                    </div>
                                </div>

                                <!-- DataTable de Cuotas Pendientes que se van a Saldar -->
                                <div class="card border-0 shadow-sm">
                                    <div class="card-header bg-white py-2">
                                        <h6 class="mb-0 fw-bold small"><i class="fa-solid fa-list-check text-secondary me-1"></i> Cuotas Pendientes a Saldar</h6>
                                    </div>
                                    <div class="card-body p-2">
                                        <div class="table-responsive">
                                            <table class="table table-sm table-hover align-middle w-100 small" id="dtCuotasLiquidar">
                                                <thead class="table-light">
                                                    <tr>
                                                        <th class="text-center">#</th>
                                                        <th>Vencimiento</th>
                                                        <th class="text-end">Capital</th>
                                                        <th class="text-end">Mora</th>
                                                        <th class="text-end">Balance</th>
                                                        <th class="text-center">Estado</th>
                                                    </tr>
                                                </thead>
                                                <tbody></tbody>
                                            </table>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <!-- ============================================================== -->
                            <!-- COLUMNA DERECHA (6 cols): NUEVO PRÉSTAMO Y DESEMBOLSO NETO     -->
                            <!-- ============================================================== -->
                            <div class="col-lg-6">
                                <div class="card border-0 shadow-sm border-top border-primary border-4">
                                    <div class="card-header bg-white py-2 d-flex justify-content-between align-items-center">
                                        <h6 class="mb-0 fw-bold text-primary"><i class="fa-solid fa-file-signature me-1"></i> 2. Condiciones del Nuevo Préstamo</h6>
                                        <span class="badge bg-light text-dark border"><?= date('d/m/Y') ?></span>
                                    </div>

                                    <form id="formGenerarRenovacion" novalidate>
                                        <input type="hidden" id="ren_prestamo_anterior_id" name="prestamo_anterior_id" value="0">
                                        <input type="hidden" id="ren_cliente_id" name="clientes_id" value="0">
                                        <input type="hidden" id="ren_total_saldo_cancelado" name="total_saldo_cancelado" value="0">
                                        <input type="hidden" id="ren_desembolso_final" name="desembolso_final" value="0">

                                        <div class="card-body p-3">
                                            <div class="row g-2 mb-3">
                                                <div class="col-md-6">
                                                    <label for="nuevo_monto" class="form-label small fw-bold">Nuevo Monto Solicitado (RD$) *</label>
                                                    <input type="number" step="0.01" min="1" class="form-control form-control-sm fw-bold text-primary" id="nuevo_monto" name="monto" placeholder="0.00" required disabled>
                                                    <div class="form-text small" id="ayudaNuevoMonto">Debe superar el saldo cancelado.</div>
                                                </div>
                                                <div class="col-md-3">
                                                    <label for="nuevo_tasa" class="form-label small fw-semibold">Tasa (%) *</label>
                                                    <input type="number" step="0.01" min="0" class="form-control form-control-sm" id="nuevo_tasa" name="tasa" required disabled>
                                                </div>
                                                <div class="col-md-3">
                                                    <label for="nuevo_cuotas" class="form-label small fw-semibold">Cuotas *</label>
                                                    <input type="number" min="1" class="form-control form-control-sm" id="nuevo_cuotas" name="cantidad_cuotas" required disabled>
                                                </div>

                                                <div class="col-md-4">
                                                    <label for="nuevo_frecuencia" class="form-label small fw-semibold">Frecuencia *</label>
                                                    <select class="form-select form-select-sm" id="nuevo_frecuencia" name="tipos_cuotas_id" required disabled></select>
                                                </div>
                                                <div class="col-md-4">
                                                    <label for="nuevo_amortizacion" class="form-label small fw-semibold">Amortización *</label>
                                                    <select class="form-select form-select-sm" id="nuevo_amortizacion" name="tipo_amortizacion" required disabled>
                                                       
                                                    </select>
                                                </div>
                                                <div class="col-md-4">
                                                    <label for="fecha_renovacion" class="form-label small fw-semibold">Fecha Renovación *</label>
                                                    <input type="date" class="form-control form-control-sm" id="fecha_renovacion" name="fecha_renovacion" value="<?= date('Y-m-d') ?>" required disabled>
                                                </div>

                                                <div class="col-md-4">
                                                    <label for="nuevo_seguro" class="form-label small fw-semibold">Seguro (RD$)</label>
                                                    <input type="number" step="0.01" min="0" class="form-control form-control-sm" id="nuevo_seguro" name="seguro" value="0.00" disabled>
                                                </div>
                                                <div class="col-md-4">
                                                    <label for="nuevo_gasto_cierre" class="form-label small fw-semibold">Gasto Cierre (RD$)</label>
                                                    <input type="number" step="0.01" min="0" class="form-control form-control-sm" id="nuevo_gasto_cierre" name="gasto_cierre" value="0.00" disabled>
                                                </div>
                                                <div class="col-md-4">
                                                    <label for="nuevo_mora" class="form-label small fw-semibold">Mora (% o RD$)</label>
                                                    <input type="number" step="0.01" min="0" class="form-control form-control-sm" id="nuevo_mora" name="valor_mora" value="5.00" disabled>
                                                </div>
                                            </div>

                                            <!-- Resumen Financiero de la Renovación (Tabla renovaciones) -->
                                            <div class="bg-light rounded border p-3 mb-3 small">
                                                <div class="d-flex justify-content-between mb-1">
                                                    <span class="text-muted">(+) Nuevo Capital Aprobado:</span>
                                                    <strong class="text-primary" id="res_nuevo_capital">RD$ 0.00</strong>
                                                </div>
                                                <div class="d-flex justify-content-between mb-1">
                                                    <span class="text-muted">(-) Saldo Préstamo Anterior Cancelado:</span>
                                                    <strong class="text-danger" id="res_saldo_cancelado">- RD$ 0.00</strong>
                                                </div>
                                                <hr class="my-2">
                                                <div class="d-flex justify-content-between align-items-center fs-5">
                                                    <span class="fw-bold text-dark">Desembolso Neto a Entregar:</span>
                                                    <strong class="text-success" id="res_desembolso_final">RD$ 0.00</strong>
                                                </div>
                                            </div>

                                            <div class="d-flex gap-2">
                                                <button type="button" class="btn btn-outline-primary btn-sm fw-semibold" id="btnPrevisualizarCuotasRenovacion" disabled>
                                                    <i class="fa-solid fa-table-list me-1"></i> Previsualizar Cuotas
                                                </button>
                                                <button type="submit" class="btn btn-success fw-bold flex-grow-1" id="btnProcesarRenovacion" disabled>
                                                    <i class="fa-solid fa-check-double me-1"></i> Procesar Renovación
                                                </button>
                                            </div>
                                        </div>
                                    </form>
                                </div>
                            </div>
                        </div>

                    </div>
                </div>
            </main>
        </div>
    </div>

    <!-- MODAL: PRÉSTAMOS ACTIVOS PARA RENOVAR (DATATABLE + DOBLE CLIC) -->
    <div class="modal fade" id="modalPrestamosRenovar" tabindex="-1" aria-hidden="true">
        <div class="modal-dialog modal-lg modal-dialog-centered">
            <div class="modal-content">
                <div class="modal-header bg-dark text-white py-2">
                    <h6 class="modal-title"><i class="fa-solid fa-hand-holding-dollar me-2"></i>Seleccione Préstamo Activo a Renovar</h6>
                    <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
                </div>
                <div class="modal-body">
                    <div class="input-group input-group-sm mb-3">
                        <span class="input-group-text bg-white"><i class="fa-solid fa-magnifying-glass text-primary"></i></span>
                        <input type="text" class="form-control" id="buscadorModalRenovar" placeholder="Filtrar por # préstamo, cédula o cliente...">
                        <span class="input-group-text bg-light text-muted small">Doble clic para elegir</span>
                    </div>
                    <div class="table-responsive">
                        <table class="table table-sm table-hover align-middle w-100 small" id="dtPrestamosActivosRenovar" style="cursor: pointer;">
                            <thead class="table-light">
                                <tr>
                                    <th># Préstamo</th>
                                    <th>Cédula</th>
                                    <th>Cliente</th>
                                    <th class="text-end">Cap. Pendiente</th>
                                    <th class="text-center">Cuotas Venc.</th>
                                </tr>
                            </thead>
                            <tbody></tbody>
                        </table>
                    </div>
                </div>
            </div>
        </div>
    </div>

    <!-- MODAL: PREVISUALIZACIÓN DE TABLA DE AMORTIZACIÓN NUEVA -->
    <div class="modal fade" id="modalPreviaAmortizacion" tabindex="-1" aria-hidden="true">
        <div class="modal-dialog modal-lg modal-dialog-centered">
            <div class="modal-content">
                <div class="modal-header bg-primary text-white py-2">
                    <h6 class="modal-title"><i class="fa-solid fa-calendar-check me-2"></i>Plan de Pagos del Nuevo Préstamo</h6>
                    <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
                </div>
                <div class="modal-body">
                    <div class="table-responsive">
                        <table class="table table-sm table-bordered align-middle w-100 small" id="dtPreviaAmortizacion">
                            <thead class="table-light">
                                <tr>
                                    <th class="text-center">#</th>
                                    <th>Fecha Pago</th>
                                    <th class="text-end">Capital</th>
                                    <th class="text-end">Interés</th>
                                    <th class="text-end">Seguro</th>
                                    <th class="text-end">G. Cierre</th>
                                    <th class="text-end">Valor Cuota</th>
                                    <th class="text-end">Saldo Capital</th>
                                </tr>
                            </thead>
                            <tbody></tbody>
                        </table>
                    </div>
                </div>
            </div>
        </div>
    </div>

    <?php include '../scripts.php'; ?>
    <script src="../src/js/renovacionPrestamo.js"></script>
</body>

</html>