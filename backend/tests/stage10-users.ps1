function Test-AdminUsers {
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
  $becomer = Login "test.becomer@example.com" "Test@12345"

  if ($null -eq $admin -or $null -eq $customer -or $null -eq $becomer) {
    Write-Host "Login failed (wrong password, or wait 15 minutes if rate limited)." -ForegroundColor Yellow
    return
  }

  # Access control
  $r = Call "GET" "/admin/users" $null $null
  Check "No login -> 401" ($r.Status -eq 401)

  $r = Call "GET" "/admin/users" $null $customer
  Check "Customer -> blocked (401 or 403)" ($r.Status -in 401, 403)

  # List and filters
  $r = Call "GET" "/admin/users" $null $admin
  Check "List users -> 200" ($r.Status -eq 200 -and @($r.Data.data.users).Count -ge 1)
  Check "No password hash in output" ($r.Raw -notmatch "passwordHash")

  $r = Call "GET" "/admin/users?role=provider" $null $admin
  $allProviders = (@($r.Data.data.users) | Where-Object { $_.role -ne "provider" }).Count -eq 0
  Check "Filter role=provider" ($r.Status -eq 200 -and $allProviders)

  $r = Call "GET" "/admin/users?role=bad" $null $admin
  Check "Bad role -> 400" ($r.Status -eq 400)

  $r = Call "GET" "/admin/users?accountStatus=bad" $null $admin
  Check "Bad accountStatus -> 400" ($r.Status -eq 400)

  $r = Call "GET" "/admin/users?limit=abc" $null $admin
  Check "Bad limit -> 400" ($r.Status -eq 400)

  # Find the test accounts
  $r = Call "GET" "/admin/users?q=test.becomer" $null $admin
  Check "Search by email -> finds becomer" ($r.Status -eq 200 -and @($r.Data.data.users).Count -eq 1)
  $becomerId = $r.Data.data.users[0].id

  $r = Call "GET" "/admin/users?q=test.admin" $null $admin
  $adminId = $r.Data.data.users[0].id

  # Detail
  $r = Call "GET" "/admin/users/$becomerId" $null $admin
  Check "User detail -> 200" ($r.Status -eq 200 -and $r.Data.data.user.email -eq "test.becomer@example.com")

  $r = Call "GET" "/admin/users/not-a-real-id" $null $admin
  Check "Bad id -> 404" ($r.Status -eq 404)

  # Safety rules
  $r = Call "PATCH" "/admin/users/$adminId/status" @{ status = "suspended" } $admin
  Check "Admin cannot suspend self -> 400" ($r.Status -eq 400)

  $r = Call "PATCH" "/admin/users/$becomerId/status" @{ status = "deactivated" } $admin
  Check "Invalid status value -> 400" ($r.Status -eq 400)

  $r = Call "PATCH" "/admin/users/$becomerId/status" @{ status = "active" } $admin
  Check "Already active -> 409" ($r.Status -eq 409)

  # Suspend and prove the block works
  $r = Call "GET" "/auth/me" $null $becomer
  Check "Becomer can use the API before suspension" ($r.Status -eq 200)

  $r = Call "PATCH" "/admin/users/$becomerId/status" @{ status = "suspended" } $admin
  Check "Suspend becomer -> 200" ($r.Status -eq 200 -and $r.Data.data.user.accountStatus -eq "suspended")

  $r = Call "GET" "/auth/me" $null $becomer
  Check "Suspended user is blocked (401 or 403)" ($r.Status -in 401, 403)

  $r = Call "PATCH" "/admin/users/$becomerId/status" @{ status = "suspended" } $admin
  Check "Suspend twice -> 409" ($r.Status -eq 409)

  $r = Call "GET" "/admin/users?accountStatus=suspended" $null $admin
  Check "Filter accountStatus=suspended" ($r.Status -eq 200 -and @($r.Data.data.users).Count -ge 1)

  # Reactivate
  $r = Call "PATCH" "/admin/users/$becomerId/status" @{ status = "active" } $admin
  Check "Reactivate becomer -> 200" ($r.Status -eq 200 -and $r.Data.data.user.accountStatus -eq "active")

  $r = Call "GET" "/auth/me" $null $becomer
  Check "Reactivated user works again" ($r.Status -eq 200)

  Write-Host ""
  Write-Host "Passed: $script:passed  Failed: $script:failed"
}

Test-AdminUsers