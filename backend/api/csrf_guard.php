<?php
require_once __DIR__ . "/session.php";

function proficms_require_csrf(): void
{
    $method = strtoupper((string) ($_SERVER["REQUEST_METHOD"] ?? "GET"));
    if (in_array($method, ["GET", "HEAD", "OPTIONS"], true)) {
        return;
    }

    $submitted = (string) ($_SERVER["HTTP_X_CSRF_TOKEN"] ?? "");
    $expected = (string) ($_SESSION["csrf_token"] ?? "");

    if ($submitted === "" || $expected === "" || !hash_equals($expected, $submitted)) {
        http_response_code(419);
        header("Content-Type: application/json; charset=utf-8");
        echo json_encode([
            "success" => false,
            "message" => "Security token is missing or expired. Refresh the page and try again."
        ]);
        exit;
    }
}
