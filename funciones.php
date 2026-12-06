<?php

function validadClave(string $clave)
{
    $regexClave = '/^(?=.*[A-Za-z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/';
    return preg_match($regexClave, $clave);
}

function validarCorreo(string $correo)
{
    $regexCorreo = '/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/';
    return preg_match($regexCorreo, $correo);
}

function validarParametros(array $parametros)
{
    foreach ($parametros as $dato) {
        if ($dato == "" || $dato == null || empty($dato)) {
            return false;
        }
    }
    return true;
}

function deudaActivaCliente($clientes_id, $con)
{

    $resultado = $con->select("
        SELECT 
                c.limite_credito,
                COALESCE(SUM(p.capital_pendiente), 0) AS deuda_activa
            FROM clientes c
            LEFT JOIN prestamos p ON c.id_cliente = p.clientes_id AND p.estado = 'Activo'
            WHERE c.id_cliente = ?
            GROUP BY c.id_cliente, c.limite_credito", "i", [$clientes_id]);

    return $resultado;


}