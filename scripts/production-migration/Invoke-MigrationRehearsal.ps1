[CmdletBinding()]
param(
  [string]$ContainerName = "caprilinks-pg17-rehearsal-$PID",
  [string]$Image = "public.ecr.aws/supabase/postgres:17.6.1.134",
  [switch]$RemoveContainerAfter
)

$ErrorActionPreference = "Stop"
$projectRoot = (Resolve-Path (Join-Path $PSScriptRoot "..\..")).Path
$migrationsRoot = Join-Path $projectRoot "supabase\migrations"
$manifestPath = Join-Path $PSScriptRoot "migration-order.sha256"
$databaseName = "caprilinks_migration_rehearsal"
$containerCreated = $false

& (Join-Path $PSScriptRoot "Test-MigrationPackage.ps1") -ProjectRoot $projectRoot

function Invoke-Docker {
  param([Parameter(Mandatory)][string[]]$DockerArguments)
  & docker @DockerArguments
  if ($LASTEXITCODE -ne 0) {
    throw "docker $($DockerArguments -join ' ') failed with exit code $LASTEXITCODE"
  }
}

function Invoke-PsqlFile {
  param(
    [Parameter(Mandatory)][string]$FileName,
    [Parameter(Mandatory)][string]$Database
  )
  Write-Host "APPLY $FileName"
  Invoke-Docker -DockerArguments @(
    "exec", $ContainerName, "psql", "-X", "-q", "-v", "ON_ERROR_STOP=1",
    "-1", "-U", "postgres", "-d", $Database,
    "-f", "/rehearsal/migrations/$FileName"
  )
}

function Add-MigrationHistory {
  param([Parameter(Mandatory)][string]$FileName)
  $stem = [System.IO.Path]::GetFileNameWithoutExtension($FileName)
  $parts = $stem -split "_", 2
  if ($parts.Count -ne 2 -or $parts[0] -notmatch "^\d+$") {
    throw "Invalid migration filename: $FileName"
  }
  $sql = @"
insert into supabase_migrations.schema_migrations(version, name, statements)
values ('$($parts[0])', '$($parts[1])', array[]::text[]);
"@
  Invoke-Docker -DockerArguments @(
    "exec", $ContainerName, "psql", "-X", "-q", "-v", "ON_ERROR_STOP=1",
    "-U", "postgres", "-d", $databaseName, "-c", $sql
  )
}

