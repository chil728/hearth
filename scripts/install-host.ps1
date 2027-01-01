param([ValidateSet('boot','login')][string]$Mode='boot')
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..')).Path
$identity = [Security.Principal.WindowsIdentity]::GetCurrent()
$admin = ([Security.Principal.WindowsPrincipal]::new($identity)).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
if ($Mode -eq 'boot' -and !$admin) {throw 'Run this installer once from an elevated PowerShell for boot mode.'}
$base=Join-Path $env:LOCALAPPDATA 'Hearth'
$provider=Join-Path $base 'database.json'
$atlas=(Test-Path -LiteralPath $provider) -and ((Get-Content -LiteralPath $provider -Raw | ConvertFrom-Json).provider -ceq 'atlas')
$required=@((Join-Path $root '.next\BUILD_ID'),(Join-Path $base 'backup.json'))
if($atlas){
 $required+=Join-Path $base 'atlas.env'
}else{
 $required+=@((Join-Path $base 'mongo.json'),(Join-Path $base 'db\WiredTiger'))
}
foreach($file in $required){
 if(!(Test-Path -LiteralPath $file)){throw "Missing $file"}
}
$node=(Get-Command node.exe -CommandType Application | Select-Object -First 1).Source
$arguments='"scripts\host.mjs" '+$Mode
if(!$atlas){$arguments+=' "'+(Get-Command mongod.exe -CommandType Application | Select-Object -First 1).Source+'"'}
$task="Hearth Local Host"
$existing=Get-ScheduledTask -TaskName $task -TaskPath '\' -ErrorAction SilentlyContinue
if ($existing) {
 if($existing.Actions.WorkingDirectory -ne $root -or $existing.Actions.Arguments -notmatch 'scripts[\\/]host\.mjs'){ throw 'Task name already in use' }
 if($existing.State -eq 'Running'){Stop-ScheduledTask -TaskName $task; Start-Sleep -Seconds 2}
}
$action=New-ScheduledTaskAction -Execute $node -WorkingDirectory $root -Argument $arguments
if($Mode -eq 'boot'){
 $trigger=New-ScheduledTaskTrigger -AtStartup
 $principal=New-ScheduledTaskPrincipal -UserId $identity.Name -LogonType S4U -RunLevel Limited
}else{
 $trigger=New-ScheduledTaskTrigger -AtLogOn -User $identity.Name
 $principal=New-ScheduledTaskPrincipal -UserId $identity.Name -LogonType Interactive -RunLevel Limited
}
$options=New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable -MultipleInstances IgnoreNew -ExecutionTimeLimit ([TimeSpan]::Zero) -RestartInterval (New-TimeSpan -Minutes 1) -RestartCount 999
Register-ScheduledTask -TaskName $task -Description 'Hearth: Next.js, MongoDB connection and daily encrypted backups' -Action $action -Principal $principal -Trigger $trigger -Settings $options -Force | Out-Null
Start-ScheduledTask -TaskName $task
Start-Sleep -Seconds 4
$registered=Get-ScheduledTask -TaskName $task
$info=Get-ScheduledTaskInfo -TaskName $task
if($registered.State -ne 'Running'){throw "Hearth did not start: $($info.LastTaskResult)"}
Write-Output "Hearth is running in $Mode mode"
