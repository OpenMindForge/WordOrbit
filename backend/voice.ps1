$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Speech
$request = [Console]::In.ReadToEnd() | ConvertFrom-Json
$voice = New-Object System.Speech.Synthesis.SpeechSynthesizer
$stream = New-Object System.IO.MemoryStream
try {
    $voice.SelectVoice('Microsoft Zira Desktop')
    if ($request.slow) { $voice.Rate = -4 }
    $voice.SetOutputToWaveStream($stream)
    $text = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($request.text))
    $voice.Speak([string]$text)
    $voice.SetOutputToNull()
    $stream.WriteTo([Console]::OpenStandardOutput())
} finally {
    $voice.Dispose()
    $stream.Dispose()
}
