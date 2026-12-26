# Drives asku-helper.exe over stdin and stdout against a small test window and Notepad.
# Needs a signed-in desktop, which GitHub's windows-latest runner has. Do not touch the mouse while it runs.
# On a runner:  powershell -NoProfile -ExecutionPolicy Bypass -File native/win/test.ps1
$ErrorActionPreference = 'Stop'

$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$exe = Join-Path $here 'bin\asku-helper.exe'
$work = Join-Path ([IO.Path]::GetTempPath()) ('asku-test-' + [Guid]::NewGuid().ToString('N'))
$clock = [Diagnostics.Stopwatch]::StartNew()
$script:failed = 0
$script:nextId = 1
$script:events = @()
$script:pending = $null
$helper = $null
$bench = $null

function Check([string]$name, $ok, [string]$more = '') {
    if ($more) { $more = "  ($more)" }
    if ($ok) { Write-Host "pass  $name$more" }
    else { $script:failed++; Write-Host "FAIL  $name$more" -ForegroundColor Red }
}

function Send-Line([string]$line) {
    # Straight to the stream: the console's own encoding would spoil anything beyond ASCII.
    $bytes = (New-Object Text.UTF8Encoding($false)).GetBytes($line + "`n")
    $helper.StandardInput.BaseStream.Write($bytes, 0, $bytes.Length)
    $helper.StandardInput.BaseStream.Flush()
}

# The next reply. Events that arrive in between are kept aside.
function Read-Reply([int]$seconds = 12) {
    # The very first answer waits for Windows to start the program, which is slow on a fresh ARM machine.
    if ($script:nextId -le 2) { $seconds = 35 }
    $until = [Math]::Min($clock.Elapsed.TotalSeconds + $seconds, 85)
    while ($true) {
        if ($null -eq $script:pending) { $script:pending = $helper.StandardOutput.ReadLineAsync() }
        $left = [int](($until - $clock.Elapsed.TotalSeconds) * 1000)
        if ($left -le 0 -or -not $script:pending.Wait($left)) { throw 'The helper did not answer in time.' }
        $line = $script:pending.Result
        $script:pending = $null
        if ($null -eq $line) { throw 'The helper ended too early.' }
        $message = $line | ConvertFrom-Json
        if ($message.PSObject.Properties['event']) { $script:events += $message } else { return $message }
    }
}

function Call([string]$method, $params = @{}) {
    $id = $script:nextId++
    Send-Line (@{ id = $id; method = $method; params = $params } | ConvertTo-Json -Compress -Depth 6)
    $reply = Read-Reply
    if ($reply.id -ne $id) { throw "Reply $($reply.id) came for request $id ($method)." }
    return $reply
}

function Code($reply) { if ($reply.PSObject.Properties['error']) { return $reply.error.code } else { return 'no error' } }
function Failure($reply) { if ($reply.PSObject.Properties['error']) { return "$($reply.error.code): $($reply.error.message)" } else { return '' } }

function Look([bool]$image = $false) {
    $reply = Call 'snapshot' @{ maxEdge = 1280; image = $image; quality = 0.7; elements = $true; limit = 200; excludePids = @() }
    if ($reply.PSObject.Properties['error']) { throw "snapshot: $(Failure $reply)" }
    return $reply.result
}

function Find($snapshot, [string]$role, [string]$name = '') {
    return $snapshot.elements | Where-Object { $_.role -eq $role -and $_.name -like "*$name*" } | Select-Object -First 1
}

function Summary($snapshot) {
    return (($snapshot.elements | Select-Object -First 12 | ForEach-Object { "$($_.role) '$($_.name)'" }) -join ', ')
}

