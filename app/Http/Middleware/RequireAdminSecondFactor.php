<?php

declare(strict_types=1);

namespace App\Http\Middleware;

use App\Models\User;
use App\Support\AdminSecondFactor;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Holds an administrator without two-factor on the settings screen until it is
 * on, whichever way they signed in. Turning it off brings them back here.
 */
final class RequireAdminSecondFactor
{
    /**
     * What enrolling needs: the screen, the two-factor endpoints, the password
     * confirmation in front of them, and the ways out.
     *
     * @var list<string>
     */
    private const array EXEMPT = [
        'settings.profile.*',
        'two-factor.*',
        'password.*',
        'passkey.confirm*',
        'user-password.update',
        'verification.*',
        'logout',
        'auth.keep-alive',
        'client-errors.store',
    ];

    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if (! $user instanceof User || $request->routeIs(...self::EXEMPT) || ! AdminSecondFactor::isMissing($user)) {
            return $next($request);
        }

        if ($request->expectsJson() && $request->header('X-Inertia') === null) {
            return response()->json(['message' => AdminSecondFactor::MESSAGE], 403);
        }

        return redirect()
            ->to(route('settings.profile.edit').'#security', $request->isMethod('GET') ? 302 : 303)
            ->with('status', AdminSecondFactor::MESSAGE);
    }
}
