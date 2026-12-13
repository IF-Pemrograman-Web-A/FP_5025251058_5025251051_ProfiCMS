<?php
require_once __DIR__ . "/session.php";

if (!isset($_SESSION["user_id"])) {
    http_response_code(401);
    header("Content-Type: application/json");

    echo json_encode([
        "success" => false,
        "message" => "Unauthorized. Please login first."
    ]);
    exit;
}
