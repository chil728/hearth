$ErrorActionPreference = 'Stop'
$homeDir = if ($env:HEARTH_DATA_DIR) { $env:HEARTH_DATA_DIR } else { Join-Path $env:LOCALAPPDATA 'Hearth' }
$port = if ($env:HEARTH_MONGO_PORT) { [int]$env:HEARTH_MONGO_PORT } else { 27018 }
if (!(Test-Path -LiteralPath $homeDir)) {
  New-Item -Path $homeDir -ItemType Directory | Out-Null
  $sid = [System.Security.Principal.WindowsIdentity]::GetCurrent().User.Value
  icacls.exe $homeDir /inheritance:r /grant:r "*$($sid):(OI)(CI)F" "*S-1-5-18:(OI)(CI)F" | Out-Null
  if ($LASTEXITCODE) { throw 'Unable to restrict Hearth data directory.' }
}
$data = Join-Path $homeDir 'db'
$log = Join-Path $homeDir 'mongo.log'
$secrets = Join-Path $homeDir 'mongo.json'
if (Get-NetTCPConnection -State Listen -LocalPort $port -ErrorAction SilentlyContinue) {
  if (!(Test-Path $secrets)) { throw "Port $port already in use." }
  node (Join-Path $PSScriptRoot 'provision.mjs')
  exit $LASTEXITCODE
}
New-Item -Path $data -ItemType Directory -Force | Out-Null
$process = Start-Process -FilePath (Get-Command mongod.exe -CommandType Application | Select-Object -First 1).Source -WindowStyle Hidden -PassThru -ArgumentList @(
  '--bind_ip', '127.0.0.1', '--port', $port, '--auth', '--dbpath', ('"' + $data + '"'),
  '--logpath', ('"' + $log + '"'), '--logappend', '--wiredTigerCacheSizeGB', '0.25'
)
for ($i = 0; $i -lt 80; $i++) {
  if ($process.HasExited) { throw "MongoDB stopped. See $log" }
  if (Get-NetTCPConnection -LocalPort $port -State Listen -OwningProcess $process.Id -ErrorAction SilentlyContinue) { break }
  Start-Sleep -Milliseconds 250
}
if ($i -ge 80) { throw "MongoDB startup timeout. See $log" }
node (Join-Path $PSScriptRoot 'provision.mjs') --provision
exit $LASTEXITCODE
