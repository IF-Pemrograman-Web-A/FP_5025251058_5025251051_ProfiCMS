<?php
require_once __DIR__ . "/session.php";

header("Content-Type: application/json; charset=utf-8");
header("Access-Control-Allow-Origin: http://localhost:5173");
header("Access-Control-Allow-Credentials: true");
header("Access-Control-Allow-Methods: POST, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, X-CSRF-Token");
header("Vary: Origin");

if ($_SERVER["REQUEST_METHOD"] === "OPTIONS") {
    http_response_code(204);
    exit;
}

if ($_SERVER["REQUEST_METHOD"] !== "POST") {
    http_response_code(405);
    echo json_encode(["success" => false, "message" => "Method not allowed."]);
    exit;
}

require_once __DIR__ . "/csrf_guard.php";
proficms_require_csrf();

require_once __DIR__ . "/../config/database.php";

$data = json_decode(file_get_contents("php://input"), true);
if (!is_array($data)) {
    http_response_code(400);
    echo json_encode(["success" => false, "message" => "Invalid request body."]);
    exit;
}

$username = trim((string) ($data["username"] ?? ""));
$password = (string) ($data["password"] ?? "");

if ($username === "" || $password === "") {
    http_response_code(400);
    echo json_encode(["success" => false, "message" => "Username and password are required."]);
    exit;
}

$stmt = $pdo->prepare(
    "SELECT id, username, email, password
     FROM users
     WHERE username = :username
     LIMIT 1"
);
$stmt->execute([":username" => $username]);
$user = $stmt->fetch(PDO::FETCH_ASSOC);

if (!$user || !password_verify($password, $user["password"])) {
    http_response_code(401);
    echo json_encode(["success" => false, "message" => "Invalid username or password."]);
    exit;
}

session_regenerate_id(true);
$_SESSION["user_id"] = (int) $user["id"];
$_SESSION["username"] = $user["username"];

// The session-bound CSRF token remains in the regenerated session.
echo json_encode([
    "success" => true,
    "message" => "Login successful.",
    "user" => [
        "id" => (int) $user["id"],
        "username" => $user["username"],
        "email" => $user["email"]
    ]
]);
