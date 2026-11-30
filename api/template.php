<?php
/**
 * Streams the MPUI template executable used for generated installers.
 *
 * SETUP: upload a clean release executable (e.g. mpui-win-x64.exe from
 * https://github.com/MPUI-org/mpui/releases) as:
 *
 *   api/private/mpui-win-x64.exe
 *
 * The file is served with long-lived cache headers so each visitor downloads
 * the engine once; their per-selection installer is then generated locally in
 * the browser. You can also point the site at another template via the
 * VITE_TEMPLATE_URL build variable.
 */
$file = __DIR__ . '/private/mpui-win-x64.exe';

if (!is_file($file)) {
    http_response_code(404);
    header('Content-Type: text/plain');
    die("Installer template not installed. Upload mpui-win-x64.exe to api/private/ (see README).");
}

header('Content-Type: application/vnd.microsoft.portable-executable');
header('Content-Length: ' . filesize($file));
header('Cache-Control: public, max-age=86400');
header('Access-Control-Allow-Origin: *');
header('X-Content-Type-Options: nosniff');
readfile($file);
