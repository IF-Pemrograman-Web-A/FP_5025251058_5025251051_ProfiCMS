<?php
require_once __DIR__ . "/../config/database.php";

header("Content-Type: application/json; charset=utf-8");
header("Access-Control-Allow-Origin: http://localhost:5173");
header("Access-Control-Allow-Credentials: true");
header("Access-Control-Allow-Methods: GET, POST, PATCH, DELETE, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, X-CSRF-Token");

if ($_SERVER["REQUEST_METHOD"] === "OPTIONS") {
    http_response_code(204);
    exit;
}

require_once __DIR__ . "/session.php";
require_once __DIR__ . "/request_method.php";
$method = proficms_effective_method();
$isAdmin = isset($_SESSION["user_id"]);

if (in_array($method, ["GET", "PATCH", "DELETE"], true)) {
    require_once __DIR__ . "/auth_guard.php";
}

if ($method !== "GET") {
    require_once __DIR__ . "/csrf_guard.php";
    proficms_require_csrf();
}

function messages_json_error(int $status, string $message): void
{
    http_response_code($status);
    echo json_encode(["success" => false, "message" => $message]);
    exit;
}

try {
    if ($method === "POST") {
        $input = json_decode(file_get_contents("php://input"), true);
        if (!is_array($input)) messages_json_error(400, "Invalid request body.");

        // Honeypot field: real visitors should leave it empty.
        if (!empty($input["website"])) {
            echo json_encode(["success" => true, "message" => "Your message has been received."]);
            exit;
        }

        $name = trim((string) ($input["name"] ?? ""));
        $email = trim((string) ($input["email"] ?? ""));
        $subject = trim((string) ($input["subject"] ?? ""));
        $message = trim((string) ($input["message"] ?? ""));

        if ($name === "" || mb_strlen($name) > 100) messages_json_error(422, "Name is required and must be at most 100 characters.");
        if (!filter_var($email, FILTER_VALIDATE_EMAIL) || mb_strlen($email) > 150) messages_json_error(422, "Please provide a valid email address.");
        if ($subject === "" || mb_strlen($subject) > 180) messages_json_error(422, "Subject is required and must be at most 180 characters.");
        if ($message === "" || mb_strlen($message) < 10 || mb_strlen($message) > 5000) messages_json_error(422, "Message must contain between 10 and 5000 characters.");

        $stmt = $pdo->prepare("INSERT INTO messages (name, email, subject, message, is_read, created_at) VALUES (:name, :email, :subject, :message, 0, NOW())");
        $stmt->execute([":name" => $name, ":email" => $email, ":subject" => $subject, ":message" => $message]);

        http_response_code(201);
        echo json_encode(["success" => true, "message" => "Your message has been sent."]);
    } elseif ($method === "GET") {
        $stmt = $pdo->query("SELECT id, name, email, subject, message, is_read, created_at FROM messages ORDER BY created_at DESC, id DESC");
        echo json_encode(["success" => true, "data" => $stmt->fetchAll(PDO::FETCH_ASSOC)]);
    } elseif ($method === "PATCH") {
        $id = filter_var($_GET["id"] ?? null, FILTER_VALIDATE_INT);
        if (!$id || $id < 1) messages_json_error(422, "A valid message ID is required.");

        $stmt = $pdo->prepare("UPDATE messages SET is_read = 1 WHERE id = :id");
        $stmt->execute([":id" => $id]);
        if ($stmt->rowCount() === 0) {
            $check = $pdo->prepare("SELECT id FROM messages WHERE id = :id");
            $check->execute([":id" => $id]);
            if (!$check->fetch()) messages_json_error(404, "Message not found.");
        }
        echo json_encode(["success" => true, "message" => "Message marked as read."]);
    } elseif ($method === "DELETE") {
        $id = filter_var($_GET["id"] ?? null, FILTER_VALIDATE_INT);
        if (!$id || $id < 1) messages_json_error(422, "A valid message ID is required.");

        $stmt = $pdo->prepare("DELETE FROM messages WHERE id = :id");
        $stmt->execute([":id" => $id]);
        if ($stmt->rowCount() === 0) messages_json_error(404, "Message not found.");
        echo json_encode(["success" => true, "message" => "Message deleted."]);
    } else {
        messages_json_error(405, "Method not allowed.");
    }
} catch (PDOException $e) {
    error_log("ProfiCMS messages API: " . $e->getMessage());
    messages_json_error(500, "Database operation failed.");
}
