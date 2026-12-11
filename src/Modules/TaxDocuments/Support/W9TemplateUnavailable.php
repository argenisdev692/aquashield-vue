<?php

declare(strict_types=1);

namespace Modules\TaxDocuments\Support;

use RuntimeException;

/**
 * The official form cannot be printed: it is not in the private bucket, or what
 * is there is not the reviewed one. Nothing is signed or printed meanwhile. It is
 * still reported, so someone puts the form back; the person using the screen is
 * told it is not their doing (mapped in `bootstrap/app.php`).
 */
final class W9TemplateUnavailable extends RuntimeException {}
