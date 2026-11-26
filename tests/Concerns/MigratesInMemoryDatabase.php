<?php

namespace Tests\Concerns;

use Illuminate\Support\Facades\DB;
use RuntimeException;

/**
 * Gives a test an empty schema WITHOUT RefreshDatabase: nothing is ever dropped or refreshed.
 * It only runs `migrate`, and only when the connection really is an in-memory SQLite database, which
 * disappears with the test. On any other database (local, production…) it stops before touching it.
 */
trait MigratesInMemoryDatabase
{
    protected function migrateInMemoryDatabase(): void
    {
        $connection = DB::connection();

        if (! app()->environment('testing') || $connection->getDriverName() !== 'sqlite' || $connection->getDatabaseName() !== ':memory:') {
            throw new RuntimeException(static::class.' only runs on the in-memory SQLite test database.');
        }

        $this->artisan('migrate')->assertSuccessful();
    }
}
