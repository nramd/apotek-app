$ErrorActionPreference = "Stop"

# Skrip backup database Farmatix untuk Windows 11 (Docker Desktop + Task Scheduler).
# Menjalankan pg_dump & gzip langsung di dalam container `postgres` agar file .sql.gz
# tidak rusak oleh encoding redirection PowerShell.

$ProjectRoot = Split-Path -Parent $PSScriptRoot
Set-Location $ProjectRoot

$EnvVars = @{}
$EnvFile = Join-Path $ProjectRoot ".env"
if (Test-Path $EnvFile) {
  Get-Content $EnvFile | ForEach-Object {
    $Line = $_.Trim()
    if (-not $Line -or $Line.StartsWith("#")) { return }
    $Idx = $Line.IndexOf("=")
    if ($Idx -lt 1) { return }
    $Key = $Line.Substring(0, $Idx).Trim()
    $Val = $Line.Substring($Idx + 1).Trim()
    if (
      ($Val.StartsWith('"') -and $Val.EndsWith('"')) -or
      ($Val.StartsWith("'") -and $Val.EndsWith("'"))
    ) {
      if ($Val.Length -ge 2) {
        $Val = $Val.Substring(1, $Val.Length - 2)
      }
    }
    $EnvVars[$Key] = $Val
  }
}

function Get-ConfigValue {
  param(
    [string]$Name,
    [string]$DefaultValue
  )
  if ($EnvVars.ContainsKey($Name) -and -not [string]::IsNullOrWhiteSpace($EnvVars[$Name])) {
    return $EnvVars[$Name]
  }
  $ProcVal = [Environment]::GetEnvironmentVariable($Name)
  if (-not [string]::IsNullOrWhiteSpace($ProcVal)) {
    return $ProcVal
  }
  return $DefaultValue
}

$UseProdCaddy = Get-ConfigValue -Name "USE_PROD_CADDY" -DefaultValue "false"
$UseTunnel = Get-ConfigValue -Name "USE_CLOUDFLARE_TUNNEL" -DefaultValue "false"
$RetentionRaw = Get-ConfigValue -Name "BACKUP_RETENTION_DAYS" -DefaultValue "14"
$OffsiteDir = Get-ConfigValue -Name "OFFSITE_BACKUP_DIR" -DefaultValue ""

$RetentionDays = 14
[void][int]::TryParse($RetentionRaw, [ref]$RetentionDays)

docker info *> $null
if ($LASTEXITCODE -ne 0) {
  Write-Error "[backup] Docker Desktop belum berjalan. Silakan nyalakan Docker Desktop terlebih dahulu."
  exit 1
}

$ComposeArgs = @("compose", "-f", "docker-compose.yml")
if ($UseProdCaddy -eq "true") {
  $ComposeArgs += @("-f", "docker-compose.prod.yml")
}
if ($UseTunnel -eq "true") {
  $ComposeArgs += @("-f", "docker-compose.tunnel.yml")
}

$BackupDir = Join-Path $ProjectRoot "backups"
New-Item -ItemType Directory -Force -Path $BackupDir | Out-Null

$Timestamp = Get-Date -Format "yyyyMMdd_HHmmss"
$FileName = "apotek_db_$Timestamp.sql.gz"
$OutFile = Join-Path $BackupDir $FileName

Write-Host "[backup] Mencadangkan database dari container postgres ke $OutFile ..."
$ShellCmd = 'set -e; pg_dump -U ${POSTGRES_USER:-apotek} -d ${POSTGRES_DB:-apotek_db} --no-owner --no-acl | gzip -9 > /backups/$1 && gzip -t /backups/$1'
& docker @ComposeArgs exec -T postgres sh -c $ShellCmd _ $FileName
if ($LASTEXITCODE -ne 0) {
  Write-Error "[backup] Gagal menjalankan pg_dump di dalam container postgres."
  exit 1
}

if (-not (Test-Path $OutFile)) {
  Write-Error "[backup] File backup tidak ditemukan di $OutFile."
  exit 1
}

$SizeKB = [Math]::Round((Get-Item $OutFile).Length / 1KB, 1)
Write-Host "[backup] Sukses: $OutFile ($SizeKB KB)"

if (-not [string]::IsNullOrWhiteSpace($OffsiteDir)) {
  if (Test-Path $OffsiteDir) {
    $OffsiteDest = Join-Path $OffsiteDir $FileName
    Copy-Item -Path $OutFile -Destination $OffsiteDest -Force
    Write-Host "[backup] Salinan offsite tersimpan di $OffsiteDest"
  } else {
    Write-Warning "[backup] OFFSITE_BACKUP_DIR ('$OffsiteDir') tidak ditemukan; salinan offsite dilewati."
  }
}

if ($RetentionDays -gt 0) {
  $Cutoff = (Get-Date).AddDays(-$RetentionDays)
  Get-ChildItem -Path $BackupDir -Filter "apotek_db_*.sql.gz" -File |
    Where-Object { $_.LastWriteTime -lt $Cutoff } |
    Remove-Item -Force
  Write-Host "[backup] Rotasi selesai (retensi: $RetentionDays hari)."
}
