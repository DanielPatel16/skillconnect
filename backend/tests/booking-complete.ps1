$Base = "http://localhost:5000/api"
$script:Passed = 0
$script:Failed = 0

function Check($Name, $Condition) {
  if ($Condition) { Write-Host "PASS  $Name" -ForegroundColor Green; $script:Passed++ }
  else { Write-Host "FAIL  $Name" -ForegroundColor Red; $script:Failed++ }
}

function Login($Email, $Password) {
  $session = New-Object Microsoft.PowerShell.Commands.WebRequestSession
  $json = @{ email = $Email; password = $Password } | ConvertTo-Json
  $r = Invoke-WebRequest -Uri "$Base/auth/login" -Method Post -Body $json `
    -ContentType "application/json" -WebSession $session -SkipHttpErrorCheck
  if ($r.StatusCode -ne 200) { throw "Login failed for $Email (status $($r.StatusCode))" }
  return $session
}

function Call($Method, $Path, $Session, $Body = $null) {
  $p = @{ Uri = "$Base$Path"; Method = $Method; WebSession = $Session; SkipHttpErrorCheck = $true }
  if ($null -ne $Body) { $p.Body = ($Body | ConvertTo-Json -Depth 6); $p.ContentType = "application/json" }
  $r = Invoke-WebRequest @p
  $data = $null
  try { $data = $r.Content | ConvertFrom-Json } catch {}
  [pscustomobject]@{ Status = [int]$r.StatusCode; Data = $data }
}

$customer = Login "test.customer@example.com" "Test@12345"
$provider = Login "test.provider@example.com" "Test@12345"

# 1. Find an active service FIRST
$svcResponse = Call "GET" "/providers/services" $provider
$svc = $svcResponse.Data.data.services | Where-Object { $_.isActive -eq $true } | Select-Object -First 1
$serviceId = $svc._id
if (-not $serviceId) { throw "No active service found (services call returned HTTP $($svcResponse.Status))." }

# 2. Cancel leftovers from earlier runs so the time slot is free
$left = Call "GET" "/bookings/my?status=pending&limit=50" $customer
foreach ($b in @($left.Data.data.bookings)) { if ($b) { [void](Call "PATCH" "/bookings/$($b.id)/cancel" $customer @{}) } }
$left = Call "GET" "/bookings/provider?status=accepted&limit=50" $provider
foreach ($b in @($left.Data.data.bookings)) { if ($b) { [void](Call "PATCH" "/bookings/$($b.id)/cancel" $provider @{ reason = "Test cleanup" }) } }

# 3. Pick a Tuesday to Saturday about 3 weeks ahead
$date = $null
for ($i = 21; $i -lt 35; $i++) {
  $d = (Get-Date).AddDays($i)
  if ($d.DayOfWeek -ne "Sunday" -and $d.DayOfWeek -ne "Monday") { $date = $d.ToString("yyyy-MM-dd"); break }
}

$body = @{
  serviceId = $serviceId; date = $date; startTime = "10:00"; endTime = "11:00"
  location = @{ address = "12 Test Street"; city = "Surat" }
}
$r = Call "POST" "/bookings" $customer $body
Check "booking created" ($r.Status -eq 201)
$id = $r.Data.data.booking.id
if (-not $id) {
  Write-Host "Create failed: HTTP $($r.Status) - $($r.Data.message)" -ForegroundColor Yellow
  throw "Booking was not created."
}

$r = Call "PATCH" "/bookings/$id/accept" $provider
Check "booking accepted" ($r.Status -eq 200)

$r = Call "PATCH" "/bookings/$id/complete" $provider
Check "complete before start refused (400)" ($r.Status -eq 400)

# Move the booking to yesterday directly in the database
node .\tests\setBookingDate.js $id
Check "date moved to yesterday" ($LASTEXITCODE -eq 0)

$r = Call "PATCH" "/bookings/$id/complete" $provider
Check "complete: booking completed" ($r.Status -eq 200 -and $r.Data.data.booking.status -eq "completed")
Check "complete: completedAt is set" ($null -ne $r.Data.data.booking.completedAt)

$r = Call "PATCH" "/bookings/$id/complete" $provider
Check "complete: second complete refused (400)" ($r.Status -eq 400)

$r = Call "PATCH" "/bookings/$id/cancel" $customer @{}
Check "cancel: completed booking refused (400)" ($r.Status -eq 400)

$r = Call "PATCH" "/bookings/$id/payment" $provider @{ method = "cash"; status = "paid"; note = "Paid in cash" }
Check "payment: marked paid after completion" ($r.Status -eq 200 -and $r.Data.data.booking.payment.status -eq "paid")

$r = Call "GET" "/bookings/$id" $provider
Check "provider still sees the phone on a completed booking" ($r.Data.data.booking.customer.PSObject.Properties.Name -contains "phone")

Write-Host ""
Write-Host "Passed: $script:Passed  Failed: $script:Failed"
