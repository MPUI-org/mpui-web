<?php
/**
 * Server-side installer generation (optional alternative to the in-browser
 * builder; also useful for shareable links):
 *
 *   api/build.php?apps=firefox,vlc&name=My%20Apps
 *
 * Fetches the selected apps' manifests from the MPUI catalog, appends the
 * bundle trailer to the template executable and serves the result. Merged
 * installers are cached per selection.
 */
const CATALOG = 'https://raw.githubusercontent.com/MPUI-org/mpui-catalog/main';
const MAGIC = 'MPUIBUNDLE1';

$apps = array_values(array_filter(array_map('trim', explode(',', $_GET['apps'] ?? ''))));
$name = trim($_GET['name'] ?? 'MPUI Apps');

if (count($apps) === 0) {
    http_response_code(400);
    die('Missing ?apps=app1,app2');
}

$manifests = [];
foreach ($apps as $id) {
    if (!preg_match('/^[a-z0-9][a-z0-9-]*$/', $id)) {
        http_response_code(400);
        die("Bad app id: $id");
    }
    $text = @file_get_contents(CATALOG . '/apps/' . $id . '.yaml');
    if ($text === false) {
        http_response_code(404);
        die("Unknown app: $id");
    }
    $manifests[$id] = $text;
}

$payload = json_encode([
    'schemaVersion' => 1,
    'kind' => 'mpui-bundle-trailer',
    'name' => $name,
    'createdAt' => gmdate('c'),
    'apps' => array_map(fn($id) => ['id' => $id], $apps),
    'cache' => (($_GET['cache'] ?? '1') !== '0'),
    'manifests' => $manifests,
], JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);

$templateFile = __DIR__ . '/private/mpui-win-x64.exe';
if (!is_file($templateFile)) {
    http_response_code(503);
    die('Installer template not installed (see README).');
}

$cacheDir = __DIR__ . '/cache';
if (!is_dir($cacheDir)) {
    @mkdir($cacheDir, 0755, true);
}
$merged = $cacheDir . '/' . sha1($payload) . '.exe';
if (!is_file($merged)) {
    $template = file_get_contents($templateFile);
    $trailer = MAGIC . pack('V', strlen($payload)) . $payload;
    file_put_contents($merged, $template . $trailer);
}

$fileName = 'MPUI-' . trim(preg_replace('/[^a-z0-9]+/i', '-', $name), '-') . '.exe';
header('Content-Type: application/vnd.microsoft.portable-executable');
header('Content-Disposition: attachment; filename="' . $fileName . '"');
header('Content-Length: ' . filesize($merged));
header('X-Content-Type-Options: nosniff');
readfile($merged);
