param([int]$Port = 8090, [switch]$SkipBuild)
$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath (Split-Path -Parent $PSScriptRoot)
if (-not $SkipBuild) {
    $env:MAVEN_USER_HOME = Join-Path $PWD '.tools\maven'
    & .\mvnw.cmd "-Dmaven.repo.local=$PWD\.m2" -B -ntp -DskipTests package
    if ($LASTEXITCODE -ne 0) { throw 'Build failed.' }
}
Write-Host "RepairDesk is starting at http://localhost:$Port (Ctrl+C to stop)"
& java -jar target/repairdesk-1.0.0.jar "--server.port=$Port" --debug=false
exit $LASTEXITCODE
