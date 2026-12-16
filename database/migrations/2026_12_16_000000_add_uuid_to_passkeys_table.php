<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

/**
 * Adds the public UUIDv7 to passkeys without touching the package's integer key.
 * Existing rows are backfilled before the column becomes non-null and unique.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasColumn('passkeys', 'uuid')) {
            Schema::table('passkeys', static function (Blueprint $table): void {
                $table->uuid('uuid')->nullable()->after('id');
            });
        }

        DB::table('passkeys')
            ->whereNull('uuid')
            ->select('id')
            ->chunkById(200, static function ($rows): void {
                foreach ($rows as $row) {
                    DB::table('passkeys')
                        ->where('id', $row->id)
                        ->update(['uuid' => (string) Str::uuid7()]);
                }
            });

        Schema::table('passkeys', static function (Blueprint $table): void {
            $table->uuid('uuid')->nullable(false)->change();
        });

        Schema::table('passkeys', static function (Blueprint $table): void {
            $table->unique('uuid');
        });
    }

    public function down(): void
    {
        Schema::table('passkeys', static function (Blueprint $table): void {
            $table->dropUnique(['uuid']);
            $table->dropColumn('uuid');
        });
    }
};
