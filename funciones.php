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
