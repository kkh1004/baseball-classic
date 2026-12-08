# 헤드리스 브라우저로 1600x900 스크린샷 찍기 (개발용)
# 예: powershell -File tools\shot.ps1 -Query "dev=game" -Out shot.png -WaitMs 4000
param([string]$Query = '', [string]$Out = 'shot.png', [int]$WaitMs = 3000, [int]$Port = 8765)
$edge = "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
if (-not (Test-Path $edge)) { $edge = "C:\Program Files\Google\Chrome\Application\chrome.exe" }
$url = "http://localhost:$Port/" + $(if ($Query) { "?$Query" } else { '' })
$tmp = Join-Path $env:TEMP ("bc-shot-" + [guid]::NewGuid())
$p = Start-Process -FilePath $edge -ArgumentList @('--headless=new', '--disable-gpu', '--hide-scrollbars', "--user-data-dir=$tmp", '--window-size=1600,900', "--screenshot=$Out", "--virtual-time-budget=$WaitMs", $url) -Wait -PassThru -WindowStyle Hidden
Remove-Item -Recurse -Force $tmp -ErrorAction SilentlyContinue
if (Test-Path $Out) { "saved $Out" } else { "failed" }
