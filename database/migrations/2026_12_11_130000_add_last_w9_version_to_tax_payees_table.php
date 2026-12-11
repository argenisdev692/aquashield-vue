<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * The highest version number ever given to a payee's form. A draft can be deleted,
 * so the highest version still stored is not enough: its number would be given
 * again, and "version 3" in a file name or an audit entry would name two forms.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('tax_payees', function (Blueprint $table): void {
            $table->unsignedInteger('last_w9_version')->default(0)->after('display_name');
        });

        DB::statement('update tax_payees set last_w9_version = coalesce((select max(version) from w9_forms where w9_forms.tax_payee_id = tax_payees.id), 0)');
    }

    public function down(): void
    {
        Schema::table('tax_payees', function (Blueprint $table): void {
            $table->dropColumn('last_w9_version');
        });
    }
};
