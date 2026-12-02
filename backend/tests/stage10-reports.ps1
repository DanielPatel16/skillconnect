function Test-Reports {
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

  # Finds the first service in the provider's own list (its "provider" is a plain id text)
  function Find-OwnService($node) {
    if ($null -eq $node) { return $null }
    if ($node -is [System.Array]) {
      foreach ($item in $node) {
        $found = Find-OwnService $item
        if ($found) { return $found }
      }
      return $null
    }
    if ($node -is [pscustomobject]) {
      $names = $node.PSObject.Properties.Name
      if (($names -contains "provider") -and ($node.provider -is [string]) -and ($node.provider -match '^[a-f0-9]{24}$') -and (($names -contains "_id") -or ($names -contains "id"))) {
        return $node
      }
      foreach ($prop in $node.PSObject.Properties) {
        $found = Find-OwnService $prop.Value
        if ($found) { return $found }
      }
    }
    return $null
  }

  $unknownId = "000000000000000000000000"

  $secure = Read-Host "Admin password" -AsSecureString
  $adminPassword = ConvertFrom-SecureString $secure -AsPlainText

  $admin = Login "test.admin@example.com" $adminPassword
  $customer = Login "test.customer@example.com" "Test@12345"
  $provider = Login "test.provider@example.com" "Test@12345"

  if ($null -eq $admin -or $null -eq $customer -or $null -eq $provider) {
    Write-Host "Login failed (wrong password, or wait 15 minutes if rate limited)." -ForegroundColor Yellow
    return
  }

  # Access control
  $r = Call "POST" "/reports" @{ contentType = "service"; contentId = $unknownId; reason = "spam" } $null
  Check "No login -> 401" ($r.Status -eq 401)

  $r = Call "POST" "/reports" @{ contentType = "service"; contentId = $unknownId; reason = "spam" } $admin
  Check "Admin cannot create a report (401 or 403)" ($r.Status -in 401, 403)

  $r = Call "GET" "/admin/reports" $null $customer
  Check "Customer cannot open admin reports (401 or 403)" ($r.Status -in 401, 403)

  # Find a service and provider profile id to report
  $r = Call "GET" "/providers/services" $null $provider
  $svc = Find-OwnService $r.Data
  Check "Found a test service" ($null -ne $svc)
  if ($null -eq $svc) { return }

  $serviceId = if ($svc.PSObject.Properties.Name -contains "_id") { $svc._id } else { $svc.id }
  $providerProfileId = $svc.provider

  # Validation
  $r = Call "POST" "/reports" @{ contentType = "bad"; contentId = $serviceId; reason = "spam" } $customer
  Check "Bad content type -> 400" ($r.Status -eq 400)

  $r = Call "POST" "/reports" @{ contentType = "service"; contentId = $serviceId; reason = "bad" } $customer
  Check "Bad reason -> 400" ($r.Status -eq 400)

  $r = Call "POST" "/reports" @{ contentType = "service"; contentId = "abc"; reason = "spam" } $customer
  Check "Bad content id -> 400" ($r.Status -eq 400)

  $r = Call "POST" "/reports" @{ contentType = "service"; contentId = $unknownId; reason = "spam" } $customer
  Check "Unknown service -> 404" ($r.Status -eq 404)

  $r = Call "POST" "/reports" @{ contentType = "review"; contentId = $unknownId; reason = "spam" } $customer
  Check "Unknown review -> 404" ($r.Status -eq 404)

  $r = Call "POST" "/reports" @{ contentType = "portfolio"; contentId = $unknownId; reason = "spam" } $customer
  Check "Unknown portfolio item -> 404" ($r.Status -eq 404)

  $r = Call "POST" "/reports" @{ contentType = "service"; contentId = $serviceId; reason = "other" } $customer
  Check "Reason other without description -> 400" ($r.Status -eq 400)

  $r = Call "POST" "/reports" @{ contentType = "service"; contentId = $serviceId; reason = "spam"; description = 123 } $customer
  Check "Description not text -> 400" ($r.Status -eq 400)

  # Create reports
  $r = Call "POST" "/reports" @{ contentType = "service"; contentId = $serviceId; reason = "inappropriate_content"; description = "Test report for the service." } $customer
  Check "Report a service -> 201 (pending)" ($r.Status -eq 201 -and $r.Data.data.report.status -eq "pending")
  $reportA = $r.Data.data.report.id

  $r = Call "POST" "/reports" @{ contentType = "service"; contentId = $serviceId; reason = "spam" } $customer
  Check "Duplicate open report -> 409" ($r.Status -eq 409)

  $r = Call "POST" "/reports" @{ contentType = "service"; contentId = $serviceId; reason = "spam" } $provider
  Check "Provider cannot report own service -> 400" ($r.Status -eq 400)

  $r = Call "POST" "/reports" @{
    contentType = "user"; contentId = $providerProfileId; reason = "fake_profile"
    status = "resolved"; reporter = $unknownId; reportedUser = $unknownId
  } $customer
  Check "Report a provider -> 201, status stays pending" ($r.Status -eq 201 -and $r.Data.data.report.status -eq "pending")
  $reportB = $r.Data.data.report.id

  $r = Call "POST" "/reports" @{ contentType = "user"; contentId = $providerProfileId; reason = "spam" } $provider
  Check "Provider cannot report own profile -> 400" ($r.Status -eq 400)

  # My reports
  $r = Call "GET" "/reports/my" $null $customer
  Check "My reports -> 200 (at least 2)" ($r.Status -eq 200 -and @($r.Data.data.reports).Count -ge 2)
  Check "My reports hide admin remarks" ($r.Raw -notmatch "remarks|adminReview")

  # Admin list and detail
  $r = Call "GET" "/admin/reports" $null $admin
  Check "Admin list -> 200" ($r.Status -eq 200)
  $listRaw = $r.Raw

  $r = Call "GET" "/admin/reports?status=bad" $null $admin
  Check "Bad status filter -> 400" ($r.Status -eq 400)

  $r = Call "GET" "/admin/reports?limit=abc" $null $admin
  Check "Bad limit -> 400" ($r.Status -eq 400)

  $r = Call "GET" "/admin/reports?status=pending" $null $admin
  $wrong = (@($r.Data.data.reports) | Where-Object { $_.status -ne "pending" }).Count
  Check "Filter status=pending" ($r.Status -eq 200 -and $wrong -eq 0)

  $r = Call "GET" "/admin/reports/$reportA" $null $admin
  Check "Detail -> 200" ($r.Status -eq 200 -and $r.Data.data.report.id -eq $reportA)
  Check "Detail shows the reported item" ($null -ne $r.Data.data.report.reportedContent)
  $detailRaw = $r.Raw

  $r = Call "GET" "/admin/reports/not-a-real-id" $null $admin
  Check "Bad id -> 404" ($r.Status -eq 404)

  $r = Call "GET" "/admin/reports/$unknownId" $null $admin
  Check "Unknown id -> 404" ($r.Status -eq 404)

  # Review flow
  $r = Call "PATCH" "/admin/reports/$reportA/review" @{ status = "pending" } $admin
  Check "Cannot set status back to pending -> 400" ($r.Status -eq 400)

  $r = Call "PATCH" "/admin/reports/$reportA/review" @{ status = "resolved" } $admin
  Check "Resolve without remarks -> 400" ($r.Status -eq 400)

  $r = Call "PATCH" "/admin/reports/$reportA/review" @{ status = "under_review" } $admin
  Check "Set under_review -> 200" ($r.Status -eq 200 -and $r.Data.data.report.status -eq "under_review")

  $r = Call "PATCH" "/admin/reports/$reportA/review" @{ status = "under_review" } $admin
  Check "Under_review twice -> 409" ($r.Status -eq 409)

  $r = Call "PATCH" "/admin/reports/$reportA/review" @{ status = "resolved"; remarks = "Checked the service. Warning given." } $admin
  Check "Resolve with remarks -> 200 (reviewer recorded)" ($r.Status -eq 200 -and $r.Data.data.report.status -eq "resolved" -and $null -ne $r.Data.data.report.adminReview.reviewedAt)

  $r = Call "PATCH" "/admin/reports/$reportA/review" @{ status = "under_review" } $admin
  Check "Change after final status -> 409" ($r.Status -eq 409)

  $r = Call "PATCH" "/admin/reports/$reportB/review" @{ status = "dismissed"; remarks = "No problem found." } $admin
  Check "Dismiss straight from pending -> 200" ($r.Status -eq 200 -and $r.Data.data.report.status -eq "dismissed")

  Check "No emails or password hashes in admin output" (($listRaw + $detailRaw) -notmatch "email|passwordHash")

  Write-Host ""
  Write-Host "Passed: $script:passed  Failed: $script:failed"
}

Test-Reports