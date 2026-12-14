<?php
require_once __DIR__ . "/../config/database.php";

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

function projects_json_error(int $status, string $message): void
{
    http_response_code($status);
    echo json_encode(["success" => false, "message" => $message]);
    exit;
}

function valid_project_image(?string $path): ?string
{
    if ($path === null || trim($path) === "") return null;
    $path = trim($path);
    if (!preg_match('/^uploads\/[a-zA-Z0-9._-]+$/', $path)) {
        projects_json_error(422, "Project image must be selected from the media library.");
    }
    return $path;
}

try {
    if ($method === "GET") {
        if ($isAdmin && ($_GET["scope"] ?? "") === "admin") {
            $stmt = $pdo->query("SELECT id, title, description, status, image_path FROM projects ORDER BY id DESC");
        } else {
            $stmt = $pdo->query("SELECT id, title, description, status, image_path FROM projects WHERE status = 'published' ORDER BY id DESC");
        }
        echo json_encode(["success" => true, "data" => $stmt->fetchAll(PDO::FETCH_ASSOC)]);
    } elseif ($method === "POST") {
        $input = json_decode(file_get_contents("php://input"), true);
        if (!is_array($input)) projects_json_error(400, "Invalid request body.");

        $title = trim((string) ($input["title"] ?? ""));
        $description = trim((string) ($input["description"] ?? ""));
        $status = ($input["status"] ?? "draft") === "published" ? "published" : "draft";
        $imagePath = valid_project_image(isset($input["image_path"]) ? (string) $input["image_path"] : null);

        if ($title === "" || mb_strlen($title) > 180) projects_json_error(422, "Project title is required and must be at most 180 characters.");

        $stmt = $pdo->prepare("INSERT INTO projects (title, description, status, image_path) VALUES (:title, :description, :status, :image_path)");
        $stmt->execute([":title" => $title, ":description" => $description, ":status" => $status, ":image_path" => $imagePath]);

        http_response_code(201);
        echo json_encode(["success" => true, "message" => "Project created.", "id" => $pdo->lastInsertId()]);
    } elseif ($method === "PUT") {
        $input = json_decode(file_get_contents("php://input"), true);
        if (!is_array($input)) projects_json_error(400, "Invalid request body.");

        $id = filter_var($input["id"] ?? null, FILTER_VALIDATE_INT);
        $title = trim((string) ($input["title"] ?? ""));
        $description = trim((string) ($input["description"] ?? ""));
        $status = ($input["status"] ?? "draft") === "published" ? "published" : "draft";
        $imagePath = valid_project_image(isset($input["image_path"]) ? (string) $input["image_path"] : null);

        if (!$id || $id < 1 || $title === "" || mb_strlen($title) > 180) projects_json_error(422, "A valid project ID and title are required.");

        $stmt = $pdo->prepare("UPDATE projects SET title = :title, description = :description, status = :status, image_path = :image_path WHERE id = :id");
        $stmt->execute([":title" => $title, ":description" => $description, ":status" => $status, ":image_path" => $imagePath, ":id" => $id]);

        if ($stmt->rowCount() === 0) {
            $check = $pdo->prepare("SELECT id FROM projects WHERE id = :id");
            $check->execute([":id" => $id]);
            if (!$check->fetch()) projects_json_error(404, "Project not found.");
        }
        echo json_encode(["success" => true, "message" => "Project updated."]);
    } elseif ($method === "DELETE") {
        $id = filter_var($_GET["id"] ?? null, FILTER_VALIDATE_INT);
        if (!$id || $id < 1) projects_json_error(422, "A valid project ID is required.");

        $stmt = $pdo->prepare("DELETE FROM projects WHERE id = :id");
        $stmt->execute([":id" => $id]);
        if ($stmt->rowCount() === 0) projects_json_error(404, "Project not found.");

        echo json_encode(["success" => true, "message" => "Project deleted."]);
    } else {
        projects_json_error(405, "Method not allowed.");
    }
} catch (PDOException $e) {
    error_log("ProfiCMS projects API: " . $e->getMessage());
    projects_json_error(500, "Database operation failed.");
}
