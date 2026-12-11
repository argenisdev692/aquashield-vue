<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * The model events already refuse to change a closed W-9 or a certification, but
 * a query-builder write, a console session or a later migration skips events. The
 * same rules are held here, so the record of what was signed is not only as strong
 * as the code that happens to be calling it.
 *
 * PostgreSQL is production; SQLite is local and test. Any other driver has no
 * partial indexes either, and is not supported by this module.
 */
return new class extends Migration
{
    /** The only columns that move once a form has left draft. */
    private const array MOVING = ['status', 'superseded_at', 'verified_at', 'verified_by', 'updated_at'];

    public function up(): void
    {
        match (DB::getDriverName()) {
            'pgsql' => $this->postgres(),
            'sqlite' => $this->sqlite(),
            default => null,
        };
    }

    public function down(): void
    {
        match (DB::getDriverName()) {
            'pgsql' => $this->dropPostgres(),
            'sqlite' => $this->dropSqlite(),
            default => null,
        };
    }

    private function postgres(): void
    {
        $moving = implode(', ', array_map(static fn (string $column): string => "'{$column}'", self::MOVING));

        // OR REPLACE: `migrate:fresh` drops tables, not functions.
        DB::unprepared(<<<'SQL'
            CREATE OR REPLACE FUNCTION w9_certifications_append_only() RETURNS trigger LANGUAGE plpgsql AS $$
            BEGIN
                RAISE EXCEPTION 'A certification record cannot be changed or deleted.';
            END;
            $$
            SQL);
        DB::unprepared(<<<'SQL'
            CREATE TRIGGER w9_certifications_append_only BEFORE UPDATE OR DELETE ON w9_certifications
            FOR EACH ROW EXECUTE FUNCTION w9_certifications_append_only()
            SQL);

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
                    AND (to_jsonb(NEW) - ARRAY[{$moving}]) IS DISTINCT FROM (to_jsonb(OLD) - ARRAY[{$moving}]) THEN
                    RAISE EXCEPTION 'A % W-9 cannot be changed; create a new version.', OLD.status;
                END IF;

                RETURN NEW;
            END;
            \$\$
            SQL);
        DB::unprepared(<<<'SQL'
            CREATE TRIGGER w9_forms_closed_is_frozen BEFORE UPDATE OR DELETE ON w9_forms
            FOR EACH ROW EXECUTE FUNCTION w9_forms_closed_is_frozen()
            SQL);
    }

    private function sqlite(): void
    {
        DB::unprepared("CREATE TRIGGER w9_certifications_no_update BEFORE UPDATE ON w9_certifications BEGIN SELECT RAISE(ABORT, 'A certification record cannot be changed or deleted.'); END");
        DB::unprepared("CREATE TRIGGER w9_certifications_no_delete BEFORE DELETE ON w9_certifications BEGIN SELECT RAISE(ABORT, 'A certification record cannot be changed or deleted.'); END");

        DB::unprepared("CREATE TRIGGER w9_forms_no_delete_closed BEFORE DELETE ON w9_forms WHEN OLD.status <> 'draft' BEGIN SELECT RAISE(ABORT, 'Only a draft W-9 can be deleted.'); END");

        DB::unprepared(<<<'SQL'
            CREATE TRIGGER w9_forms_status_moves BEFORE UPDATE OF status ON w9_forms
            WHEN NEW.status <> OLD.status AND NOT (
                (OLD.status = 'draft' AND NEW.status IN ('signed', 'rejected'))
                OR (OLD.status = 'signed' AND NEW.status = 'superseded')
            )
            BEGIN SELECT RAISE(ABORT, 'That W-9 status change is not allowed.'); END
            SQL);

        // Every column but the moving ones, read from the table so none is forgotten.
        $frozen = array_values(array_diff(Schema::getColumnListing('w9_forms'), self::MOVING));
        $changed = implode(' OR ', array_map(static fn (string $column): string => "OLD.{$column} IS NOT NEW.{$column}", $frozen));

        DB::unprepared("CREATE TRIGGER w9_forms_closed_is_frozen BEFORE UPDATE ON w9_forms WHEN OLD.status <> 'draft' AND ({$changed}) BEGIN SELECT RAISE(ABORT, 'A closed W-9 cannot be changed; create a new version.'); END");
    }

    private function dropPostgres(): void
    {
        DB::unprepared('DROP TRIGGER IF EXISTS w9_forms_closed_is_frozen ON w9_forms');
        DB::unprepared('DROP FUNCTION IF EXISTS w9_forms_closed_is_frozen()');
        DB::unprepared('DROP TRIGGER IF EXISTS w9_certifications_append_only ON w9_certifications');
        DB::unprepared('DROP FUNCTION IF EXISTS w9_certifications_append_only()');
    }

    private function dropSqlite(): void
    {
        foreach (['w9_forms_closed_is_frozen', 'w9_forms_status_moves', 'w9_forms_no_delete_closed', 'w9_certifications_no_delete', 'w9_certifications_no_update'] as $trigger) {
            DB::unprepared("DROP TRIGGER IF EXISTS {$trigger}");
        }
    }
};
