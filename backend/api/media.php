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
if ($method !== "GET") require_once __DIR__ . "/auth_guard.php";
if ($method !== "GET") { require_once __DIR__ . "/csrf_guard.php"; proficms_require_csrf(); }

$uploadDir = __DIR__ . "/../uploads/";

function media_json_error(int $status, string $message): void
{
    http_response_code($status);
    echo json_encode(["success" => false, "message" => $message]);
    exit;
}

try {
    if ($method === "GET") {
        $stmt = $pdo->query("SELECT id, file_name, file_path, is_profile_photo FROM media ORDER BY id DESC");
        echo json_encode(["success" => true, "data" => $stmt->fetchAll(PDO::FETCH_ASSOC)]);
    } elseif ($method === "POST") {
        if (!isset($_FILES["file"])) media_json_error(422, "No file uploaded.");
        $file = $_FILES["file"];
        if ($file["error"] !== UPLOAD_ERR_OK) media_json_error(422, "File upload failed.");
        if ($file["size"] > 5 * 1024 * 1024) media_json_error(422, "Maximum file size is 5 MB.");

        $finfo = new finfo(FILEINFO_MIME_TYPE);
        $mime = $finfo->file($file["tmp_name"]);
        $allowedTypes = ["image/jpeg" => "jpg", "image/png" => "png", "image/webp" => "webp", "image/gif" => "gif"];
        if (!isset($allowedTypes[$mime])) media_json_error(422, "Only JPG, PNG, WEBP, and GIF are allowed.");

        if (!is_dir($uploadDir) && !mkdir($uploadDir, 0755, true)) media_json_error(500, "Unable to create upload directory.");
        $fileName = bin2hex(random_bytes(16)) . "." . $allowedTypes[$mime];
        $destination = $uploadDir . $fileName;
        if (!move_uploaded_file($file["tmp_name"], $destination)) media_json_error(500, "Unable to save uploaded file.");

        $filePath = "uploads/" . $fileName;
        $stmt = $pdo->prepare("INSERT INTO media (file_name, file_path, is_profile_photo) VALUES (:file_name, :file_path, 0)");
        $stmt->execute([":file_name" => $file["name"], ":file_path" => $filePath]);

        http_response_code(201);
        echo json_encode(["success" => true, "message" => "Media uploaded successfully.", "id" => $pdo->lastInsertId(), "file_name" => $file["name"], "file_path" => $filePath, "is_profile_photo" => 0]);
    } elseif ($method === "PATCH") {
        $input = json_decode(file_get_contents("php://input"), true);
        $id = filter_var($input["id"] ?? null, FILTER_VALIDATE_INT);
        if (!$id || $id < 1) media_json_error(422, "A valid media ID is required.");

        $check = $pdo->prepare("SELECT id FROM media WHERE id = :id");
        $check->execute([":id" => $id]);
        if (!$check->fetch()) media_json_error(404, "Media not found.");

        $pdo->beginTransaction();
        $pdo->exec("UPDATE media SET is_profile_photo = 0");
        $stmt = $pdo->prepare("UPDATE media SET is_profile_photo = 1 WHERE id = :id");
        $stmt->execute([":id" => $id]);
        $pdo->commit();

        echo json_encode(["success" => true, "message" => "Profile photo updated."]);
    } elseif ($method === "DELETE") {
        $id = filter_var($_GET["id"] ?? null, FILTER_VALIDATE_INT);
        if (!$id || $id < 1) media_json_error(422, "A valid media ID is required.");

        $stmt = $pdo->prepare("SELECT file_path FROM media WHERE id = :id");
        $stmt->execute([":id" => $id]);
        $item = $stmt->fetch(PDO::FETCH_ASSOC);
        if (!$item) media_json_error(404, "Media not found.");

        $delete = $pdo->prepare("DELETE FROM media WHERE id = :id");
        $delete->execute([":id" => $id]);
        $fileToDelete = $uploadDir . basename($item["file_path"]);
        if (is_file($fileToDelete)) unlink($fileToDelete);

        echo json_encode(["success" => true, "message" => "Media deleted successfully."]);
    } else {
        media_json_error(405, "Method not allowed.");
    }
} catch (PDOException $e) {
    if ($pdo->inTransaction()) $pdo->rollBack();
    error_log("ProfiCMS media API: " . $e->getMessage());
    media_json_error(500, "Database operation failed.");
} catch (Throwable $e) {
    if ($pdo->inTransaction()) $pdo->rollBack();
    error_log("ProfiCMS media API: " . $e->getMessage());
    media_json_error(500, "Media operation failed.");
}
