# Legacy ownership migration runbook

The migration assigns sessions and any existing roadmap/timetable documents without a `user` owner to the first registered user, identified by normalized email. It never changes an existing non-null owner. **Do not run the apply command until the person responsible for the database has inspected the counts, verified the backup, and explicitly approved the write.**

The migration script is read-only by default. Apply and rollback each make a fresh backup and verify that backup before writing. The utility uses MongoDB transactions when the server supports them. On standalone servers it first persists a complete recovery journal, then applies guarded updates; a crash leaves a migration lock and journal for explicit recovery rather than silently continuing another run.

## 1. Configure a protected backup location and database

Run these commands in PowerShell from the repository root. Set the URI through the approved secret store/environment; do not commit it or paste it into a command transcript.

```powershell
$env:MONGO_URI = "<database URI from your protected configuration>"
$env:BOOTSTRAP_OWNER_EMAIL = "<normalized email of the intended first account>"
$env:MIGRATION_BACKUP_DIR = Join-Path $env:USERPROFILE "study-sprint-backups"
```

The apply process itself creates a unique archive in `MIGRATION_BACKUP_DIR` with `mongodump`, verifies it with `mongorestore --dryRun`, and stops before database writes if either command fails or the archive is empty. The URI is written temporarily to a restrictive-permission MongoDB tools config file, not passed on the child process command line; the temporary config is removed afterward.

## 2. Create and verify a separate manual backup

This PowerShell example creates a protected, temporary MongoDB tools config, creates the archive, then asks `mongorestore` to list archive metadata in dry-run/verbose mode. Check for the application database and every relevant collection that exists (include `studyroadmaps` and/or `studytimetables` when present). No restore writes are performed by this listing command.

```powershell
$databaseName = "<database name from MONGO_URI>"
$backup = Join-Path $env:MIGRATION_BACKUP_DIR ("study-sprint-before-ownership-" + [guid]::NewGuid().ToString() + ".archive.gz")
$configDirectory = Join-Path $env:TEMP ("study-sprint-mongo-tools-" + [guid]::NewGuid().ToString())
$config = Join-Path $configDirectory "mongotools.yml"
New-Item -ItemType Directory -Force -Path $env:MIGRATION_BACKUP_DIR | Out-Null
New-Item -ItemType Directory -Path $configDirectory | Out-Null
try {
    icacls $configDirectory /inheritance:r /grant:r "$($env:USERDOMAIN)\$($env:USERNAME):(OI)(CI)F" "SYSTEM:(OI)(CI)F" | Out-Null
    Set-Content -Path $config -Value ("uri: " + (ConvertTo-Json -Compress $env:MONGO_URI)) -Encoding utf8
    icacls $config /inheritance:r /grant:r "$($env:USERDOMAIN)\$($env:USERNAME):R" "SYSTEM:R" | Out-Null
    mongodump --config="$config" --archive="$backup" --gzip
    if ($LASTEXITCODE -ne 0 -or -not (Test-Path $backup) -or (Get-Item $backup).Length -le 0) { throw "Backup creation failed." }
    $listing = & mongorestore --config="$config" --archive="$backup" --gzip --dryRun --verbose 2>&1 | Out-String
    if ($LASTEXITCODE -ne 0) { throw "Backup archive listing failed." }
    $requiredNamespaces = @("$databaseName.studysessions")
    # Add these only if those collections exist in the source database:
    # $requiredNamespaces += "$databaseName.studyroadmaps"
    # $requiredNamespaces += "$databaseName.studytimetables"
    foreach ($namespace in $requiredNamespaces) {
        if (-not $listing.Contains($namespace)) { throw "Backup is missing $namespace." }
    }
}
finally {
    Remove-Item -LiteralPath $configDirectory -Recurse -Force -ErrorAction SilentlyContinue
}
```

Keep the archive in a protected location. The application migration performs the same listing checks itself and stops before writes if the archive is empty, the tools reject it, or a required namespace is absent.

