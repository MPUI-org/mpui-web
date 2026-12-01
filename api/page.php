<?php
/**
 * Builds the standalone installer UI page on the go: takes the same
 * installer-ui.html the website and generated installers use and injects the
 * requested selection as window.MPUI_PAYLOAD.
 *
 *   api/page.php?apps=firefox,vlc&name=My%20Apps
 */
const DEFAULT_CATALOG = 'https://raw.githubusercontent.com/MPUI-org/mpui-catalog/main';

$apps = array_values(array_filter(array_map('trim', explode(',', $_GET['apps'] ?? ''))));
$name = trim($_GET['name'] ?? 'MPUI Apps');
$catalog = getenv('MPUI_CATALOG_URL') ?: DEFAULT_CATALOG;

foreach ($apps as $id) {
    if (!preg_match('/^[a-z0-9][a-z0-9-]*$/', $id)) {
        http_response_code(400);
        die('Bad app id');
    }
}

$templateFile = __DIR__ . '/../installer-ui.html';
if (!is_file($templateFile)) {
    // Not deployed next to us: fall back to the plain page (client-side mode).
    header('Location: ../installer-ui.html?apps=' . rawurlencode(implode(',', $apps)) . '&name=' . rawurlencode($name));
    exit;
}

$payload = json_encode([
    'name' => $name,
    'apps' => array_map(fn($id) => ['id' => $id], $apps),
    'cache' => (($_GET['cache'] ?? '1') !== '0'),
    'catalogUrl' => rtrim($catalog, '/'),
    'templateUrl' => 'api/template.php',
], JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);

$html = file_get_contents($templateFile);
$inject = '<script>window.MPUI_PAYLOAD = ' . $payload . ';</script>';
$html = str_replace('</head>', $inject . '</head>', $html);

header('Content-Type: text/html; charset=utf-8');
header('X-Content-Type-Options: nosniff');
echo $html;
