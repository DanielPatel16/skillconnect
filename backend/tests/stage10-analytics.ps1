function Test-Analytics {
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
  $r = Call "GET" "/admin/analytics" $null $null
  Check "No login -> 401" ($r.Status -eq 401)

  $r = Call "GET" "/admin/analytics" $null $customer
  Check "Customer -> blocked (401 or 403)" ($r.Status -in 401, 403)

  # Analytics
  $r = Call "GET" "/admin/analytics" $null $admin
  Check "Admin analytics -> 200" ($r.Status -eq 200)
  if ($r.Status -ne 200) { return }

  $a = $r.Data.data
  $raw = $r.Raw

  Check "All sections present" (
    $null -ne $a.users -and $null -ne $a.providers -and $null -ne $a.services -and
    $null -ne $a.bookings -and $null -ne $a.reviews -and $null -ne $a.reports -and
    $null -ne $a.contactMessages
  )

  $roleSum = $a.users.byRole.customer + $a.users.byRole.provider + $a.users.byRole.admin
  Check "Users total = sum of roles" ($a.users.total -eq $roleSum)

  $statusSum = $a.users.byAccountStatus.active + $a.users.byAccountStatus.suspended + $a.users.byAccountStatus.deactivated
  Check "Users total = sum of account statuses" ($a.users.total -eq $statusSum)

  Check "Services active <= total" ($a.services.active -le $a.services.total)
  Check "Bookings created last 30 days <= total" ($a.bookings.createdLast30Days -le $a.bookings.total)

  $avg = $a.reviews.averageApprovedRating
  Check "Average rating between 0 and 5" ($avg -ge 0 -and $avg -le 5)

  # Compare with the real lists from earlier steps
  $u = Call "GET" "/admin/users?limit=1" $null $admin
  Check "Users total matches the users list" ($u.Data.data.pagination.total -eq $a.users.total)

  $b = Call "GET" "/admin/bookings?limit=1" $null $admin
  Check "Bookings total matches the bookings list" ($b.Data.data.pagination.total -eq $a.bookings.total)

  $p = Call "GET" "/admin/bookings?status=pending&limit=1" $null $admin
  Check "Pending bookings match the filtered list" ($p.Data.data.pagination.total -eq $a.bookings.byStatus.pending)

  $rp = Call "GET" "/admin/reports?limit=1" $null $admin
  Check "Reports total matches the reports list" ($rp.Data.data.pagination.total -eq $a.reports.total)

  $rd = Call "GET" "/admin/reports?status=dismissed&limit=1" $null $admin
  Check "Dismissed reports match the filtered list" ($rd.Data.data.pagination.total -eq $a.reports.byStatus.dismissed)

  $c = Call "GET" "/admin/contact-messages?limit=1" $null $admin
  Check "Contact total matches the contact list" ($c.Data.data.pagination.total -eq $a.contactMessages.total)

  Check "No emails or password hashes in output" ($raw -notmatch "email|passwordHash")

  Write-Host ""
  Write-Host "Passed: $script:passed  Failed: $script:failed"
}

Test-Analytics