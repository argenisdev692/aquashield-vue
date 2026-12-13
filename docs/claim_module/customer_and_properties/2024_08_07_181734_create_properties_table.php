<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('properties', function (Blueprint $table) {
            $table->id();
            $table->string('uuid')->unique();
            $table->string('property_address');
            $table->string('property_address_2')->nullable();
            $table->string('property_state')->nullable();
            $table->string('property_city')->nullable();
            $table->string('property_postal_code')->nullable();
            $table->string('property_country')->nullable();
            $table->string('property_latitude')->nullable();
            $table->string('property_longitude')->nullable();
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('properties');
    }
};