try {
  & docker info --format "{{.ServerVersion}}" | Out-Null
  if ($LASTEXITCODE -ne 0) {
    throw "Docker is unavailable"
  }

  $existing = & docker ps -a --filter "name=^/$ContainerName$" --format "{{.Names}}"
  if ($LASTEXITCODE -ne 0) {
    throw "Could not inspect Docker containers"
  }
  if ($existing) {
    throw "Container '$ContainerName' already exists; choose a unique -ContainerName"
  }

  Invoke-Docker -DockerArguments @(
    "run", "--name", $ContainerName,
    "-e", "POSTGRES_PASSWORD=caprilinks_rehearsal_only",
    "-d", $Image
  )
  $containerCreated = $true

  $health = ""
  for ($attempt = 0; $attempt -lt 45; $attempt++) {
    $health = & docker inspect --format `
      "{{if .State.Health}}{{.State.Health.Status}}{{else}}{{.State.Status}}{{end}}" `
      $ContainerName
    if ($health -eq "healthy") {
      break
    }
    Start-Sleep -Seconds 1
  }
  if ($health -ne "healthy") {
    throw "PostgreSQL 17 container did not become healthy"
  }

  Invoke-Docker -DockerArguments @(
    "exec", $ContainerName, "mkdir", "-p",
    "/rehearsal/migrations", "/rehearsal/package"
  )
  Invoke-Docker -DockerArguments @(
    "cp", "$migrationsRoot\.", "${ContainerName}:/rehearsal/migrations"
  )
  Invoke-Docker -DockerArguments @(
    "cp", "$PSScriptRoot\.", "${ContainerName}:/rehearsal/package"
  )

  Invoke-Docker -DockerArguments @(
    "exec", $ContainerName, "pg_dump", "-U", "postgres", "-d", "postgres",
    "--schema-only", "-Fc", "-f", "/tmp/supabase-system-schema.dump"
  )
  Invoke-Docker -DockerArguments @(
    "exec", $ContainerName, "createdb", "-U", "postgres",
    "-T", "template0", $databaseName
  )
  Invoke-Docker -DockerArguments @(
    "exec", $ContainerName, "pg_restore", "-U", "postgres",
    "-d", $databaseName, "--no-owner", "--no-privileges",
    "/tmp/supabase-system-schema.dump"
  )

  $allMigrations = Get-ChildItem -LiteralPath $migrationsRoot -Filter "*.sql" |
    Sort-Object Name
  $baseline = @(
    $allMigrations |
      Where-Object { $_.Name -le "202606140002_communication_hub_operations.sql" }
  )
  if ($baseline.Count -ne 19) {
    throw "Expected 19 baseline migrations, found $($baseline.Count)"
  }

  foreach ($file in $baseline) {
    Invoke-PsqlFile -FileName $file.Name -Database $databaseName
  }

  $historySql = @"
create schema if not exists supabase_migrations;
create table if not exists supabase_migrations.schema_migrations (
  version text primary key,
  statements text[],
  name text
);
"@
  Invoke-Docker -DockerArguments @(
    "exec", $ContainerName, "psql", "-X", "-q", "-v", "ON_ERROR_STOP=1",
    "-U", "postgres", "-d", $databaseName, "-c", $historySql
  )
  foreach ($file in $baseline) {
    Add-MigrationHistory -FileName $file.Name
  }

  Invoke-Docker -DockerArguments @(
    "exec", $ContainerName, "psql", "-X", "-v", "ON_ERROR_STOP=1",
    "-U", "postgres", "-d", $databaseName,
    "-f", "/rehearsal/package/predeploy-checks.sql"
  )

  $manifest = @(
    Get-Content -LiteralPath $manifestPath |
      Where-Object { $_ -and -not $_.StartsWith("#") } |
      ForEach-Object {
        $parts = $_ -split "\|", 2
        if ($parts.Count -ne 2) {
          throw "Invalid manifest line: $_"
        }
        [pscustomobject]@{ Name = $parts[0]; Hash = $parts[1].ToLowerInvariant() }
      }
  )
  if ($manifest.Count -ne 49) {
    throw "Expected 49 package migrations, found $($manifest.Count)"
  }

  foreach ($item in $manifest) {
    $path = Join-Path $migrationsRoot $item.Name
    if (-not (Test-Path -LiteralPath $path)) {
      throw "Manifest migration is missing: $($item.Name)"
    }
    $actualHash = (Get-FileHash -Algorithm SHA256 -LiteralPath $path).Hash.ToLowerInvariant()
    if ($actualHash -ne $item.Hash) {
      throw "SHA-256 mismatch for $($item.Name)"
    }
  }

  # Simulate the production hard fence. Explicit grants made by historical
  # files cannot bypass a missing schema USAGE privilege.
  Invoke-Docker -DockerArguments @(
    "exec", $ContainerName, "psql", "-X", "-q", "-v", "ON_ERROR_STOP=1",
    "-U", "postgres", "-d", $databaseName,
    "-c", "revoke usage on schema public from anon, authenticated, service_role;"
  )

  foreach ($item in $manifest) {
    Invoke-PsqlFile -FileName $item.Name -Database $databaseName
    Add-MigrationHistory -FileName $item.Name
  }

  Invoke-Docker -DockerArguments @(
    "exec", $ContainerName, "psql", "-X", "-v", "ON_ERROR_STOP=1",
    "-U", "postgres", "-d", $databaseName,
    "-f", "/rehearsal/package/postdeploy-assertions.sql"
  )
  Invoke-Docker -DockerArguments @(
    "exec", $ContainerName, "psql", "-X", "-v", "ON_ERROR_STOP=1",
    "-U", "postgres", "-d", $databaseName,
    "-f", "/rehearsal/package/standard-pro-two-location-tests.sql"
  )

  Invoke-Docker -DockerArguments @(
    "exec", $ContainerName, "psql", "-X", "-q", "-v", "ON_ERROR_STOP=1",
    "-U", "postgres", "-d", $databaseName,
    "-c", "grant usage on schema public to authenticated, service_role;"
  )
  Invoke-Docker -DockerArguments @(
    "exec", $ContainerName, "psql", "-X", "-v", "ON_ERROR_STOP=1",
    "-U", "postgres", "-d", $databaseName,
    "-f", "/rehearsal/package/postdeploy-assertions.sql"
  )

  # Prove the separately approval-gated unlock restores only the historical
  # RPC privileges, then relock in the same rehearsal transaction so the
  # controlled database finishes in the production package's locked state.
  Invoke-Docker -DockerArguments @(
    "exec", $ContainerName, "psql", "-X", "-v", "ON_ERROR_STOP=1",
    "--single-transaction", "-U", "postgres", "-d", $databaseName,
    "-f", "/rehearsal/package/billing-unlock.sql",
    "-f", "/rehearsal/package/billing-unlock-assertions.sql",
    "-f", "/rehearsal/migrations/202607280002_disable_subscription_and_billing_writes.sql",
    "-f", "/rehearsal/package/postdeploy-assertions.sql"
  )
  Write-Host "BILLING_UNLOCK_RELOCK_TEST_OK"

  Write-Host "REHEARSAL_OK postgres=17 baseline=19 historical=45 corrective=4 package=49"
  Write-Host "Container: $ContainerName"
  Write-Host "Database:  $databaseName"
}
finally {
  if ($RemoveContainerAfter -and $containerCreated) {
    & docker rm -f $ContainerName | Out-Null
    if ($LASTEXITCODE -ne 0) {
      Write-Warning "Could not remove rehearsal container '$ContainerName'"
    }
  }
}
