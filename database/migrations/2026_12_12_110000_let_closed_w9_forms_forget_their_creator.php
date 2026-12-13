<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * `w9_forms.created_by` is `nullOnDelete`, but a foreign-key action is an UPDATE and
 * fires the freeze trigger, so deleting the user who created a closed form was
 * refused. The column may now become NULL on a closed form, which is all the
 * action does, and still may not be set to anyone else.
 *
 * Replaces the trigger of `2026_12_11_120000_make_w9_records_immutable`; PostgreSQL
 * is production, SQLite is local and test.
 */
return new class extends Migration
{
    /** The only columns that move once a form has left draft. */
    private const array MOVING = ['status', 'superseded_at', 'verified_at', 'verified_by', 'updated_at'];

    public function up(): void
    {
        match (DB::getDriverName()) {
            'pgsql' => $this->postgres(true),
            'sqlite' => $this->sqlite(true),
            default => null,
        };
    }

    public function down(): void
    {
        match (DB::getDriverName()) {
            'pgsql' => $this->postgres(false),
            'sqlite' => $this->sqlite(false),
            default => null,
        };
    }

    private function postgres(bool $creatorMayBeForgotten): void
    {
        $moving = array_map(static fn (string $column): string => "'{$column}'", $creatorMayBeForgotten ? [...self::MOVING, 'created_by'] : self::MOVING);
        $list = implode(', ', $moving);
        $creator = $creatorMayBeForgotten ? ' OR (NEW.created_by IS DISTINCT FROM OLD.created_by AND NEW.created_by IS NOT NULL)' : '';

        DB::unprepared(<<<SQL
            CREATE OR REPLACE FUNCTION w9_forms_closed_is_frozen() RETURNS trigger LANGUAGE plpgsql AS \$\$
            BEGIN
                IF TG_OP = 'DELETE' THEN
                    IF OLD.status <> 'draft' THEN
                        RAISE EXCEPTION 'Only a draft W-9 can be deleted.';
                    END IF;

                    RETURN OLD;
                END IF;

                IF NEW.status <> OLD.status AND NOT (
                    (OLD.status = 'draft' AND NEW.status IN ('signed', 'rejected'))
                    OR (OLD.status = 'signed' AND NEW.status = 'superseded')
                ) THEN
                    RAISE EXCEPTION 'A % W-9 cannot become %.', OLD.status, NEW.status;
                END IF;

                IF OLD.status <> 'draft'
                    AND ((to_jsonb(NEW) - ARRAY[{$list}]) IS DISTINCT FROM (to_jsonb(OLD) - ARRAY[{$list}]){$creator}) THEN
                    RAISE EXCEPTION 'A % W-9 cannot be changed; create a new version.', OLD.status;
                END IF;

                RETURN NEW;
            END;
            \$\$
            SQL);
    }

    private function sqlite(bool $creatorMayBeForgotten): void
    {
        DB::unprepared('DROP TRIGGER IF EXISTS w9_forms_closed_is_frozen');

        // Every column but the moving ones, read from the table so none is forgotten.
        $skipped = $creatorMayBeForgotten ? [...self::MOVING, 'created_by'] : self::MOVING;
        $frozen = array_values(array_diff(Schema::getColumnListing('w9_forms'), $skipped));
        $changed = implode(' OR ', array_map(static fn (string $column): string => "OLD.{$column} IS NOT NEW.{$column}", $frozen));

        if ($creatorMayBeForgotten) {
            $changed .= ' OR (OLD.created_by IS NOT NEW.created_by AND NEW.created_by IS NOT NULL)';
        }

        DB::unprepared("CREATE TRIGGER w9_forms_closed_is_frozen BEFORE UPDATE ON w9_forms WHEN OLD.status <> 'draft' AND ({$changed}) BEGIN SELECT RAISE(ABORT, 'A closed W-9 cannot be changed; create a new version.'); END");
    }
};
