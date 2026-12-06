<?php
session_start();

if (!isset($_SESSION['user_login_status']) || $_SESSION['user_login_status'] != 1) {
    header("Location: /sistema-prestamos/login.php");
    exit;
}

?>

<!DOCTYPE html>
<html lang="es">
<head>
    <?php
    include("../head.php")
    ?>
</head>
<body class="overflow-hidden">

    <div class="d-flex vh-100">
        <?php include("../bar.php"); ?>

        <div class="flex-grow-1 d-flex flex-column overflow-hidden" style="min-width: 0;">
            <header class="navbar navbar-light bg-white border-bottom px-4 py-2 shadow-sm flex-shrink-0">

                <div class="d-flex align-items-center">
                    <button class="btn btn-outline-secondary btn-sm me-3" id="btnToggleSidebar">
                        <i class="fas fa-bars"></i>
                    </button>
                    <h5 class="mb-0 fw-semibold text-secondary" id="tituloModuloActual">Cartera de Préstamos</h5>
                </div>
                <div class="text-muted small">
                    <i class="far fa-calendar-alt me-1"></i> <span id="fechaActual"></span>
                </div>
            </header>
            <main class="p-4 overflow-y-auto" id="contenedorVistas">
                <div class="contenedor">
                    <div class="card mb-3 shadow-sm">
                        <div class="card-body">
                            <div class="row g-3 align-items-end">
                                <div class="col-md-4">
                                    <label for="filtroGeneral" class="form-label fw-semibold">Buscar préstamo</label>
                                    <input type="search" id="filtroGeneral" class="form-control" placeholder="N.º préstamo, cliente o documento...">
                                </div>
                                <div class="col-md-3">
                                    <label for="filtroTipoPrestamo" class="form-label fw-semibold">Tipo de préstamo</label>
                                    <select id="filtroTipoPrestamo" class="form-select">
                                        <option value="">Todos</option>
                                    </select>
                                </div>
                                <div class="col-md-2">
                                    <label for="filtroEstado" class="form-label fw-semibold">Estado</label>
                                    <select id="filtroEstado" class="form-select">
                                        <option value="">Todos</option>
                                    </select>
                                </div>
                                <div class="col-md-1 d-grid">
                                    <button type="button" id="btnBuscar" class="btn btn-success">
                                        Buscar
                                    </button>
                                </div>
                                <div class="col-md-1 d-grid">
                                    <button type="button" id="btnLimpiarFiltros" class="btn btn-outline-secondary">
                                        Limpiar
                                    </button>
                                </div>
                                <div class="col-xxl-4 col-md-6 mt-3">
                                    <div class="d-flex justify-content-between">
                                        <label class="form-label fw-semibold mb-1">Rango de Capital Pendiente</label>
                                        <span id="etiquetaRangoCapitalPendiente" class="badge bg-primary fs-6">RD$ 0 - RD$ 500,000</span>
                                    </div>
                                    <div class="range-slider-container mt-2">
                                        <div class="slider-track" id="sliderTrack"></div>
                                        <input type="range" id="rangoMinCapitalPendiente" min="0" max="500000" step="5000" value="0">
                                        <input type="range" id="rangoMaxCapitalPendiente" min="0" max="500000" step="5000" value="500000">
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div class="table-responsive">
                        <table class="table table-hover table-bordered" id="tablaPrestamos">
                            <thead>
                                <tr>
                                    <th>ID</th>
                                    <th>N.º préstamo</th>
                                    <th>Cliente</th>
                                    <th>Documento</th>
                                    <th>Teléfono</th>
                                    <th>Tipo de préstamo</th>
                                    <th>Monto</th>
                                    <th>Capital pendiente</th>
                                    <th>Fecha de apertura</th>
                                    <th>Estado</th>
                                </tr>
                            </thead>
                            <tbody></tbody>
                        </table>
                    </div>
                </div>
            </main>
        </div>
    </div>

    <?php include("../scripts.php"); ?>
    <script src="../src/js/consultarPrestamos.js"></script>

</body>
</html>