<?php

declare(strict_types=1);

namespace App\Http\Responses;

use App\Data\Auth\StatusMessageData;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Laravel\Fortify\Contracts\FailedPasswordResetLinkRequestResponse;
use Laravel\Fortify\Contracts\SuccessfulPasswordResetLinkRequestResponse;

/**
 * The one answer to "forgot password", whether the address exists, does not, or
 * was asked for a moment ago. Fortify's default failure response says which.
 */
final class PasswordResetLinkRequestedResponse implements FailedPasswordResetLinkRequestResponse, SuccessfulPasswordResetLinkRequestResponse
{
    private const string MESSAGE = 'If that email is registered, a password reset link is on its way.';

    /**
     * The parameter is untyped because the Responsable contract declares it so.
     *
     * @param Request $request
     */
    public function toResponse($request): JsonResponse|RedirectResponse
    {
        if ($request->wantsJson()) {
            return response()->json(new StatusMessageData(self::MESSAGE));
        }

        return back()->with('status', self::MESSAGE);
    }
}
