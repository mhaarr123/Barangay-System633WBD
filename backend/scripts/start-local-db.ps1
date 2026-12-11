$mysqlExe = 'C:\xampp\mysql\bin\mysqld.exe'
$mysqlConfig = 'C:\xampp\mysql\bin\my.ini'

function Test-DatabasePort {
  try {
    $client = [System.Net.Sockets.TcpClient]::new()
    $result = $client.BeginConnect('127.0.0.1', 3306, $null, $null)
    $connected = $result.AsyncWaitHandle.WaitOne(500)
    if ($connected) { $client.EndConnect($result) }
    $client.Dispose()
    return $connected
  } catch {
    return $false
  }
}

if (Test-DatabasePort) {
  Write-Output 'Database port 3306 is already listening.'
  exit 0
}

if (-not (Test-Path -LiteralPath $mysqlExe) -or -not (Test-Path -LiteralPath $mysqlConfig)) {
  throw 'XAMPP MySQL was not found at C:\xampp\mysql. Start your local database, then run npm run db:check.'
}

$process = Start-Process -FilePath $mysqlExe -ArgumentList "--defaults-file=$mysqlConfig", '--standalone' -WorkingDirectory 'C:\xampp\mysql\bin' -WindowStyle Hidden -PassThru
for ($attempt = 0; $attempt -lt 20; $attempt++) {
  Start-Sleep -Seconds 1
  if (Test-DatabasePort) {
    Write-Output 'Database port 3306 is ready.'
    exit 0
  }
  if ($process.HasExited) { throw "XAMPP MySQL exited with code $($process.ExitCode)." }
}
throw 'XAMPP MySQL did not become ready within 20 seconds.'
