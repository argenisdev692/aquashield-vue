<?php

declare(strict_types=1);

namespace Modules\TaxDocuments\Http\Requests;

use Closure;
use GdImage;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Modules\TaxDocuments\Support\W9CertificationWording;
use Shared\Domain\Enums\Permission;

/**
 * AquaShield signing its own form on screen. `certification` is the signer
 * accepting Part II, and `certification_sha256` says which wording they read.
 * The signer is the account, never a typed name.
 */
final class SignW9Request extends FormRequest
{
    /** Far above any signature pad, and small enough to decode safely. */
    private const int MAX_WIDTH = 2400;

    private const int MAX_HEIGHT = 1200;

    public function authorize(): bool
    {
        return $this->user()?->can(Permission::SignTaxDocument->value) ?? false;
    }

    /** @return array<string, array<int, mixed>> */
    public function rules(): array
    {
        // A signed form is frozen, so a picture that would print as nothing is refused here.
        $isDrawn = static function (string $attribute, mixed $value, Closure $fail): void {
            if (! is_string($value) || ! self::isDrawnSignature($value)) {
                $fail('The signature must be a drawn PNG or JPEG of at most '.self::MAX_WIDTH.' by '.self::MAX_HEIGHT.' pixels.');
            }
        };

        return [
            'signature_image' => ['bail', 'required', 'string', 'max:300000', 'regex:#^data:image/(png|jpeg);base64,[A-Za-z0-9+/]+=*$#D', $isDrawn],
            'signed_by_name' => ['prohibited'],
            'certification' => ['required', 'accepted'],
            'certification_sha256' => ['required', 'string', Rule::in([W9CertificationWording::sha256()])],
            // Which draft was on screen: a draft edited since is refused by the action.
            'draft_fingerprint' => ['required', 'string', 'size:64'],
            // Signing is made under penalties of perjury: the account proves itself again.
            // No guard is named, so it is the one that authenticated this request, session or token.
            'current_password' => ['required', 'string', 'current_password'],
        ];
    }

    /** @return array<string, string> */
    public function messages(): array
    {
        return [
            'signed_by_name.prohibited' => 'The signer is the account that signs.',
            'certification_sha256.in' => 'This is not the current certification wording. Read it again and accept it.',
            'current_password.current_password' => 'The password is not correct.',
        ];
    }

    private static function isDrawnSignature(string $dataUri): bool
    {
        $bytes = (string) base64_decode(substr($dataUri, (int) strpos($dataUri, ',') + 1), true);
        // The size is read from the header first, so a huge picture is never decoded.
        $size = @getimagesizefromstring($bytes);

        if ($size === false || ! in_array($size[2], [IMAGETYPE_PNG, IMAGETYPE_JPEG], true)) {
            return false;
        }

        if ($size[0] > self::MAX_WIDTH || $size[1] > self::MAX_HEIGHT) {
            return false;
        }

        $image = @imagecreatefromstring($bytes);

        return $image !== false && self::hasInk($image);
    }

    /** Whether any pixel is visible on white paper: an untouched signature pad is not. */
    private static function hasInk(GdImage $image): bool
    {
        imagepalettetotruecolor($image);
        $width = imagesx($image);
        $height = imagesy($image);

        for ($y = 0; $y < $height; $y++) {
            for ($x = 0; $x < $width; $x++) {
                $pixel = (int) imagecolorat($image, $x, $y);
                $transparency = ($pixel >> 24) & 0x7F;
                $darkest = min(($pixel >> 16) & 0xFF, ($pixel >> 8) & 0xFF, $pixel & 0xFF);

                if ($transparency < 100 && $darkest < 200) {
                    return true;
                }
            }
        }

        return false;
    }
}
