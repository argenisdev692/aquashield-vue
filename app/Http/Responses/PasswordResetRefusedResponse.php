<?php

declare(strict_types=1);

namespace App\Http\Responses;

use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Password;
use Illuminate\Validation\ValidationException;
use Laravel\Fortify\Contracts\FailedPasswordResetResponse;

/**
 * The one answer to a refused password reset. Fortify's default says "no such
 * user" for an unknown address and "invalid token" for a real one, which tells
 * anyone which accounts exist.
 */
final class PasswordResetRefusedResponse implements FailedPasswordResetResponse
{
    /**
     * The parameter is untyped because the Responsable contract declares it so.
     *
     * @param Request $request
     *
     * @throws ValidationException
     */
    public function toResponse($request): RedirectResponse
    {
        $message = __(Password::INVALID_TOKEN);

        if ($request->wantsJson()) {
            throw ValidationException::withMessages(['email' => $message]);
        }

        return back()
            ->withInput($request->only('email'))
            ->withErrors(['email' => $message]);
    }
}