## 3. Restore-verify in an isolated MongoDB instance

For a real restore test, never target the live URI. Start a temporary local MongoDB instance in a second PowerShell window using a separate data directory and loopback binding:

```powershell
$verificationData = Join-Path $env:TEMP ("study-sprint-mongo-verify-" + [guid]::NewGuid().ToString())
New-Item -ItemType Directory -Path $verificationData | Out-Null
mongod --dbpath="$verificationData" --port=27018 --bind_ip=127.0.0.1
```

Leave that process running. In another PowerShell window, set `$backup` to the archive path printed above and set `$databaseName` to the source database name. Restore only into a new verification database on port `27018`, then check the restored namespaces:

```powershell
$backup = "<full path to the archive>"
$databaseName = "<database name from MONGO_URI>"
$restoreDatabase = "study-sprint-restore-check"
$verificationUri = "mongodb://127.0.0.1:27018/$restoreDatabase"
mongorestore --uri="$verificationUri" --archive="$backup" --gzip --nsInclude="$databaseName.*" --nsFrom="$databaseName.*" --nsTo="$restoreDatabase.*"
if ($LASTEXITCODE -ne 0) { throw "Isolated restore failed." }
mongosh "$verificationUri" --quiet --eval "const required=['studysessions']; for (const name of required) { if (!db.getCollectionNames().includes(name)) quit(2); } printjson({database: db.getName(), collections: db.getCollectionNames()});"
if ($LASTEXITCODE -ne 0) { throw "Isolated restore is missing a required collection." }
```

Add existing roadmap/timetable names to the `required` array when applicable. This restores only to the loopback temporary instance and never uses the live database credentials. Stop the temporary `mongod` with Ctrl+C after verification; retain or remove its temporary data directory according to your local retention policy. Do not use `--drop` or a production URI for verification.

## 4. Read-only dry-run inventory

The dry-run reports total, owned and unowned counts for each recognized collection that exists. It does not create a lock, ledger, backup, or change records.

```powershell
npm run migration:legacy --prefix server
```

Confirm that the configured bootstrap email belongs to the oldest account. The apply command independently checks that identity. If the inventory or owner is unexpected, stop; do not apply.

## 5. Apply (separate explicit approval required)

After reviewing both backups and counts, confirming the intended bootstrap owner, and obtaining explicit approval for this specific database, set the approval gate and run:

```powershell
$env:DATABASE_CHANGE_APPROVED = "YES"
npm run migration:legacy --prefix server -- --apply --confirm=ASSIGN_LEGACY_TO_BOOTSTRAP_OWNER
```

The command prints the verified backup path and ledger run ID on success. Preserve both the ledger and all backups. If it reports a lock or recovery state, stop and inspect before attempting anything else.

## 6. Roll back one completed run

Rollback makes and verifies another fresh backup before writing. It only restores the exact pre-migration field state (missing versus explicitly `null`) and only while the current owner is still the bootstrap owner. It refuses to overwrite a changed owner or claim deleted records were restored.

```powershell
npm run migration:rollback --prefix server -- --run="<run-id>" --confirm=RESTORE_LEGACY_OWNERSHIP
```

If rollback reports conflicts, it leaves the run in `recovery-required` and requires manual review; do not force ownership changes.

## 7. Recover an interrupted standalone-server run

The non-transactional fallback persists its full journal before the first record update and uses a unique persistent lock. If the process stops partway through, the lock remains. After verifying the run and taking another protected backup, run recovery to restore only records still owned by the bootstrap account:

```powershell
npm run migration:legacy --prefix server -- --recover --run="<run-id>" --confirm=RESTORE_LEGACY_OWNERSHIP
```

Recovery retains the lock and records conflicts if an owner changed after the interrupted migration. Resolve those cases manually; never delete the lock or ledger to bypass the safeguard.
