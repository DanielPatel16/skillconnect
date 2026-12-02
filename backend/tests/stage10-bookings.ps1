function Test-AdminBookings {
  $base = "http://localhost:5000/api"
  $script:passed = 0
  $script:failed = 0

  function Check($name, $ok) {
    if ($ok) { Write-Host "PASS  $name" -ForegroundColor Green; $script:passed++ }
    else { Write-Host "FAIL  $name" -ForegroundColor Red; $script:failed++ }
  }

  function Call($method, $path, $body, $session) {
    $params = @{
      Method = $method
      Uri = "$base$path"
      SkipHttpErrorCheck = $true
      ContentType = "application/json"
    }
    if ($null -ne $body) { $params.Body = ($body | ConvertTo-Json) }
    if ($null -ne $session) { $params.WebSession = $session }
    $r = Invoke-WebRequest @params
    $data = $null
    try { $data = $r.Content | ConvertFrom-Json } catch {}
    return @{ Status = [int]$r.StatusCode; Data = $data; Raw = $r.Content }
  }

  function Login($email, $password) {
    $r = Invoke-WebRequest -Method Post -Uri "$base/auth/login" -ContentType "application/json" `
      -Body (@{ email = $email; password = $password } | ConvertTo-Json) `
      -SessionVariable sess -SkipHttpErrorCheck
    if ([int]$r.StatusCode -ne 200) { return $null }
    return $sess
  }

  $secure = Read-Host "Admin password" -AsSecureString
  $adminPassword = ConvertFrom-SecureString $secure -AsPlainText

  $admin = Login "test.admin@example.com" $adminPassword
  $customer = Login "test.customer@example.com" "Test@12345"

  if ($null -eq $admin -or $null -eq $customer) {
    Write-Host "Login failed (wrong password, or wait 15 minutes if rate limited)." -ForegroundColor Yellow
    return
  }

  # Access control
  $r = Call "GET" "/admin/bookings" $null $null
  Check "No login -> 401" ($r.Status -eq 401)

  $r = Call "GET" "/admin/bookings" $null $customer
  Check "Customer -> blocked (401 or 403)" ($r.Status -in 401, 403)

  # List
  $r = Call "GET" "/admin/bookings" $null $admin
  Check "Admin list -> 200" ($r.Status -eq 200)
  $bookings = @($r.Data.data.bookings)
  Check "List has at least 1 booking" ($bookings.Count -ge 1)
  if ($bookings.Count -lt 1) { return }
  $id = $bookings[0].id
  $listRaw = $r.Raw

  $r = Call "GET" "/admin/bookings?status=bad" $null $admin
  Check "Bad status -> 400" ($r.Status -eq 400)

  $r = Call "GET" "/admin/bookings?limit=abc" $null $admin
  Check "Bad limit -> 400" ($r.Status -eq 400)

  $r = Call "GET" "/admin/bookings?page=0" $null $admin
  Check "Page 0 -> 400" ($r.Status -eq 400)

  $r = Call "GET" "/admin/bookings?limit=1" $null $admin
  Check "limit=1 returns 1 booking" ($r.Status -eq 200 -and @($r.Data.data.bookings).Count -eq 1)

  # Status filters
  foreach ($s in @("pending", "accepted", "rejected", "completed", "cancelled")) {
    $r = Call "GET" "/admin/bookings?status=$s" $null $admin
    $wrong = (@($r.Data.data.bookings) | Where-Object { $_.status -ne $s }).Count
    Check "Filter status=$s" ($r.Status -eq 200 -and $wrong -eq 0)
  }

  # Detail
  $r = Call "GET" "/admin/bookings/$id" $null $admin
  Check "Detail -> 200" ($r.Status -eq 200)
  Check "Detail id matches" ($r.Data.data.booking.id -eq $id)
  $detailRaw = $r.Raw

  $r = Call "GET" "/admin/bookings/not-a-real-id" $null $admin
  Check "Bad id -> 404" ($r.Status -eq 404)

  $r = Call "GET" "/admin/bookings/000000000000000000000000" $null $admin
  Check "Unknown id -> 404" ($r.Status -eq 404)

  Check "No emails or password hashes in output" (($listRaw + $detailRaw) -notmatch "email|passwordHash")

  Write-Host ""
  Write-Host "Passed: $script:passed  Failed: $script:failed"
}

Test-AdminBookings