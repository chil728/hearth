param([Parameter(Mandatory=$true)][string]$Destination)
$ErrorActionPreference = 'Stop'
$target = [IO.Path]::GetFullPath($Destination)
if ($target -notmatch '^[A-Za-z]:\\' -or $target -eq [IO.Path]::GetPathRoot($target)) {throw 'Choose a dedicated local backup folder.'}
$base = if ($env:HEARTH_DATA_DIR) { $env:HEARTH_DATA_DIR } else { Join-Path $env:LOCALAPPDATA 'Hearth' }
if (!(Test-Path -LiteralPath (Join-Path $base 'mongo.json')) -and !(Test-Path -LiteralPath (Join-Path $base 'atlas.env'))) {throw 'Initialize the database first.'}
if (!(Test-Path -LiteralPath $target)) {
 New-Item -ItemType Directory -Path $target -ErrorAction Stop | Out-Null
 $sid = [System.Security.Principal.WindowsIdentity]::GetCurrent().User.Value
 icacls.exe $target /inheritance:r /grant:r "*$($sid):(OI)(CI)F" "*S-1-5-18:(OI)(CI)F" | Out-Null
 if ($LASTEXITCODE) { throw 'Unable to protect backup directory.' }
} elseif (!(Test-Path -LiteralPath (Join-Path $base 'backup.json'))) {throw 'Choose a new folder. Existing permissions were not changed.'}
if (!(Get-Acl -LiteralPath $target).AreAccessRulesProtected) { throw 'Backup directory must have a restricted ACL.' }
node (Join-Path $PSScriptRoot 'backup.mjs') init $target
exit $LASTEXITCODE
