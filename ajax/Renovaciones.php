<?php
session_start();
header('Content-Type: application/json; charset=utf-8');

if (!isset($_SESSION['user_login_status']) || $_SESSION['user_login_status'] != 1) {
    echo json_encode(['status' => 'error', 'message' => 'Sesión expirada.']);
    exit;
}

require_once '../config/conexion.php';
require_once '../funciones.php';


$con = new DB();
$usuario_id = (int)($_SESSION['id_usuario'] ?? $_SESSION['user_id'] ?? 1);

// =========================================================================
// 1. OBTENER FRECUENCIAS DE PAGO (tipos_cuotas)
// =========================================================================
if (isset($_POST['getTiposCuotas'])) {
    $frecuencias = $con->select("SELECT id_tipo_cuota, descripcion, dias FROM tipos_cuotas ORDER BY dias ASC") ?? [];
    echo json_encode(['status' => 'ok', 'data' => $frecuencias]);
    exit;
}

// =========================================================================
// 2. OBTENER PRÉSTAMO Y CÁLCULO DE LIQUIDACIÓN PARA RENOVAR
// =========================================================================
if (isset($_POST['obtenerPrestamoRenovar'])) {
    $id_prestamo = (int)($_POST['id_prestamo'] ?? 0);
    $fecha_corte = $_POST['fecha'] ?? date('Y-m-d');

    if ($id_prestamo <= 0) {
        echo json_encode(['status' => 'error', 'message' => 'ID de préstamo inválido.']);
        exit;
    }

    // Actualizar moras al día de corte antes de liquidar
    actualizarMorasVencidas($con, $id_prestamo, $fecha_corte);

    $rows = $con->select("
        SELECT p.*,
               c.numero_documento, CONCAT(c.nombres_cliente, ' ', c.apellidos_clientes) AS cliente,
               c.limite_credito,
               tc.descripcion AS frecuencia, tc.dias AS dias_frecuencia
        FROM prestamos p
        INNER JOIN clientes c ON p.clientes_id = c.id_cliente
        INNER JOIN tipos_cuotas tc ON p.tipos_cuotas_id = tc.id_tipo_cuota
        WHERE p.id_prestamos = ? AND p.estado = 1
    ", "i", [$id_prestamo]);

    if (empty($rows)) {
        echo json_encode(['status' => 'error', 'message' => 'El préstamo no existe o ya no está activo.']);
        exit;
    }

    $prestamo = $rows[0];

    // Calcular otros préstamos activos del mismo cliente para validar su límite de crédito real
    $otrosActivos = $con->select("
        SELECT COALESCE(SUM(capital_pendiente), 0) AS deuda_otros
        FROM prestamos
        WHERE clientes_id = ? AND estado = 1 AND id_prestamos <> ?
    ", "ii", [(int)$prestamo['clientes_id'], $id_prestamo])[0];

    $prestamo['deuda_otros_prestamos'] = (float)$otrosActivos['deuda_otros'];

    $cuotas = $con->select("
        SELECT *
        FROM prestamos_cuotas
        WHERE prestamos_id = ? AND balance > 0
        ORDER BY numero_cuota ASC
    ", "i", [$id_prestamo]) ?? [];

    echo json_encode([
        'status'   => 'ok',
        'prestamo' => $prestamo,
        'cuotas'   => $cuotas
    ]);
    exit;
}

// =========================================================================
// 3. PROCESAR RENOVACIÓN (TRANSACCIÓN ATÓMICA)
// =========================================================================
if (isset($_POST['procesarRenovacion'])) {
    $prestamo_anterior_id  = (int)($_POST['prestamo_anterior_id'] ?? 0);
    $clientes_id           = (int)($_POST['clientes_id'] ?? 0);
    $fecha_renovacion      = $_POST['fecha_renovacion'] ?? date('Y-m-d');
    $incluir_cargos_corte  = (int)($_POST['incluir_cargos_corte'] ?? 1);

    // Parámetros del nuevo préstamo
    $nuevo_monto        = round((float)($_POST['monto'] ?? 0), 2);
    $nueva_tasa         = isset($_POST['tasa']) && $_POST['tasa'] !== '' ? round((float)$_POST['tasa'], 2) : -1;
    $cantidad_cuotas    = (int)($_POST['cantidad_cuotas'] ?? 0);
    $tipos_cuotas_id    = (int)($_POST['tipos_cuotas_id'] ?? 0);
    $tipos_amortizacion_id  = (int)($_POST['tipo_amortizacion'] ?? 0);
    $seguro_total       = isset($_POST['seguro']) && $_POST['seguro'] !== '' ? round((float)$_POST['seguro'], 2) : -1;
    $gasto_cierre_total = isset($_POST['gasto_cierre']) && $_POST['gasto_cierre'] !== '' ? round((float)$_POST['gasto_cierre'], 2) : -1;
    $valor_mora         = isset($_POST['valor_mora']) && $_POST['valor_mora'] !== '' ? round((float)$_POST['valor_mora'], 2) : -1;

    if (
        $prestamo_anterior_id <= 0 ||
        $nuevo_monto <= 0 ||
        $nueva_tasa < 0 ||
        $cantidad_cuotas <= 0 ||
        $tipos_cuotas_id <= 0 ||
        !in_array($tipos_amortizacion_id, [1, 2, 3], true) ||
        $fecha_renovacion === '' ||
        $seguro_total < 0 ||
        $gasto_cierre_total < 0 ||
        $valor_mora < 0
    ) {
        echo json_encode(['status' => 'error', 'message' => 'Todos los campos de las condiciones del nuevo préstamo son obligatorios y deben tener valores válidos.']);
        exit;
    }

    if ($prestamo_anterior_id <= 0 || $nuevo_monto <= 0 || $cantidad_cuotas <= 0 || $tipos_cuotas_id <= 0) {
        echo json_encode(['status' => 'error', 'message' => 'Complete todos los campos obligatorios del nuevo préstamo.']);
        exit;
    }

    try {
        $con->beginTransaction();

        // 1. Verificar préstamo anterior y actualizar moras a la fecha de renovación
        actualizarMorasVencidas($con, $prestamo_anterior_id, $fecha_renovacion);

        $antRows = $con->select("
            SELECT p.*, c.limite_credito
            FROM prestamos p
            INNER JOIN clientes c ON p.clientes_id = c.id_cliente
            WHERE p.id_prestamos = ? AND p.estado = 1
            FOR UPDATE
        ", "i", [$prestamo_anterior_id]);

        if (empty($antRows)) {
            throw new Exception("El préstamo anterior ya fue saldado o no está activo.");
        }
        $ant = $antRows[0];
        $clientes_id = (int)$ant['clientes_id'];

        // Validar límite de crédito del cliente
        $otrosActivos = $con->select("
            SELECT COALESCE(SUM(capital_pendiente), 0) AS deuda_otros
            FROM prestamos
            WHERE clientes_id = ? AND estado = 1 AND id_prestamos <> ?
        ", "ii", [$clientes_id, $prestamo_anterior_id])[0];

        $creditoDisponible = (float)$ant['limite_credito'] - (float)$otrosActivos['deuda_otros'];
        if ((float)$ant['limite_credito'] > 0 && $nuevo_monto > $creditoDisponible) {
            throw new Exception("El nuevo monto (RD$ " . number_format($nuevo_monto, 2) . ") excede el crédito disponible del cliente (RD$ " . number_format($creditoDisponible, 2) . ").");
        }

        // 2. Calcular liquidación exacta del préstamo anterior
        $cuotasPend = $con->select("
            SELECT * FROM prestamos_cuotas
            WHERE prestamos_id = ? AND balance > 0
            ORDER BY numero_cuota ASC
            FOR UPDATE
        ", "i", [$prestamo_anterior_id]) ?? [];

        $liq_capital = 0.00;
        $liq_mora    = 0.00;
        $liq_otros   = 0.00;

        foreach ($cuotasPend as $idx => $c) {
            $pCap = max(0, round((float)$c['capital'] - (float)$c['capital_pagado'], 2));
            $pMor = max(0, round((float)$c['mora_acumulada'] - (float)$c['mora_pagada'], 2));
            $pInt = max(0, round((float)$c['interes'] - (float)$c['interes_pagado'], 2));
            $pSeg = max(0, round((float)$c['seguro'] - (float)$c['seguro_pagado'], 2));
            $pGc  = max(0, round((float)$c['gasto_cierre'] - (float)$c['gasto_cierre_pagado'], 2));

            $liq_capital = round($liq_capital + $pCap, 2);
            $liq_mora    = round($liq_mora + $pMor, 2);

            // Si está vencida, parcial o es la cuota corriente del corte y el switch está activo, se incluyen cargos
            if ($incluir_cargos_corte === 1 && ($c['estado'] === 'Vencida' || $c['estado'] === 'Parcial' || $idx === 0)) {
                $liq_otros = round($liq_otros + $pInt + $pSeg + $pGc, 2);
            }
        }

        $total_saldo_cancelado = round($liq_capital + $liq_mora + $liq_otros, 2);
        $desembolso_final      = round($nuevo_monto - $total_saldo_cancelado, 2);

        if ($desembolso_final <= 0) {
            throw new Exception("El nuevo monto debe ser mayor al saldo total cancelado (RD$ " . number_format($total_saldo_cancelado, 2) . ") para generar un desembolso neto positivo.");
        }

        // 3. Saldar cuotas del préstamo anterior y cerrar préstamo anterior (estado = 0)
        foreach ($cuotasPend as $c) {
            $con->update("
                UPDATE prestamos_cuotas
                SET capital_pagado = capital,
                    mora_pagada = mora_acumulada,
                    interes_pagado = interes,
                    seguro_pagado = seguro,
                    gasto_cierre_pagado = gasto_cierre,
                    balance = 0.00,
                    estado = 'Pagada'
                WHERE id_prestamo_cuota = ?
            ", "i", [(int)$c['id_prestamo_cuota']]);
        }

        $con->update("
            UPDATE prestamos
            SET capital_pendiente = 0.00, estado = 2, usuario_modificacion_id = ?
            WHERE id_prestamos = ?
        ", "ii", [$usuario_id, $prestamo_anterior_id]);

        // 4. Obtener frecuencia y parámetros heredados del préstamo anterior
        $tcRow = $con->select("SELECT dias FROM tipos_cuotas WHERE id_tipo_cuota = ?", "i", [$tipos_cuotas_id]);
        if (empty($tcRow)) {
            throw new Exception("Frecuencia de pago no válida.");
        }
        $diasFrecuencia = max(1, (int)$tcRow[0]['dias']);

        // Heredamos configuración operativa del préstamo anterior (o valores por defecto)
        $incluye_sabado          = (int)($ant['incluye_sabado'] ?? 1);
        $incluye_domingo         = (int)($ant['incluye_domingo'] ?? 0);
        $gasto_cierre_financiado = (int)($ant['gasto_cierre_financiado'] ?? 1);
        $tipos_prestamos_id      = (int)($ant['tipos_prestamos_id'] ?? 1);

        // Banderas booleanas (tinyint(1)) según tus columnas `mora` y `seguro`
        $tiene_mora   = ($valor_mora > 0) ? 1 : 0;
        $tiene_seguro = ($seguro_total > 0) ? 1 : 0;

        // En renovación, el desembolso real entregado es $desembolso_final (o si gasto cierre no es financiado, se descuenta)
        $desembolso_prestamo = ($gasto_cierre_financiado === 0)
            ? round($desembolso_final - $gasto_cierre_total, 2)
            : $desembolso_final;

        if ($desembolso_prestamo <= 0) {
            throw new Exception("El desembolso neto luego de gastos de cierre debe ser mayor a RD$ 0.00.");
        }

        // Calcular fechas (fecha_primer_pago = primera cuota) y tabla de amortización
        $tasaPeriodo = ($nueva_tasa / 100);
        $seguroCuota = round($seguro_total / $cantidad_cuotas, 2);
        $gcCuota     = ($gasto_cierre_financiado === 1) ? round($gasto_cierre_total / $cantidad_cuotas, 2) : 0.00;

        $planCuotas        = [];
        $saldoCap          = $nuevo_monto;
        $cuotaBase         = 0.00;
        $fecha_primer_pago = date('Y-m-d', strtotime($fecha_renovacion . " + " . $diasFrecuencia . " days"));

        // 1 = Cuota Fija | 2 = Capital Fijo | 3 = Interés Simple
        if ($tipos_amortizacion_id === 1) {
            if ($tasaPeriodo > 0) {
                $factor    = pow(1 + $tasaPeriodo, $cantidad_cuotas);
                $cuotaBase = round($nuevo_monto * (($tasaPeriodo * $factor) / ($factor - 1)), 2);
            } else {
                $cuotaBase = round($nuevo_monto / $cantidad_cuotas, 2);
            }
        }

        for ($i = 1; $i <= $cantidad_cuotas; $i++) {
            $fechaPago = date('Y-m-d', strtotime($fecha_renovacion . " + " . ($diasFrecuencia * $i) . " days"));

            // Ajustar fin de semana si incluye_sabado / incluye_domingo están desactivados
            $diaSemana = (int)date('N', strtotime($fechaPago)); // 6 = Sábado, 7 = Domingo
            if ($diaSemana === 6 && $incluye_sabado === 0) {
                $fechaPago = date('Y-m-d', strtotime($fechaPago . " + " . ($incluye_domingo === 0 ? 2 : 1) . " days"));
            } elseif ($diaSemana === 7 && $incluye_domingo === 0) {
                $fechaPago = date('Y-m-d', strtotime($fechaPago . " + 1 day"));
            }

            if ($i === 1) {
                $fecha_primer_pago = $fechaPago;
            }

            if ($tipos_amortizacion_id === 1) {
                $interes = round($saldoCap * $tasaPeriodo, 2);
                $capital = ($i === $cantidad_cuotas) ? $saldoCap : round($cuotaBase - $interes, 2);
            } elseif ($tipos_amortizacion_id === 2) {
                $capital = ($i === $cantidad_cuotas) ? $saldoCap : round($nuevo_monto / $cantidad_cuotas, 2);
                $interes = round($saldoCap * $tasaPeriodo, 2);
            } else {
                $capital = ($i === $cantidad_cuotas) ? $saldoCap : round($nuevo_monto / $cantidad_cuotas, 2);
                $interes = round($nuevo_monto * $tasaPeriodo, 2);
            }

            $saldoCap   = max(0, round($saldoCap - $capital, 2));
            $valorCuota = round($capital + $interes + $seguroCuota + $gcCuota, 2);

            $planCuotas[] = [
                'numero_cuota' => $i,
                'fecha_pago'   => $fechaPago,
                'capital'      => $capital,
                'interes'      => $interes,
                'seguro'       => $seguroCuota,
                'gasto_cierre' => $gcCuota,
                'valor_cuota'  => $valorCuota,
                'saldo_cap'    => $saldoCap
            ];
        }

        // 5. INSERT exacto según las 23 columnas activas de tu tabla `prestamos`
        // numero_prestamo va en 0 para que actúe tu trigger `trg_prestamos_numero_auto`
        $con->insert("
            INSERT INTO prestamos (
                numero_prestamo, monto, plazos, tasa,
                incluye_sabado, incluye_domingo, mora, valor_mora,
                seguro, valor_seguro, gasto_cierre, gasto_cierre_financiado,
                desembolso, fecha_apertura, fecha_primer_pago, capital_pendiente,
                estado, tipos_prestamos_id, clientes_id, tipos_cuotas_id,
                tipos_amortizacion_id, usuario_creacion_id
            ) VALUES (0, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?)
        ", "didiiididddissdiiiii", [
            $nuevo_monto,             // 1.  monto (d)
            $cantidad_cuotas,         // 2.  plazos (i)
            $nueva_tasa,              // 3.  tasa (d)
            $incluye_sabado,          // 4.  incluye_sabado (i)
            $incluye_domingo,         // 5.  incluye_domingo (i)
            $tiene_mora,              // 6.  mora (i)
            $valor_mora,              // 7.  valor_mora (d)
            $tiene_seguro,            // 8.  seguro (i)
            $seguro_total,            // 9.  valor_seguro (d)
            $gasto_cierre_total,      // 10. gasto_cierre (d)
            $gasto_cierre_financiado, // 11. gasto_cierre_financiado (i)
            $desembolso_prestamo,     // 12. desembolso (d)
            $fecha_renovacion,        // 13. fecha_apertura (s)
            $fecha_primer_pago,       // 14. fecha_primer_pago (s)
            $nuevo_monto,             // 15. capital_pendiente (d)
            // estado = 1 (fijo en SQL)
            $tipos_prestamos_id,      // 16. tipos_prestamos_id (i)
            $clientes_id,             // 17. clientes_id (i)
            $tipos_cuotas_id,         // 18. tipos_cuotas_id (i)
            $tipos_amortizacion_id,   // 19. tipos_amortizacion_id (i)
            $usuario_id               // 20. usuario_creacion_id (i)
        ]);

        $nuevoPrestamoId       = (int)$con->select("SELECT LAST_INSERT_ID() AS id")[0]['id'];
        $nuevo_numero_prestamo = $con->select("SELECT numero_prestamo FROM prestamos WHERE id_prestamos = ?", "i", [$nuevoPrestamoId])[0]['numero_prestamo'];

        // Insertar cuotas del nuevo préstamo
        foreach ($planCuotas as $pc) {
            $con->insert("
                INSERT INTO prestamos_cuotas (
                    numero_cuota, fecha_pago, capital, interes, seguro, gasto_cierre,
                    valor_cuota, balance, estado, prestamos_id
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Pendiente', ?)
            ", "isddddddi", [
                $pc['numero_cuota'],
                $pc['fecha_pago'],
                $pc['capital'],
                $pc['interes'],
                $pc['seguro'],
                $pc['gasto_cierre'],
                $pc['valor_cuota'],
                $pc['valor_cuota'],
                $nuevoPrestamoId
            ]);
        }

        // 6. Registrar en tu tabla `renovaciones`
        $con->insert("
            INSERT INTO renovaciones (
                fecha_renovacion, total_saldo_cancelado, desembolso_final, prestamos_id, usuario_creacion_id
            ) VALUES (?, ?, ?, ?, ?)
        ", "sddii", [
            $fecha_renovacion,
            $total_saldo_cancelado,
            $desembolso_final,
            $nuevoPrestamoId,
            $usuario_id
        ]);

        $renovacionId = (int)$con->select("SELECT LAST_INSERT_ID() AS id")[0]['id'];

        $con->commit();

        echo json_encode([
            'status'                => 'ok',
            'renovacion_id'         => $renovacionId,
            'nuevo_prestamo_id'     => $nuevoPrestamoId,
            'nuevo_numero_prestamo' => $nuevo_numero_prestamo,
            'anterior_numero'       => $ant['numero_prestamo'],
            'total_saldo_cancelado' => $total_saldo_cancelado,
            'desembolso_final'      => $desembolso_final
        ]);
    } catch (Exception $e) {
        $con->rollback();
        echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
    }
    exit;
}
