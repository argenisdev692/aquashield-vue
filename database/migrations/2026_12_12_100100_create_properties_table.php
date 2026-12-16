<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * The insured buildings. A property is registered once, whoever owns it: the
 * fingerprint of its address is unique among the active ones, so two spouses
 * cannot each add the same house.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('properties', function (Blueprint $table): void {
            $table->id();
            $table->uuid('uuid')->unique();
            $table->string('address');
            $table->string('address_2', 100)->nullable();
            $table->string('city', 100);
            $table->string('state', 50);
            $table->string('zip_code', 10);
            $table->string('country', 60)->default('US');
            $table->decimal('latitude', 10, 7)->nullable();
            $table->decimal('longitude', 10, 7)->nullable();
            // sha256 of the normalised address: the server computes it, nothing reads it back.
            $table->char('fingerprint', 64);
            // Who added the record. Audit metadata, not ownership.
            $table->foreignId('created_by_id')->nullable()->constrained('users')->cascadeOnUpdate()->nullOnDelete();
            $table->timestamps();
            $table->softDeletes();

            $table->index(['deleted_at', 'created_at']);
            $table->index(['deleted_at', 'state', 'city']);
            $table->index(['deleted_at', 'zip_code']);
            $table->index('created_by_id');
        });

        // PostgreSQL and SQLite. A deleted property frees its address.
        DB::statement('create unique index properties_fingerprint_active_unique on properties (fingerprint) where deleted_at is null');
    }

    public function down(): void
    {
        Schema::dropIfExists('properties');
    }
};
