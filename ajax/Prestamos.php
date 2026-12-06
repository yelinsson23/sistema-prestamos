<?php

session_start();
require_once __DIR__ . '/../config/conexion.php';
require_once "../funciones.php";

if (isset($_GET['getPrestamos'])) {
    header('Content-Type: application/json; charset=utf-8');

    if (!isset($_SESSION['user_login_status']) || $_SESSION['user_login_status'] != 1) {
        http_response_code(401);
        echo json_encode(array('error' => 'La sesión no es válida.'));
        exit;
    }

    $parametros = isset($_GET['parametros']) ? $_GET['parametros'] : null;
    if (!is_array($parametros)) {
        http_response_code(400);
        echo json_encode(array('error' => 'Los filtros enviados no son válidos.'));
        exit;
    }

    $input = isset($parametros['input']) ? $parametros['input'] : '';
    $tipo_prestamo = isset($parametros['tipo_prestamo']) ? $parametros['tipo_prestamo'] : '';
    $estado = isset($parametros['estado']) ? $parametros['estado'] : '';
    $capital_pendiente_min = isset($parametros['capitalPendienteMin']) ? $parametros['capitalPendienteMin'] : '0';
    $capital_pendiente_max = isset($parametros['capitalPendienteMax']) ? $parametros['capitalPendienteMax'] : '500000';

    if (
        !is_string($input) ||
        !is_string($tipo_prestamo) ||
        !is_string($estado) ||
        !is_string($capital_pendiente_min) ||
        !is_string($capital_pendiente_max) ||
        !ctype_digit($capital_pendiente_min) ||
        !ctype_digit($capital_pendiente_max) ||
        (int) $capital_pendiente_min > (int) $capital_pendiente_max
    ) {
        http_response_code(400);
        echo json_encode(array('error' => 'Los filtros enviados no son válidos.'));
        exit;
    }

    $conditions = array();
    $parametros_sql = array((int) $capital_pendiente_min, (int) $capital_pendiente_max);
    $param_type = 'ii';
    $conditions[] = 'p.capital_pendiente BETWEEN ? AND ?';

    if ($input !== '') {
        $conditions[] = "CONCAT_WS(' ', p.numero_prestamo, c.nombres_cliente, c.apellidos_clientes, c.numero_documento, t.numero, tp.nombre_tipo) LIKE ?";
        $parametros_sql[] = '%' . $input . '%';
        $param_type .= 's';
    }

    if ($tipo_prestamo !== '') {
        if (!ctype_digit($tipo_prestamo)) {
            http_response_code(400);
            echo json_encode(array('error' => 'El tipo de préstamo seleccionado no es válido.'));
            exit;
        }

        $conditions[] = 'p.tipos_prestamos_id = ?';
        $parametros_sql[] = (int) $tipo_prestamo;
        $param_type .= 'i';
    }

    if ($estado !== '') {
        $conditions[] = 'p.estado = ?';
        $parametros_sql[] = $estado;
        $param_type .= 's';
    }

    $where = count($conditions) > 0 ? 'WHERE ' . implode(' AND ', $conditions) : '';
    $con = new DB();
    $prestamos = $con->select(
        "SELECT p.id_prestamos, p.numero_prestamo, p.monto, p.capital_pendiente,
            p.fecha_apertura, p.estado, c.nombres_cliente, c.apellidos_clientes,
            c.numero_documento, t.numero AS telefono, tp.nombre_tipo AS tipo_prestamo,
            CONCAT_WS(' ', c.nombres_cliente, c.apellidos_clientes) AS cliente
        FROM prestamos p
        INNER JOIN clientes c ON c.id_cliente = p.clientes_id
        INNER JOIN tipos_prestamos tp ON tp.id_tipos_prestamos = p.tipos_prestamos_id
        LEFT JOIN clientes_telefonos t ON t.clientes_id = c.id_cliente AND t.principal = 1
        $where
        ORDER BY p.id_prestamos DESC",
        $param_type,
        $parametros_sql
    );

    echo json_encode(array('data' => $prestamos ?: array()));
    exit;
}

if (isset($_POST['getEstadosPrestamo'])) {
    header('Content-Type: application/json; charset=utf-8');

    if (!isset($_SESSION['user_login_status']) || $_SESSION['user_login_status'] != 1) {
        http_response_code(401);
        echo json_encode(array('error' => 'La sesión no es válida.'));
        exit;
    }

    $con = new DB();
    $estados = $con->select("SELECT DISTINCT estado FROM prestamos ORDER BY estado");
    echo json_encode(array('data' => $estados ?: array()));
    exit;
}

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

