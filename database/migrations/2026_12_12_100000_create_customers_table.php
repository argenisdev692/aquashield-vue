<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * The people a claim is filed for. Email is unique among the active ones; a
 * deleted customer frees it, so the same person can be created again.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('customers', function (Blueprint $table): void {
            $table->id();
            $table->uuid('uuid')->unique();
            $table->string('first_name', 100);
            $table->string('last_name', 100)->nullable();
            // Stored in lower case, so the exact-match unique index below ignores case.
            $table->string('email')->nullable();
            $table->string('cell_phone', 20)->nullable();
            $table->string('home_phone', 20)->nullable();
            $table->string('occupation', 100)->nullable();
            // Who added the record. Audit metadata, not ownership: losing that account keeps the customer.
            $table->foreignId('created_by_id')->nullable()->constrained('users')->cascadeOnUpdate()->nullOnDelete();
            $table->timestamps();
            $table->softDeletes();

            $table->index(['deleted_at', 'created_at']);
            $table->index(['deleted_at', 'last_name', 'first_name']);
            $table->index('created_by_id');
        });

        // PostgreSQL and SQLite. A nullable email never clashes with another missing one.
        DB::statement('create unique index customers_email_active_unique on customers (email) where deleted_at is null and email is not null');
    }

    public function down(): void
    {
        Schema::dropIfExists('customers');
    }
};