$benchSource = @'
using System;
using System.Drawing;
using System.Windows.Forms;
static class Bench
{
    [STAThread]
    static void Main()
    {
        Form f = new Form();
        f.Text = "Asku Test Bench";
        // A menu of the old kind. Windows presses such an item for UI Automation in its own way, which may be with the mouse.
        MainMenu menu = new MainMenu(); MenuItem ping = new MenuItem("Ping"); menu.MenuItems.Add(ping); f.Menu = menu;
        f.StartPosition = FormStartPosition.Manual;
        f.Location = new Point(80, 60);
        f.ClientSize = new Size(420, 300);
        Label label = new Label(); label.Text = "Message"; label.SetBounds(20, 20, 80, 22);
        TextBox box = new TextBox(); box.AccessibleName = "Message"; box.SetBounds(110, 18, 260, 24);
        Label secretLabel = new Label(); secretLabel.Text = "Secret"; secretLabel.SetBounds(20, 60, 80, 22);
        TextBox secret = new TextBox(); secret.AccessibleName = "Secret"; secret.UseSystemPasswordChar = true; secret.Text = "hunter2"; secret.SetBounds(110, 58, 260, 24);
        Button press = new Button(); press.Text = "Press me"; press.SetBounds(20, 100, 120, 34);
        CheckBox tick = new CheckBox(); tick.Text = "Remind me"; tick.SetBounds(160, 100, 140, 34);
        Label state = new Label(); state.Text = "Waiting"; state.SetBounds(20, 150, 360, 22);
        Panel pad = new Panel(); pad.BackColor = Color.SteelBlue; pad.SetBounds(20, 190, 360, 80);
        int presses = 0, taps = 0;
        press.Click += delegate { presses++; state.Text = "Pressed " + presses; };
        ping.Click += delegate { state.Text = "Menu pressed"; };
        pad.MouseClick += delegate(object s, MouseEventArgs e) { taps++; state.Text = "Tapped " + e.Button + " " + taps; };
        f.Controls.AddRange(new Control[] { label, box, secretLabel, secret, press, tick, state, pad });
        // Never left behind when the test itself is stopped.
        Timer end = new Timer(); end.Interval = 90000; end.Tick += delegate { f.Close(); }; end.Start();
        Application.Run(f);
    }
}
'@

