<?php

declare(strict_types=1);

namespace App\Notifications;

use Illuminate\Contracts\Queue\ShouldBeEncrypted;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Spatie\OneTimePasswords\Models\OneTimePassword;
use Spatie\OneTimePasswords\Notifications\OneTimePasswordNotification as BaseNotification;

/**
 * The package still creates and expires the code; only the mail rendering is
 * replaced so every transactional email shares `emails.layout`.
 */
final class OneTimePasswordNotification extends BaseNotification implements ShouldBeEncrypted, ShouldQueue
{
    /**
     * Queued so sending a code to a real address takes no longer than asking for
     * an unknown one, and encrypted because the payload carries the code.
     */
    public function __construct(OneTimePassword $oneTimePassword)
    {
        parent::__construct($oneTimePassword);

        $this->onQueue('emails');
    }

    public function toMail(object $notifiable): MailMessage
    {
        return (new MailMessage)
            ->subject('Your AquaShield sign-in code')
            ->view('emails.otp', [
                'recipientName' => (string) data_get($notifiable, 'name', 'there'),
                'code' => $this->oneTimePassword->password,
                'expiresInMinutes' => (int) config('one-time-passwords.default_expires_in_minutes', 2),
            ]);
    }
}
