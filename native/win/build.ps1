# Builds native/win/bin/asku-helper.exe with the C# compiler that is part of Windows. Nothing to install.
$ErrorActionPreference = 'Stop'

$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$source = Join-Path $here 'AskuHelper.cs'
$bin = Join-Path $here 'bin'
$exe = Join-Path $bin 'asku-helper.exe'
$framework = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319'
$csc = Join-Path $framework 'csc.exe'

function Stop-Build([string]$why) {
    Write-Host "BUILD FAILED: $why" -ForegroundColor Red
    exit 1
}

# The UI Automation and speech assemblies sit in the WPF folder, or else in the assembly cache.
function Find-Assembly([string]$name) {
    $places = @(
        (Join-Path $framework "WPF\$name.dll"),
        (Join-Path $framework "$name.dll"),
        (Join-Path ${env:ProgramFiles(x86)} "Reference Assemblies\Microsoft\Framework\.NETFramework\v4.8\$name.dll")
    )
    foreach ($place in $places) { if (Test-Path -LiteralPath $place) { return $place } }
    foreach ($cache in 'GAC_MSIL', 'GAC_64') {
        $found = Get-ChildItem -Path (Join-Path $env:WINDIR "Microsoft.NET\assembly\$cache\$name\v4.0*\$name.dll") -ErrorAction SilentlyContinue | Select-Object -First 1
        if ($found) { return $found.FullName }
    }
    Stop-Build "$name.dll was not found. .NET Framework 4.8 must be installed."
}

try {
    if (-not (Test-Path -LiteralPath $csc)) { Stop-Build "$csc is missing. .NET Framework 4.8 must be installed." }
    New-Item -ItemType Directory -Force -Path $bin | Out-Null
    # An old build must never pass for a new one.
    if (Test-Path -LiteralPath $exe) { Remove-Item -LiteralPath $exe -Force }

    $options = @('/nologo', '/noconfig', '/target:exe', '/platform:x64', '/optimize+', '/warn:4', '/codepage:65001', '/utf8output', "/out:$exe")
    foreach ($name in 'System', 'System.Core', 'System.Drawing', 'System.Web.Extensions', 'System.Speech', 'WindowsBase', 'UIAutomationClient', 'UIAutomationTypes') {
        $options += "/reference:$(Find-Assembly $name)"
    }
    & $csc $options $source
    if ($LASTEXITCODE -ne 0) { Stop-Build "the compiler ended with code $LASTEXITCODE." }
    if (-not (Test-Path -LiteralPath $exe)) { Stop-Build 'the compiler wrote no program.' }
}
catch { Stop-Build $_.Exception.Message }

Write-Host "Built $exe"
exit 0
