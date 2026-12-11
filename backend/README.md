# Barangay backend operations

## Local setup

1. Copy `.env.example` to `.env` and set the local credentials. Keep `.env` outside Git.
2. On this Windows/XAMPP setup, run `npm run db:start`, then `npm run db:check`.
3. Run `npm run migrate` before `npm start`. The migration runner checks file hashes and skips already applied migrations.
4. Run `npm test` for account access tests. The frontend has its own `npm run lint` and `npm run build` commands.

`GET /api/health` returns HTTP 200 when the database is reachable and HTTP 503 otherwise.

## Database accounts

`DB_USER` is the application account and should have only SELECT, INSERT, UPDATE, and DELETE on the application schema. `DB_MAINT_USER` is used by migrations and backup/restore; it needs schema administration rights. Do not use the local MySQL root account in the running application.

## Backup and restore

Encrypted backups are stored outside the repository by default, under the current user's `.codex/backups/Barangay-System633WBD` directory. Set `BACKUP_DIR` to choose another private directory. The encryption key is required to restore a backup. `LEGACY_BACKUP_ENCRYPTION_KEY` allows archives made before key rotation to be read.

New backup SQL does not contain `CREATE DATABASE` or `USE` commands, so it can be restored into an isolated schema for testing. Restore rejects archives with database-switching SQL. Test a restore on an isolated schema and compare table counts before considering a live restore.

The earlier `.env` and backup files were removed from Git tracking, but earlier commits can still contain them. Rotate the email app password in its provider account. Review repository history cleanup separately because rewriting shared history affects every clone.

## Weather

`GET /api/weather` caches weather for 10 minutes. It uses OpenWeatherMap when `OPENWEATHER_API_KEY` works and falls back to Open-Meteo when the key is absent or rejected. The homepage credits the provider it uses. A provider outage returns HTTP 503 with a user-facing retry option.

## MariaDB system table repair

The local XAMPP `mysql.db` Aria privilege table was corrupt. A copy of its files was saved outside the repository before repair. MariaDB reported three old privilege rows could not be recovered. If another local database account loses schema access, restore its grant from a trusted record or backup.
