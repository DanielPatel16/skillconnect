# Makes ONE completed booking for the test customer (test data only).
# Run from the backend folder while "npm run dev" is running:
#   .\tests\make-completed-booking.ps1

$Base = "http://localhost:5000/api"

function Call($method, $path, $session, $body) {
  $params = @{
    Uri                = "$Base$path"
    Method             = $method
    SkipHttpErrorCheck = $true
    ErrorAction        = "Stop"
  }
  if ($null -ne $session) { $params.WebSession = $session }
  if ($null -ne $body) {
    $params.Body = ($body | ConvertTo-Json -Depth 6)
    $params.ContentType = "application/json"
  }
  try {
    $r = Invoke-WebRequest @params
    $data = $null
    if ($r.Content) {
      try { $data = $r.Content | ConvertFrom-Json } catch { $data = $null }
    }
    return [pscustomobject]@{ Status = [int]$r.StatusCode; Data = $data; Raw = [string]$r.Content }
  } catch {
    return [pscustomobject]@{ Status = 0; Data = $null; Raw = $_.Exception.Message }
  }
}

function Login($email, $password) {
  $session = New-Object Microsoft.PowerShell.Commands.WebRequestSession
  $r = Call "POST" "/auth/login" $session @{ email = $email; password = $password }
  if ($r.Status -ne 200) {
    Write-Host "Login failed for $email (status $($r.Status)). If it is 429, wait 15 minutes." -ForegroundColor Yellow
    return $null
  }
  return $session
}

function Show($label, $r) {
  $color = "Green"
  if ($r.Status -lt 200 -or $r.Status -ge 300) { $color = "Red" }
  Write-Host "$label -> status $($r.Status)" -ForegroundColor $color
  if ($r.Status -lt 200 -or $r.Status -ge 300) { Write-Host $r.Raw }
}

function Invoke-MakeCompletedBooking {
  $cust = Login "test.customer@example.com" "Test@12345"
  $prov = Login "test.provider@example.com" "Test@12345"
  if ($null -eq $cust -or $null -eq $prov) { return }

  # 1. Open the provider's schedule for all 7 days (test data only)
  $days = @("monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday")
  $week = @()
  foreach ($d in $days) {
    $week += @{
      day         = $d
      isAvailable = $true
      timeSlots   = @(@{ startTime = "08:00"; endTime = "20:00" })
    }
  }
  $r = Call "PUT" "/providers/availability" $prov @{ weeklySchedule = $week; blockedDates = @() }
  Show "1. Open provider schedule" $r
  if ($r.Status -ne 200) { return }

  # 2. Find one active service of the test provider
  $r = Call "GET" "/providers/services" $prov $null
  Show "2. Read provider services" $r
  if ($r.Status -ne 200) { return }
  $list = @($r.Data.data.services)
  $service = $list | Where-Object { $_.isActive -eq $true } | Select-Object -First 1
  if ($null -eq $service) {
    Write-Host "The test provider has no active service. Activate one first." -ForegroundColor Red
    return
  }
  $serviceId = $service.id
  if (-not $serviceId) { $serviceId = $service._id }

  # 3. Customer creates a booking some days ahead (random day and hour to avoid clashes)
  $dayOffset = Get-Random -Minimum 5 -Maximum 60
  $hour = Get-Random -Minimum 9 -Maximum 18
  $date = (Get-Date).AddDays($dayOffset).ToString("yyyy-MM-dd")
  $start = "{0:00}:00" -f $hour
  $end = "{0:00}:00" -f ($hour + 1)

  $r = Call "POST" "/bookings" $cust @{
    serviceId = $serviceId
    date      = $date
    startTime = $start
    endTime   = $end
    location  = @{ address = "12 Test Street, Test Area"; city = "Surat"; state = "Gujarat"; postalCode = "395001" }
    details   = "Booking made by make-completed-booking.ps1 for review tests"
  }
  Show "3. Customer creates booking ($date $start-$end)" $r
  if ($r.Status -ne 201) { return }

  $bookingId = $null
  if ($r.Data.data.booking) { $bookingId = $r.Data.data.booking.id }
  if (-not $bookingId -and $r.Data.data.id) { $bookingId = $r.Data.data.id }
  if (-not $bookingId) {
    Write-Host "Could not find the booking id in the answer:" -ForegroundColor Red
    Write-Host $r.Raw
    return
  }

  # 4. Provider accepts it
  $r = Call "PATCH" "/bookings/$bookingId/accept" $prov $null
  Show "4. Provider accepts" $r
  if ($r.Status -ne 200) { return }

  # 5. Move the booking date to the past (database helper)
  $past = (Get-Date).ToUniversalTime().AddDays(-2).ToString("yyyy-MM-dd")
  node tests/setBookingDate.js $bookingId $past

  # 6. Provider marks it completed
  $r = Call "PATCH" "/bookings/$bookingId/complete" $prov $null
  Show "5. Provider completes" $r
  if ($r.Status -ne 200) { return }

  Write-Host ""
  Write-Host "Done. A completed booking is ready: $bookingId" -ForegroundColor Cyan
  Write-Host "Now run: .\tests\stage9.ps1" -ForegroundColor Cyan
}

Invoke-MakeCompletedBooking