<?php
// Shared PHP session configuration for the local React + PHP application.
if (session_status() !== PHP_SESSION_ACTIVE) {
    session_set_cookie_params([
        "lifetime" => 0,
        "path" => "/",
        "domain" => "",
        "secure" => false, // Localhost development. Enable HTTPS + secure=true in production.
        "httponly" => true,
        "samesite" => "Lax"
    ]);

    session_start();
}
