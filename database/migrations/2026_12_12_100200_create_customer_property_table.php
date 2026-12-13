<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Who stands in which relation to which property. One row per pair, and a
 * property has at most one owner whatever the number of co-owners and signers.
 * Soft deleting either side keeps the row, so a restore brings the link back.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('customer_property', function (Blueprint $table): void {
            $table->foreignId('customer_id')->constrained('customers')->cascadeOnUpdate()->cascadeOnDelete();
            $table->foreignId('property_id')->constrained('properties')->cascadeOnUpdate()->cascadeOnDelete();
            $table->string('role', 20);
            $table->timestamps();

            $table->primary(['customer_id', 'property_id']);
            $table->index(['property_id', 'role']);
        });

        // PostgreSQL and SQLite.
        DB::statement("create unique index customer_property_one_owner on customer_property (property_id) where role = 'owner'");
    }

    public function down(): void
    {
        Schema::dropIfExists('customer_property');
    }
};
