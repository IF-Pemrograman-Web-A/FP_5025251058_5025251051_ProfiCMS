<?php
/**
 * Resolve REST-style method overrides for hosts that only accept GET/POST.
 * Only a real POST may override to PUT, PATCH, or DELETE.
 */
function proficms_effective_method(): string
{
    $method = strtoupper((string) ($_SERVER["REQUEST_METHOD"] ?? "GET"));
    if ($method !== "POST") {
        return $method;
    }

    $override = strtoupper((string) ($_GET["_method"] ?? ""));
    if (in_array($override, ["PUT", "PATCH", "DELETE"], true)) {
        return $override;
    }

    return "POST";
}
