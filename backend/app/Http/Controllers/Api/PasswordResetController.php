<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\ForgotPasswordRequest;
use App\Http\Requests\ResetPasswordRequest;
use App\Services\PasswordResetService;
use Illuminate\Http\JsonResponse;

class PasswordResetController extends Controller
{
    public function __construct(private PasswordResetService $passwords) {}

    /**
     * Email a reset link. The answer is the same whether or not the address has
     * an account, so it cannot be used to look people up.
     */
    public function sendLink(ForgotPasswordRequest $request): JsonResponse
    {
        $this->passwords->sendLink($request->validated('email'));

        return response()->json(['message' => 'If an account exists for that address, a reset link is on its way.']);
    }

    /**
     * Set a new password from an emailed link and sign out every device.
     */
    public function reset(ResetPasswordRequest $request): JsonResponse
    {
        $this->passwords->reset($request->validated());

        return response()->json(['message' => 'Your password has been updated. Sign in with the new one.']);
    }
}
