<?php
require_once __DIR__ . "/session.php";

header("Content-Type: application/json; charset=utf-8");
header("Cache-Control: no-store, private");
header("Vary: Origin");

$origin = $_SERVER["HTTP_ORIGIN"] ?? "";
$devOrigins = ["http://localhost:5173", "http://127.0.0.1:5173"];
if (in_array($origin, $devOrigins, true)) {
    header("Access-Control-Allow-Origin: " . $origin);
    header("Access-Control-Allow-Credentials: true");
    header("Access-Control-Allow-Methods: GET, OPTIONS");
    header("Access-Control-Allow-Headers: Content-Type, X-CSRF-Token");
}

if ($_SERVER["REQUEST_METHOD"] === "OPTIONS") {
    http_response_code(204);
    exit;
}
if ($_SERVER["REQUEST_METHOD"] !== "GET") {
    http_response_code(405);
    echo json_encode(["success" => false, "message" => "Method not allowed."]);
    exit;
}

if (empty($_SESSION["csrf_token"])) {
    $_SESSION["csrf_token"] = bin2hex(random_bytes(32));
}

echo json_encode(["success" => true, "csrfToken" => $_SESSION["csrf_token"]]);