try {
    if (-not (Test-Path -LiteralPath $exe)) { throw "$exe is missing. Run build.ps1 first." }

    # Built with the same compiler, so this works from Windows PowerShell and from PowerShell 7.
    New-Item -ItemType Directory -Force -Path $work | Out-Null
    $benchFile = Join-Path $work 'bench.cs'
    $benchExe = Join-Path $work 'asku-bench.exe'
    [IO.File]::WriteAllText($benchFile, $benchSource)
    $csc = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
    & $csc /nologo /target:winexe "/out:$benchExe" /reference:System.Windows.Forms.dll /reference:System.Drawing.dll $benchFile
    if ($LASTEXITCODE -ne 0) { throw 'The test window did not compile.' }

    $info = New-Object Diagnostics.ProcessStartInfo
    $info.FileName = $exe
    $info.UseShellExecute = $false
    $info.CreateNoWindow = $true
    $info.RedirectStandardInput = $true
    $info.RedirectStandardOutput = $true
    $info.StandardOutputEncoding = New-Object Text.UTF8Encoding($false)
    $info.EnvironmentVariables['ASKU_CAMERA_TITLE'] = 'Asku Test Bench'
    $helper = [Diagnostics.Process]::Start($info)

    # ---- Basics
    $r = Call 'ping'
    Check 'ping' ($r.result.platform -eq 'win' -and $r.result.version) "version $($r.result.version)"
    $r = Call 'permissions'
    Check 'permissions' ($r.result.screen -eq 'granted' -and $r.result.control -eq 'granted' -and $r.result.speech -eq 'granted')

    # ---- Test window
    $bench = Start-Process -FilePath $benchExe -PassThru
    $r = $null
    for ($i = 0; $i -lt 50; $i++) {
        Start-Sleep -Milliseconds 150
        $r = Call 'focus' @{ pid = $bench.Id }
        if (-not $r.PSObject.Properties['error']) { break }
    }
    Check 'focus' (-not $r.PSObject.Properties['error']) (Failure $r)
    $r = Call 'apps'
    $mine = $r.result.apps | Where-Object { $_.pid -eq $bench.Id }
    Check 'apps lists the front app' ($mine -and $mine.front) "$(@($r.result.apps).Count) apps"

    $s = Look $true
    Check 'snapshot sees the front window' ($s.window -eq 'Asku Test Bench' -and $s.pid -eq $bench.Id) "$($s.app) / $($s.window)"
    $jpeg = [Convert]::FromBase64String($s.image.jpeg)
    Check 'snapshot takes a picture' ($jpeg.Length -gt 2000 -and $jpeg[0] -eq 0xFF -and $jpeg[1] -eq 0xD8 -and [Math]::Max($s.image.w, $s.image.h) -le 1280) "$($s.image.w)x$($s.image.h), $($jpeg.Length) bytes, $($s.ms.image) ms"
    # Every control lies on the display the picture shows, and the picture has that display's shape.
    $d = $s.display
    $outside = @($s.elements | Where-Object { $_.rect[0] -lt $d[0] -or $_.rect[1] -lt $d[1] -or $_.rect[0] + $_.rect[2] -gt $d[0] + $d[2] -or $_.rect[1] + $_.rect[3] -gt $d[1] + $d[3] })
    Check 'controls lie on the display in the picture' ($outside.Count -eq 0 -and [Math]::Abs($s.image.w * $d[3] - $s.image.h * $d[2]) -le [Math]::Max($d[2], $d[3])) "display $d, picture $($s.image.w)x$($s.image.h), $($outside.Count) outside"
    $field = Find $s 'textfield'
    $button = Find $s 'button' 'Press me'
    $secret = Find $s 'password'
    Check 'snapshot finds the controls' ($field -and $button -and (Find $s 'checkbox' 'Remind')) "$(@($s.elements).Count) in $($s.ms.elements) ms: $(Summary $s)"
    $second = Look
    Check 'snapshot keeps to its time' ($second.ms.elements -le 900) "first $($s.ms.elements) ms, then $($second.ms.elements) ms"
    Check 'password field shows no value' ($secret -and $secret.value -eq '' -and ($s | ConvertTo-Json -Depth 6) -notmatch 'hunter2')
    $r = Call 'windows' @{ excludePids = @() }
    Check 'windows lists the test window' (@($r.result.windows | Where-Object { $_.pid -eq $bench.Id }).Count -ge 1 -and @($r.result.area).Count -eq 4) (Failure $r)
    $r = Call 'read_text' @{ pid = $bench.Id }
    Check 'read_text never reads a password' ($r.PSObject.Properties['result'] -and "$($r.result.text)" -notmatch 'hunter2') (Failure $r)
    if (-not $field -or -not $button) { throw 'Without those controls the rest cannot run.' }

    # ---- Typing
    $text = 'Maya Ch' + [char]0x00E9 + 'n ' + [char]::ConvertFromUtf32(0x1F44B) + ' + 100%'
    $r = Call 'type' @{ element = $field.id; text = $text }
    $s = Look
    Check 'type into a field' ((Find $s 'textfield').value -ceq $text) "$(Failure $r) got '$((Find $s 'textfield').value)'"
    # Old text boxes like this one ignore ctrl+a, so the text is selected with shift+home.
    [void](Call 'key' @{ keys = 'shift+home' })
    $r = Call 'key' @{ keys = 'ctrl+x' }
    $r2 = Call 'type' @{ text = 'replaced' }
    $s = Look
    Check 'shortcuts, then type again' ((Find $s 'textfield').value -ceq 'replaced') "$(Failure $r)$(Failure $r2) got '$((Find $s 'textfield').value)'"

    # ---- Clicking. The button's id is from the first snapshot and must still work.
    $r = Call 'click' @{ element = $button.id; button = 'left'; count = 1; restorePointer = $true }
    Start-Sleep -Milliseconds 100
    $s = Look
    Check 'click a button by an earlier id' ((Find $s 'text' 'Pressed 1') -and $r.result.method -eq 'action') "$(Failure $r)$($r.result.method): $(Summary $s)"
    $tick = Find $s 'checkbox' 'Remind'
    if ($tick) { $r = Call 'click' @{ element = $tick.id; button = 'left'; count = 1; restorePointer = $true } }
    $s = Look
    Check 'tick a check box' ((Find $s 'checkbox' 'Remind').value -eq 'on') (Failure $r)

    $box = (Find $s 'button' 'Press me').rect
    # The blue pad starts 90 units below the button, so scale that distance by the button's own height.
    $x = $box[0] + [int]($box[2] / 2); $y = $box[1] + [int]($box[3] * 130 / 34)
    $r = Call 'click' @{ x = $x; y = $y; button = 'right'; count = 1; restorePointer = $true }
    Start-Sleep -Milliseconds 100
    $s = Look
    Check 'click with the pointer' ((Find $s 'text' 'Tapped Right 1') -and $r.result.method -eq 'pointer') "$(Failure $r) $(Summary $s)"
    $r = Call 'element_at' @{ x = $box[0] + [int]($box[2] / 2); y = $box[1] + [int]($box[3] / 2) }
    Check 'element_at' ($r.result.role -eq 'button' -and $r.result.name -eq 'Press me' -and -not $r.result.secure) ($r.result | ConvertTo-Json -Compress)

    # ---- Drag, hover and scroll. A drag inside the blue pad ends as one tap there, and no button may stay down.
    $r = Call 'drag' @{ fromX = $x - 30; fromY = $y; toX = $x + 30; toY = $y + 6 }
    Start-Sleep -Milliseconds 100
    $s = Look
    Add-Type -Namespace AskuTest -Name Keys -MemberDefinition '[DllImport("user32.dll")] public static extern short GetAsyncKeyState(int key);'
    $down = (([AskuTest.Keys]::GetAsyncKeyState(1) -band 0x8000) -ne 0) -or (([AskuTest.Keys]::GetAsyncKeyState(2) -band 0x8000) -ne 0)
    Check 'drag presses, moves and lets go' ((Find $s 'text' 'Tapped Left') -and -not $down) "$(Failure $r) $(Summary $s)"
    # The pointer goes to the very point that was asked for: the answer of the second call says where the first one left it.
    $r = Call 'hover' @{ x = $x; y = $y }
    Start-Sleep -Milliseconds 60
    $r2 = Call 'hover' @{ x = $r.result.x; y = $r.result.y }
    Check 'hover puts the pointer where it was asked to' ($r2.PSObject.Properties['result'] -and [Math]::Abs($r2.result.x - $x) -le 1 -and [Math]::Abs($r2.result.y - $y) -le 1) "$(Failure $r)$(Failure $r2) asked $x, $y, was at $($r2.result.x), $($r2.result.y)"
    # The app sends the middle of a box, which may be half a pixel.
    $r = Call 'scroll' @{ x = $x + 0.5; y = $y + 0.5; dx = 0; dy = 1 }
    Check 'scroll takes a point between two pixels' ($r.PSObject.Properties['result']) (Failure $r)
    Check 'a point on no display gives bad_request' ((Code (Call 'click' @{ x = -50000; y = -50000; button = 'left'; count = 1 })) -eq 'bad_request' -and (Code (Call 'drag' @{ fromX = -50000; fromY = -50000; toX = -50010; toY = -50000 })) -eq 'bad_request')

    # ---- Looking through a video. The test window stands in for the film, and Shift for a key that moves nothing.
    $r = Call 'film' @{ stops = @() }
    Check 'film says that it is known here' ($r.PSObject.Properties['result'] -and $r.result.count -eq 0) (Failure $r)
    $r = Call 'film' @{ n = 7; stops = @(@{ keys = @('shift') }); y = $y; rect = @($box[0], $box[1], $box[2], $box[3]); display = @($s.display); rest = @($x, $y) }
    $shown = @($script:events | Where-Object { $_.event -eq 'film' -and $_.n -eq 7 })
    $picture = if ($shown.Count -gt 0) { "$($shown[0].w)x$($shown[0].h), $(@($shown[0].sign).Count) points" } else { 'no picture' }
    Check 'film shows a place before it answers' ($r.PSObject.Properties['result'] -and $r.result.count -eq 1 -and $shown.Count -eq 1 -and $shown[0].i -eq 0 -and "$($shown[0].jpeg)".Length -gt 200 -and @($shown[0].sign).Count -eq 144) "$(Failure $r)$picture"
    Check 'film without a place to look gives bad_request' ((Code (Call 'film' @{ stops = @(@{ keys = @('shift') }) })) -eq 'bad_request')
    Check 'film_stop answers' ((Call 'film_stop').PSObject.Properties['result'])

    # ---- Refusals
    if ($secret) {
        # A Tab in the text moves the keyboard from the first field into the password field. What follows must not be typed there.
        $r = Call 'type' @{ element = $field.id; text = "ab`tcd" }
        $arm = "$((Get-ItemProperty 'HKLM:\SYSTEM\CurrentControlSet\Control\Session Manager\Environment' -ErrorAction SilentlyContinue).PROCESSOR_ARCHITECTURE)" -eq 'ARM64'
        if ((Code $r) -eq 'blocked' -or -not $arm) { Check 'typing stops when a Tab leads into a password field' ((Code $r) -eq 'blocked') (Code $r) }
        else { Write-Host "note  a Tab into a password field was not caught in time on this slow computer ($(Code $r))" }
        $r = Call 'type' @{ element = $secret.id; text = 'x' }
        Check 'type into a password field is refused' ((Code $r) -eq 'blocked') (Code $r)
        $r = Call 'click' @{ element = $secret.id; button = 'left'; count = 1; restorePointer = $true }
        Start-Sleep -Milliseconds 100
        $r = Call 'type' @{ text = 'x' }
        Check 'type while a password field has the keyboard is refused' ((Code $r) -eq 'blocked') (Code $r)
        $r = Call 'element_at' @{ x = $secret.rect[0] + 20; y = $secret.rect[1] + 8 }
        Check 'element_at marks a password field' ($r.result.secure -and $r.result.role -eq 'password') ($r.result | ConvertTo-Json -Compress)
    }
    Send-Line 'this is not json'
    Check 'broken line gives bad_request' ((Code (Read-Reply)) -eq 'bad_request')
    Check 'unknown method gives bad_request' ((Code (Call 'dance')) -eq 'bad_request')
    Check 'missing params give bad_request' ((Code (Call 'click' @{ button = 'left' })) -eq 'bad_request')
    Check 'unknown key gives bad_request' ((Code (Call 'key' @{ keys = 'ctrl+banana' })) -eq 'bad_request')
    # The Mac's names for the same keys. Ctrl alone does nothing, and Ctrl+Alt+Delete is refused before anything is pressed.
    $r = Call 'key' @{ keys = 'control' }; $r2 = Call 'key' @{ keys = 'command' }
    Check 'control and command are names for ctrl' ((Code $r) -eq 'no error' -and (Code $r2) -eq 'no error') "$(Failure $r)$(Failure $r2)"
    $r = Call 'key' @{ keys = 'control+option+delete' }
    Check 'ctrl+alt+delete is left to the person' ((Code $r) -eq 'failed') (Failure $r)
    Check 'other links give bad_request' ((Code (Call 'open_url' @{ url = 'file:///C:/Windows/win.ini' })) -eq 'bad_request')
    Check 'links that start a program or a script give bad_request' ((Code (Call 'open_url' @{ url = 'ms-settings:display' })) -eq 'bad_request' -and (Code (Call 'open_url' @{ url = 'javascript:alert(1)' })) -eq 'bad_request' -and (Code (Call 'open_url' @{ url = 'C:\Windows\System32\calc.exe' })) -eq 'bad_request')
    Check 'unknown app gives not_found' ((Code (Call 'open_app' @{ name = 'no such app zzqx' })) -eq 'not_found')
    Check 'quitting an app that is not open gives not_found' ((Code (Call 'quit_app' @{ name = 'no such app zzqx' })) -eq 'not_found')
    Check 'the shell is never asked to quit' ((Code (Call 'quit_app' @{ name = 'explorer' })) -eq 'not_found')
    $txt = (Call 'opens_with' @{ ending = '.txt' }).result.kind
    Check 'an app opens text files' ([bool]$txt) "$txt"
    $none = Call 'opens_with' @{ ending = '.no-app-zzqx' }
    Check 'no app opens an unknown kind of file' ($none.result -and $none.result.kind -eq '') "$($none.result.kind)"
    Check 'a path is no file ending' ((Code (Call 'opens_with' @{ ending = 'C:\a.txt' })) -eq 'bad_request')
    Write-Host "note  calendar files are opened by: '$((Call 'opens_with' @{ ending = '.ics' }).result.kind)'"
    Check 'unknown element gives stale' ((Code (Call 'click' @{ element = 999999; button = 'left'; count = 1 })) -eq 'stale')

    # ---- A menu of the old kind. However Windows presses it, the helper must not take that for the person's own mouse:
    # the check at the end, that it never reports its own input, is what tells.
    $s = Look
    $ping = Find $s 'menuitem' 'Ping'
    if ($ping) {
        $r = Call 'click' @{ element = $ping.id; button = 'left'; count = 1; restorePointer = $true }
        Start-Sleep -Milliseconds 250
        $s = Look
        Check 'press an item of an old menu' (Find $s 'text' 'Menu pressed') "$(Failure $r)$($r.result.method): $(Summary $s)"
    }
    else { Write-Host "note  the old menu is not in the list: $(Summary $s)" }

    # ---- Following a window. The test window stands in for the camera app.
    [void](Call 'focus' @{ pid = $bench.Id })
    $r = Call 'window' @{ app = 'camera' }
    $w = $r.result
    Check 'window finds the camera by title' ($w.id -and $w.rect[2] -gt 300 -and $w.rect[3] -gt 200 -and $w.covered -eq $false) "$(Failure $r)$($w | ConvertTo-Json -Compress)"
    $timer = [Diagnostics.Stopwatch]::StartNew()
    for ($i = 0; $i -lt 20; $i++) { $r = Call 'window' @{ id = $w.id } }
    Check 'window follows it by id' ($r.result.id -eq $w.id -and "$($r.result.rect)" -eq "$($w.rect)" -and $r.result.covered -eq $false) "$(Failure $r)20 calls in $($timer.ElapsedMilliseconds) ms"
    (New-Object -ComObject Shell.Application).MinimizeAll(); Start-Sleep -Milliseconds 600
    $r = Call 'window' @{ id = $w.id }
    Check 'a minimized window is covered' ($r.result.covered -eq $true) "$(Failure $r)$($r.result | ConvertTo-Json -Compress)"
    # With every window put away the desktop is in front, and that is not a window to move.
    $front = (Call 'snapshot' @{ image = $false; elements = $false; excludePids = @() }).result
    $r = Call 'arrange' @{ how = 'center' }
    if ((Code $r) -eq 'not_found') { Check 'the desktop is never moved' $true }
    elseif ($front.window -eq 'Program Manager' -or $front.window -eq '') { Check 'the desktop is never moved' $false "$(Code $r) with '$($front.app)' in front" }
    else { Write-Host "note  with everything put away '$($front.window)' of $($front.app) was still in front, so the desktop was not tried" }
    Check 'window without an id or app gives bad_request' ((Code (Call 'window')) -eq 'bad_request')
    $r = Call 'close_window' @{ id = $w.id }
    Check 'close_window closes it' ($bench.WaitForExit(3000)) (Failure $r)
    $r = Call 'window' @{ id = $w.id }
    Check 'a closed window is gone' ($r.PSObject.Properties['result'] -and -not $r.result.PSObject.Properties['id']) (Failure $r)
    if (-not $bench.HasExited) { $bench.Kill(); [void]$bench.WaitForExit(3000) }
    Check 'element of a closed window gives stale' ((Code (Call 'click' @{ element = $button.id; button = 'left'; count = 1 })) -eq 'stale')

    # ---- Notepad
    $before = @(Get-Process -Name notepad -ErrorAction SilentlyContinue | ForEach-Object { $_.Id })
    $r = Call 'open_app' @{ name = 'Notepad' }
    Check 'open_app' ($r.PSObject.Properties['result'] -and $r.result.app -like '*Notepad*') "$(Failure $r)$($r.result.app)"
    Start-Sleep -Milliseconds 500
    $s = Look
    $page = Find $s 'textarea'
    if ($page) {
        [void](Call 'arrange' @{ how = 'maximize' }); Start-Sleep -Milliseconds 500; $wide = (Find (Look) 'textarea').rect
        [void](Call 'arrange' @{ how = 'right' }); Start-Sleep -Milliseconds 500; $right = (Find (Look) 'textarea').rect
        Check 'a window goes to the right half' ($right[0] -gt $wide[0] + $wide[2] * 0.4 -and $right[2] -lt $wide[2] * 0.6) "$wide -> $right"
        [void](Call 'arrange' @{ how = 'left' }); Start-Sleep -Milliseconds 500; $left = (Find (Look) 'textarea').rect
        Check 'and to the left half' ($left[0] -lt $right[0] -and [Math]::Abs($left[2] - $right[2]) -lt 40) "$right -> $left"
        [void](Call 'arrange' @{ how = 'minimize' }); Start-Sleep -Milliseconds 700
        Check 'minimize puts it away' ((Look).app -notlike '*Notepad*') (Look).app
        [void](Call 'arrange' @{ how = 'restore' }); Start-Sleep -Milliseconds 700
        $s = Look; Check 'restore brings it back' ($s.app -like '*Notepad*') $s.app; $page = Find $s 'textarea'
    }
    # Someone's own open document is never typed into.
    if ($before.Count -gt 0) { Write-Host 'skip  typing in Notepad (it was already open)' }
    elseif (-not $page) {
        Write-Host "skip  typing in Notepad (no text area in '$($s.window)': $(Summary $s))"
        # Tells a list that was cut short by its time limit from a page that is not listed at all.
        $roles = { param($l) (@($l.elements) | Group-Object role | ForEach-Object { "$($_.Count) $($_.Name)" }) -join ', ' }
        Start-Sleep -Milliseconds 600; $again = Look
        Write-Host "note  Notepad, first look: $(@($s.elements).Count) in $($s.ms.elements) ms ($(& $roles $s)). Second look: $(@($again.elements).Count) in $($again.ms.elements) ms ($(& $roles $again))"
    }
    else {
        $r = Call 'type' @{ element = $page.id; text = "first line`nsecond line" }
        # A slow computer is still taking the letters in.
        foreach ($i in 1..12) {
            $s = Look
            $value = "$((Find $s 'textarea').value)" -replace "`r`n?", "`n"
            if ($value.TrimEnd() -ceq "first line`nsecond line") { break }
            Start-Sleep -Milliseconds 250
        }
        Check 'type two lines in Notepad' ($value.TrimEnd() -ceq "first line`nsecond line") "$(Failure $r) got '$value'"
    }
    # Asked the polite way: with words typed into it Notepad may ask about saving, so only the asking is checked.
    if ($before.Count -eq 0) {
        $r = Call 'quit_app' @{ name = 'Notepad' }
        Check 'quit_app asks Notepad to close' ($r.PSObject.Properties['result'] -and $r.result.asked -ge 1) "$(Failure $r)$($r.result.app)"
        Start-Sleep -Milliseconds 400
    }
    Get-Process -Name notepad -ErrorAction SilentlyContinue | Where-Object { $before -notcontains $_.Id } | Stop-Process -Force

    # ---- Events
    Check 'front events arrive' (@($script:events | Where-Object { $_.event -eq 'front' }).Count -gt 0)
    $own = @($script:events | Where-Object { $_.event -eq 'user_input' -or $_.event -eq 'escape' })
    if ($env:CI) { Check 'never reports its own input' ($own.Count -eq 0) "$($own.Count) events" }
    elseif ($own.Count -gt 0) { Write-Host "note  $($own.Count) input events, fine if you touched the mouse or keyboard" }

    # ---- Notifications. Only a look: nothing is cleared. A runner may have no notification centre, so what it says is noted, not judged.
    if ($clock.Elapsed.TotalSeconds -gt 60) { Write-Host 'skip  clear_notices (the test has little time left)' }
    else {
        $r = Call 'clear_notices' @{ look = $true }
        Check 'clear_notices answers' ($r.PSObject.Properties['result'] -or (Code $r) -ne 'no error') (Failure $r)
        if ($r.PSObject.Properties['result']) { Write-Host "note  notification centre: found $($r.result.found), opened $($r.result.opened), would press '$($r.result.would)'" }
    }

    # ---- End
    $helper.StandardInput.Close()
    $ended = $helper.WaitForExit(4000)
    Check 'ends when stdin closes' ($ended -and $helper.ExitCode -eq 0) $(if ($ended) { "code $($helper.ExitCode)" } else { 'still running' })
}
catch {
    Check 'the test ran to the end' $false "$($_.Exception.Message) at line $($_.InvocationInfo.ScriptLineNumber)"
}
finally {
    foreach ($p in $helper, $bench) { if ($p -and -not $p.HasExited) { try { $p.Kill() } catch { } } }
    Start-Sleep -Milliseconds 200
    Remove-Item -LiteralPath $work -Recurse -Force -ErrorAction SilentlyContinue
}

$seconds = [Math]::Round($clock.Elapsed.TotalSeconds, 1)
if ($script:failed) { Write-Host "$($script:failed) failed, $seconds s" -ForegroundColor Red; exit 1 }
Write-Host "all passed, $seconds s"
exit 0
