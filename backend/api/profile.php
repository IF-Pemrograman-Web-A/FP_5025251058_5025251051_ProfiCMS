<?php
require_once __DIR__ . "/../config/database.php";
require_once __DIR__ . "/../helpers/rich_content.php";

header("Content-Type: application/json; charset=utf-8");
header("Access-Control-Allow-Origin: http://localhost:5173");
header("Access-Control-Allow-Credentials: true");
header("Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, X-CSRF-Token");

if ($_SERVER["REQUEST_METHOD"] === "OPTIONS") {
    http_response_code(204);
    exit;
}

require_once __DIR__ . "/session.php";
require_once __DIR__ . "/request_method.php";
$method = proficms_effective_method();
$isAdmin = isset($_SESSION["user_id"]);

if ($method !== "GET") {
    require_once __DIR__ . "/auth_guard.php";
}

if ($method !== "GET") {
    require_once __DIR__ . "/csrf_guard.php";
    proficms_require_csrf();
}

function profile_json_error(int $status, string $message): void
{
    http_response_code($status);
    echo json_encode(["success" => false, "message" => $message]);
    exit;
}

try {
    if ($method === "GET") {
        if ($isAdmin && ($_GET["scope"] ?? "") === "admin") {
            $stmt = $pdo->query("SELECT id, section_name, title, content, status FROM profile_sections ORDER BY id ASC");
        } else {
            $stmt = $pdo->query("SELECT id, section_name, title, content, status FROM profile_sections WHERE status = 'published' ORDER BY id ASC");
        }

        $sections = $stmt->fetchAll(PDO::FETCH_ASSOC);
        foreach ($sections as &$section) {
            $section["content"] = proficms_sanitize_rich_html((string) ($section["content"] ?? ""));
        }
        unset($section);

        echo json_encode(["success" => true, "data" => $sections]);
    } elseif ($method === "POST") {
        $input = json_decode(file_get_contents("php://input"), true);
        if (!is_array($input)) profile_json_error(400, "Invalid request body.");

        $sectionName = trim((string) ($input["section_name"] ?? ""));
        $title = trim((string) ($input["title"] ?? ""));
        $content = proficms_sanitize_rich_html((string) ($input["content"] ?? ""));
        $status = ($input["status"] ?? "draft") === "published" ? "published" : "draft";

        if ($sectionName === "" || mb_strlen($sectionName) > 100) {
            profile_json_error(422, "Section name is required and must be at most 100 characters.");
        }

        $stmt = $pdo->prepare("INSERT INTO profile_sections (section_name, title, content, status) VALUES (:section_name, :title, :content, :status)");
        $stmt->execute([
            ":section_name" => $sectionName,
            ":title" => $title,
            ":content" => $content,
            ":status" => $status
        ]);

        http_response_code(201);
        echo json_encode(["success" => true, "message" => "Section created.", "id" => $pdo->lastInsertId()]);
    } elseif ($method === "PUT") {
        $input = json_decode(file_get_contents("php://input"), true);
        if (!is_array($input)) profile_json_error(400, "Invalid request body.");

        $id = filter_var($input["id"] ?? null, FILTER_VALIDATE_INT);
        $title = trim((string) ($input["title"] ?? ""));
        $content = proficms_sanitize_rich_html((string) ($input["content"] ?? ""));
        $status = ($input["status"] ?? "draft") === "published" ? "published" : "draft";

        if (!$id || $id < 1) profile_json_error(422, "A valid section ID is required.");

        $stmt = $pdo->prepare("UPDATE profile_sections SET title = :title, content = :content, status = :status WHERE id = :id");
        $stmt->execute([":title" => $title, ":content" => $content, ":status" => $status, ":id" => $id]);

        if ($stmt->rowCount() === 0) {
            $check = $pdo->prepare("SELECT id FROM profile_sections WHERE id = :id");
            $check->execute([":id" => $id]);
            if (!$check->fetch()) profile_json_error(404, "Profile section not found.");
        }

        echo json_encode(["success" => true, "message" => "Section updated."]);
    } elseif ($method === "DELETE") {
        $id = filter_var($_GET["id"] ?? null, FILTER_VALIDATE_INT);
        if (!$id || $id < 1) profile_json_error(422, "A valid section ID is required.");

        $stmt = $pdo->prepare("DELETE FROM profile_sections WHERE id = :id");
        $stmt->execute([":id" => $id]);
        if ($stmt->rowCount() === 0) profile_json_error(404, "Profile section not found.");

        echo json_encode(["success" => true, "message" => "Section deleted."]);
    } else {
        profile_json_error(405, "Method not allowed.");
    }
} catch (PDOException $e) {
    error_log("ProfiCMS profile API: " . $e->getMessage());
    profile_json_error(500, "Database operation failed.");
}
