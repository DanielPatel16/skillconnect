function Test-AdminContact {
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
    return @{ Status = [int]$r.StatusCode; Data = $data }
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
  $r = Call "GET" "/admin/contact-messages" $null $null
  Check "No login -> 401" ($r.Status -eq 401)

  $r = Call "GET" "/admin/contact-messages" $null $customer
  Check "Customer -> blocked (401 or 403)" ($r.Status -in 401, 403)

  # List
  $r = Call "GET" "/admin/contact-messages" $null $admin
  Check "Admin list -> 200" ($r.Status -eq 200)
  $messages = @($r.Data.data.messages)
  Check "List has at least 1 message" ($messages.Count -ge 1)
  if ($messages.Count -lt 1) { return }
  $id = $messages[0].id

  $r = Call "GET" "/admin/contact-messages?status=bad" $null $admin
  Check "Bad status filter -> 400" ($r.Status -eq 400)

  $r = Call "GET" "/admin/contact-messages?limit=abc" $null $admin
  Check "Bad limit -> 400" ($r.Status -eq 400)

  # Detail
  $r = Call "GET" "/admin/contact-messages/$id" $null $admin
  Check "Detail -> 200" ($r.Status -eq 200)
  $originalEmail = $r.Data.data.message.email

  $r = Call "GET" "/admin/contact-messages/not-a-real-id" $null $admin
  Check "Bad id -> 404" ($r.Status -eq 404)

  # Update
  $r = Call "PATCH" "/admin/contact-messages/$id" @{ status = "in_progress" } $admin
  Check "Set in_progress -> 200" ($r.Status -eq 200 -and $r.Data.data.message.status -eq "in_progress")

  $r = Call "PATCH" "/admin/contact-messages/$id" @{ adminNote = "Replied by email." } $admin
  Check "Add admin note -> 200" ($r.Status -eq 200 -and $r.Data.data.message.adminNote -eq "Replied by email.")

  $r = Call "PATCH" "/admin/contact-messages/$id" @{ status = "wrong" } $admin
  Check "Invalid status -> 400" ($r.Status -eq 400)

  $r = Call "PATCH" "/admin/contact-messages/$id" @{} $admin
  Check "Empty body -> 400" ($r.Status -eq 400)

  $r = Call "PATCH" "/admin/contact-messages/$id" @{ status = "resolved"; email = "hacker@example.com" } $admin
  Check "Extra field ignored (email unchanged)" ($r.Status -eq 200 -and $r.Data.data.message.email -eq $originalEmail)

  $r = Call "GET" "/admin/contact-messages?status=resolved" $null $admin
  Check "Filter status=resolved -> 200" ($r.Status -eq 200 -and @($r.Data.data.messages).Count -ge 1)

  Write-Host ""
  Write-Host "Passed: $script:passed  Failed: $script:failed"
}

Test-AdminContact   