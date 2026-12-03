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

