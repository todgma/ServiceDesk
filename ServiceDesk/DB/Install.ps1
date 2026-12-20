# Service Desk DB install script (runs every *.sql in this folder in name order)
# Usage: .\Install.ps1                                   (localhost, Windows auth)
#        .\Install.ps1 -Server "." -User sa -Password "****"
param(
    [string]$Server = "localhost",
    [string]$User = "",
    [string]$Password = ""
)

$ErrorActionPreference = "Stop"

Get-ChildItem -Path $PSScriptRoot -Filter "*.sql" | Sort-Object Name | ForEach-Object {
    Write-Host "Running $($_.Name)" -ForegroundColor Cyan
    $sqlArgs = @("-S", $Server, "-b", "-f", "65001", "-i", $_.FullName)
    if ($User) { $sqlArgs += @("-U", $User, "-P", $Password) } else { $sqlArgs += "-E" }
    & sqlcmd @sqlArgs
    if ($LASTEXITCODE -ne 0) { throw "Failed: $($_.Name)" }
}
Write-Host "Done." -ForegroundColor Green
