<?php

require_once __DIR__ . '/../config/conexion.php';

if (isset($_POST["registarUsuario"])) {

    $parametros = $_POST["parametros"];
    $nombre = $parametros["nombre"];
    $usuario = $parametros["usuario"];
    $rol = $parametros["rol"];
    $correo = $parametros["correo"];
    $pass = $parametros["password"];
    $estado = $parametros["estado"];
    $passwordHash = password_hash($pass, PASSWORD_DEFAULT);

    $p = array($nombre, $usuario, $correo, $passwordHash, $rol, $estado, 1);
    $con = new DB();
    $sql = "INSERT INTO usuarios 
    (nombre_completo, usuario, correo, password_hash, rol, estado, usuario_creacion_id) VALUES(?,?,?,?,?,?,?)";
    $resultado = $con->insert($sql, "sssssii",$p);
    echo(json_encode($resultado));
}