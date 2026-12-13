# Run with the Windows JetBrains inspection launcher for your installed IDE.
# Recorded with PyCharm and WebStorm 2026.3.1 on December 13, 2026.
param(
    [Parameter(Mandatory)][string]$Launcher,
    [ValidateSet("analysis","src")][string]$Area="analysis"
)
$ErrorActionPreference="Stop"
$project = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$profile = Join-Path $project ".idea/inspectionProfiles/Contest.xml"
$output = Join-Path $project ("test-results/inspection-{0}-{1}" -f $Area,(Get-Date -Format "yyyyMMdd-HHmmss"))
New-Item -ItemType Directory -Path $output | Out-Null
& $Launcher $project $profile $output -d (Join-Path $project $Area) -v2
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
Get-ChildItem -LiteralPath $output -Filter "*.xml" |
  Where-Object { -not $_.Name.StartsWith(".") } |
  ForEach-Object {
    $results = [xml](Get-Content -LiteralPath $_.FullName -Raw)
    [PSCustomObject]@{ Inspection=$_.BaseName; Items=@($results.problems.problem).Count }
  }
