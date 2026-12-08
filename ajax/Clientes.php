<?php

session_start();
require_once __DIR__ . '/../config/conexion.php';
require_once "../funciones.php";

if (isset($_GET['getClientes'])) {

    $parametros = $_GET['parametros'];
    $rango_min = $parametros['rangoMin'];
    $rango_max = $parametros['rangoMax'];
    $input = $parametros['input'];
    $estado_civil = $parametros['estado_civil'];
    $estado = $parametros['estado'];
    $nacionalidad = $parametros['nacionalidad'];
    $garante = $parametros['garante'];

    $where = "and (t1.limite_credito BETWEEN ? and ? OR t1.limite_credito IS NULL) ";

    $parametros_sql = [];
    $param_type = "ii";

    $parametros_sql[] = $rango_min;
    $parametros_sql[] = $rango_max;

    $inner = "";



    if ($estado != "") {
        $parametros_sql[] = $estado;
        $param_type .= "i";
        $where .= "and t1.estado = ? ";
    }

    if ($estado_civil != "") {
        $parametros_sql[] = $estado_civil;
        $param_type .= "s";
        $where .= "and t1.estado_civil = ? ";
    }

    if ($nacionalidad != "") {
        $parametros_sql[] = $nacionalidad;
        $param_type .= "i";
        $where .= "and t1.nacionalidades_id = ? ";
    }

    if ($input != "") {
        $parametros_sql[] = "%" . $input . "%";
        $param_type .= "s";
        $where .= "and CONCAT_WS(' ', t1.nombres_cliente, t1.apellidos_clientes, t1.numero_documento, t3.numero) LIKE ?";
    }

    if ($garante == 0) {
        $where .= "and t1.limite_credito IS NOT NULL";
    } else if ($garante == 1) {
        $inner = "INNER JOIN clientes_garantes t4 on t4.id_garante=t1.id_cliente";
    }

    $con = new DB();
    $clientes = $con->select("SELECT t1.id_cliente,t1.nombres_cliente,t1.apellidos_clientes,t1.numero_documento, t1.estado_civil,t1.limite_credito,t3.numero,t2.descripcion_nacionalidad, t1.estado 
    FROM clientes t1 INNER JOIN nacionalidades t2 on t1.nacionalidades_id=t2.id_nacionalidad INNER JOIN clientes_telefonos t3 on t3.clientes_id=t1.id_cliente $inner
    WHERE t3.principal=1 $where", $param_type, $parametros_sql);

    echo json_encode(array('data' => $clientes));
}

if (isset($_GET['seleccionarClientes'])) {
    $con = new DB();
    $sql = "SELECT t1.id_cliente, t2.numero, t1.numero_documento, t1.nombres_cliente, t1.apellidos_clientes, t1.limite_credito, COUNT(t3.id_prestamos) AS prestamos_activos, 
    COALESCE(SUM(t3.capital_pendiente), 0) AS capital_adeudado, (t1.limite_credito - COALESCE(SUM(t3.capital_pendiente), 0)) AS limite_disponible 
    FROM clientes t1 INNER JOIN clientes_telefonos t2 ON t1.id_cliente = t2.clientes_id AND t2.principal = 1 LEFT JOIN prestamos t3 ON t1.id_cliente = t3.clientes_id AND t3.estado = 1 
    WHERE t1.estado = 1 AND t1.limite_credito IS NOT NULL AND t1.limite_credito > 0 GROUP BY t1.id_cliente, t2.numero, t1.numero_documento, t1.nombres_cliente, t1.apellidos_clientes, t1.limite_credito";
    $clientes = $con->select($sql);
    echo json_encode(array('data' => $clientes));

}

if (isset($_GET['getDetalleCliente'])) {
    header('Content-Type: application/json; charset=utf-8');

    $id = (int) $_GET['idCliente'];
    $con = new DB();

    // 1. Datos principales + catálogo + resumen de deuda activa
    $cliente = $con->select("
        SELECT c.*, n.descripcion_nacionalidad, td.nombre_documento,
               COALESCE((SELECT SUM(capital_pendiente) FROM prestamos WHERE clientes_id = c.id_cliente AND estado = 1), 0) AS capital_adeudado
        FROM clientes c
        INNER JOIN nacionalidades n ON c.nacionalidades_id = n.id_nacionalidad
        INNER JOIN tipos_documentos td ON c.tipos_documentos_id = td.id_tipo_documento
        WHERE c.id_cliente = ?
    ", "i", [$id]);

    if (empty($cliente)) {
        echo json_encode(['status' => 'error', 'message' => 'Registro no encontrado.']);
        exit;
    }

    // 2. Tablas hijas del expediente
    $telefonos = $con->select("SELECT tipo_telefono, numero, principal FROM clientes_telefonos WHERE clientes_id = ? ORDER BY principal DESC", "i", [$id]) ?? [];
    $empresa = $con->select("SELECT * FROM clientes_empresas WHERE clientes_id = ? LIMIT 1", "i", [$id]) ?? [];
    $familiares = $con->select("SELECT * FROM clientes_familiares WHERE clientes_id = ?", "i", [$id]) ?? [];
    $referencias = $con->select("SELECT * FROM clientes_referencias WHERE clientes_id = ?", "i", [$id]) ?? [];

    // 3. Garantes vinculados (haciendo JOIN con la misma tabla clientes)
    $garantes = $con->select("
        SELECT cg.id_garante, cg.fecha_asignacion,
               g.numero_documento, CONCAT(g.nombres_cliente, ' ', g.apellidos_clientes) AS nombre_completo,
               t.numero AS telefono
        FROM clientes_garantes cg
        INNER JOIN clientes g ON cg.id_garante = g.id_cliente
        LEFT JOIN clientes_telefonos t ON g.id_cliente = t.clientes_id AND t.principal = 1
        WHERE cg.clientes_id = ?
    ", "i", [$id]) ?? [];

    echo json_encode([
        'status' => 'ok',
        'cliente' => $cliente[0],
        'telefonos' => $telefonos,
        'empresa' => $empresa[0] ?? null,
        'familiares' => $familiares,
        'referencias' => $referencias,
        'garantes' => $garantes
    ]);

}