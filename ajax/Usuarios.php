<?php

require_once __DIR__ . '/../config/conexion.php';
require_once "../funciones.php";

if (isset($_POST["registarUsuario"])) {

    $parametros = $_POST["parametros"];
    if (!validarParametros($parametros)) {
        echo (json_encode(array("estatus" => 0, "mensaje" => 'Campos sin llenar')));
        exit;
    }

    $nombre = $parametros["nombre"];
    $usuario = $parametros["usuario"];
    $rol = $parametros["rol"];
    $correo = $parametros["correo"];
    $pass = $parametros["password"];
    $estado = $parametros["estado"];


    if (!validarCorreo($correo)) {
        echo (json_encode(array("estatus" => 0, "mensaje" => 'El correo es invalido')));
        exit;
    }

    if (!validadClave($pass)) {
        echo (json_encode(array("estatus" => 0, "mensaje" => 'La clave es invalida')));
        exit;
    }

    $passwordHash = password_hash($pass, PASSWORD_DEFAULT);

    $p = array($nombre, $usuario, $correo, $passwordHash, $rol, $estado, 1);
    $con = new DB();
    $sql = "INSERT INTO usuarios 
    (nombre_completo, usuario, correo, password_hash, rol, estado, usuario_creacion_id) VALUES(?,?,?,?,?,?,?)";
    $resultado = $con->insert($sql, "sssssii", $p);
    echo (json_encode(array("estatus" => $resultado)));
}
