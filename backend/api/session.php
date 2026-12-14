<?php
// Shared session configuration for local development and HTTPS production.
if (session_status() !== PHP_SESSION_ACTIVE) {
    // Determine whether the current request is served over HTTPS.
    // The forwarded-proto check supports hosting environments behind a trusted proxy.
    $forwardedProto = strtolower((string) ($_SERVER["HTTP_X_FORWARDED_PROTO"] ?? ""));
    $httpsEnabled = (
        !empty($_SERVER["HTTPS"]) && strtolower((string) $_SERVER["HTTPS"]) !== "off"
    ) || ((int) ($_SERVER["SERVER_PORT"] ?? 0) === 443) || $forwardedProto === "https";

    ini_set("session.use_strict_mode", "1");
    ini_set("session.use_only_cookies", "1");

    session_set_cookie_params([
        "lifetime" => 0,
        "path" => "/",
        "domain" => "",
        "secure" => $httpsEnabled,
        "httponly" => true,
        "samesite" => "Lax"
    ]);

    session_start();
}
