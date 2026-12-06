<?php

session_start();
require_once __DIR__ . '/../config/conexion.php';
require_once "../funciones.php";

if (isset($_POST['getTipoPrestamo'])) {
    $con = new DB();
    $tipos_prestamos = $con->select("SELECT * FROM tipos_prestamos WHERE estado = 1");
    echo json_encode(array('data' => $tipos_prestamos));
}

if (isset($_POST['getTipoAmortizacion'])) {
    $con = new DB();
    $tipos_amortizacion = $con->select("SELECT * FROM tipos_amortizacion WHERE estado = 1");
    echo json_encode(array('data' => $tipos_amortizacion));
}

if (isset($_POST['getTipoCuota'])) {
    $con = new DB();
    // Nota: En prestamos_3.sql la tabla tipos_cuotas no tiene columna 'estado'
    $tipos_cuotas = $con->select("SELECT * FROM tipos_cuotas");
    echo json_encode(array('data' => $tipos_cuotas));
}


if (isset($_POST['guardarPrestamo'])) {
    header('Content-Type: application/json; charset=utf-8');

    $con = new DB();
    $id_usuario = $_SESSION['id_usuario'] ?? null; // Asegúrate de que el usuario esté autenticado y la sesión esté iniciada
    try {
        $clientes_id = (int) $_POST['clientes_id'];
        $monto = (float) $_POST['monto'];
        $cuotas = json_decode($_POST['cuotas'], true);

        if ($clientes_id <= 0 || $monto <= 0 || empty($cuotas)) {
            echo json_encode(['status' => 'error', 'message' => 'Datos incompletos o proyección de cuotas vacía.']);
            exit;
        }

        // 1. Validar límite de crédito disponible usando tu método select()


        $credito = deudaActivaCliente($clientes_id, $con);

        if (empty($credito)) {
            echo json_encode(['status' => 'error', 'message' => 'El cliente seleccionado no existe.']);
            exit;
        }

        $disponible = (float) $credito[0]['limite_credito'] - (float) $credito[0]['deuda_activa'];
        if ($monto > $disponible) {
            echo json_encode([
                'status' => 'error',
                'message' => 'El monto excede el crédito disponible del cliente (RD$ ' . number_format($disponible, 2) . ').'
            ]);
            exit;
        }

        // 2. Iniciar transacción en mysqli
        $con->beginTransaction();

        $sqlPrestamo = "INSERT INTO prestamos (
            clientes_id, tipos_prestamos_id, tipos_amortizacion_id, tipos_cuotas_id,
            monto, capital_pendiente, tasa, plazos,
            fecha_apertura, fecha_primer_pago,
            gasto_cierre, gasto_cierre_financiado,
            seguro, valor_seguro, mora, valor_mora,
            incluye_sabado, incluye_domingo, desembolso, estado, usuario_creacion_id
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)";

        $paramsPrestamo = [
            $clientes_id,
            (int) $_POST['tipos_prestamos_id'],
            (int) $_POST['tipos_amortizacion_id'],
            (int) $_POST['tipos_cuotas_id'],
            $monto,
            $monto, // capital_pendiente inicial = monto
            (float) $_POST['tasa'],
            (int) $_POST['plazos'],
            $_POST['fecha_apertura'],
            $_POST['fecha_primer_pago'],
            (float) $_POST['gasto_cierre'],
            (int) $_POST['gasto_cierre_financiado'],
            (int) $_POST['seguro'],
            (float) $_POST['valor_seguro'],
            (int) $_POST['mora'],
            (float) $_POST['valor_mora'],
            (int) $_POST['incluye_sabado'],
            (int) $_POST['incluye_domingo'],
            (float) $_POST['desembolso'],
            $id_usuario
        ];

        // Tipos: 4 enteros (iiii) + 3 decimales (ddd) + 1 entero (i) + 2 fechas (ss) + 1 decimal (d) + 2 enteros (ii) + 1 decimal (d) + 1 entero (i) + 1 decimal (d) + 2 enteros (ii) + 1 decimal (d)
        // 20 caracteres en total:
        $tiposPrestamo = "iiiidddissdiididiidi";

        $filasInsertadas = $con->insert($sqlPrestamo, $tiposPrestamo, $paramsPrestamo);
        $idPrestamo = $con->getLastInsertId();

        if ($filasInsertadas <= 0 || $idPrestamo <= 0) {
            throw new Exception("No se pudo registrar la cabecera del préstamo.");
        }

        // 3. Insertar detalle de cuotas
        $sqlCuota = "INSERT INTO prestamos_cuotas (
            prestamos_id, numero_cuota, fecha_pago,
            capital, interes, seguro, gasto_cierre,
            valor_cuota, balance, estado
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pendiente')";

        foreach ($cuotas as $c) {
            $valorCuota = (float) $c['valor_cuota'];
            $paramsCuota = [
                $idPrestamo,
                (int) $c['numero_cuota'],
                $c['fecha_pago'],
                (float) $c['capital'],
                (float) $c['interes'],
                (float) $c['seguro'],
                (float) $c['gasto_cierre'],
                $valorCuota,
                $valorCuota // balance inicial = valor_cuota
            ];

            // Tipos: 2 enteros (ii) + 1 fecha (s) + 6 decimales (dddddd)
            $con->insert($sqlCuota, "iisdddddd", $paramsCuota);
        }

        // 4. Confirmar toda la operación
        $con->commit();

        //$con->rollback();
        echo json_encode([
            'status' => 'ok',
            'id_prestamo' => $idPrestamo,
            'message' => "Préstamo registrado correctamente con " . count($cuotas) . " cuotas."
        ]);

    } catch (Exception $e) {
        $con->rollback();
        echo json_encode([
            'status' => 'error',
            'message' => 'Error al guardar el préstamo: ' . $e->getMessage()
        ]);
    }
    exit;
}

