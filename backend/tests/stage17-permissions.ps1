# Stage 17 - Step 1: role permission test
# Run from the backend folder:  .\tests\stage17-permissions.ps1
# The backend must be running (npm run dev).

$base = "http://localhost:5000"
$fake = "64b000000000000000000000"   # valid-looking id that does not exist
$actors = @("anon", "customer", "provider", "admin")

function Login-User {
  param([string]$Email, [string]$Password)
  $body = @{ email = $Email; password = $Password } | ConvertTo-Json
  $r = Invoke-WebRequest -Uri "$base/api/auth/login" -Method POST -Body $body `
    -ContentType "application/json" -SessionVariable webSession -SkipHttpErrorCheck
  if ([int]$r.StatusCode -ne 200) { return $null }
  return $webSession
}

function Get-StatusCode {
  param([string]$Method, [string]$Path, $Session)
  $params = @{
    Uri                = "$base$Path"
    Method             = $Method
    SkipHttpErrorCheck = $true
    ErrorAction        = "Stop"
  }
  if ($Session) { $params.WebSession = $Session }
  if ($Method -in @("POST", "PUT", "PATCH")) {
    $params.Body = "{}"
    $params.ContentType = "application/json"
  }
  try {
    $r = Invoke-WebRequest @params
    return [int]$r.StatusCode
  }
  catch {
    return 0
  }
}

function New-Route {
  param([string]$Method, [string]$Path, [string[]]$Allow, [bool]$OnlyDenied = $false)
  return @{ Method = $Method; Path = $Path; Allow = $Allow; OnlyDenied = $OnlyDenied }
}

function Run-PermissionTests {
  Write-Host ""
  Write-Host "SkillConnect - Stage 17 permission test" -ForegroundColor Cyan
  Write-Host ""

  $demoPass = Read-Host "Demo password for the three test.* accounts" -AsSecureString
  $demoPlain = ConvertFrom-SecureString -SecureString $demoPass -AsPlainText

  $sessions = @{ anon = $null }
  $sessions.customer = Login-User "test.customer@example.com" $demoPlain
  $sessions.provider = Login-User "test.provider@example.com" $demoPlain
  $sessions.admin = Login-User "test.admin@example.com" $demoPlain

  foreach ($name in @("customer", "provider", "admin")) {
    if (-not $sessions[$name]) {
      Write-Host "Login failed for $name. Is the backend running? Login is limited to 10 tries per 15 minutes." -ForegroundColor Red
      return
    }
  }
  Write-Host "Logged in as customer, provider and admin." -ForegroundColor Green
  Write-Host ""

  $routes = @(
    # ---- Public routes (everyone, including logged out) ----
    (New-Route "GET" "/api/health" @("any"))
    (New-Route "GET" "/api/categories" @("any"))
    (New-Route "GET" "/api/categories/no-such-category" @("any"))
    (New-Route "GET" "/api/services" @("any"))
    (New-Route "GET" "/api/services/$fake" @("any"))
    (New-Route "GET" "/api/availability/provider/$fake" @("any"))
    (New-Route "GET" "/api/portfolio/provider/$fake" @("any"))
    (New-Route "GET" "/api/reviews/provider/$fake" @("any"))

    # ---- Auth ----
    (New-Route "GET" "/api/auth/me" @("login"))

    # ---- Customer ----
    (New-Route "GET" "/api/customers/profile" @("customer"))
    (New-Route "PUT" "/api/customers/profile" @("customer"))

    # ---- Provider ----
    # "become" is tested only for roles that must be refused (it would change the account)
    (New-Route "POST" "/api/providers/become" @("customer") $true)
    (New-Route "GET" "/api/providers/profile" @("provider"))
    (New-Route "PUT" "/api/providers/profile" @("provider"))
    (New-Route "GET" "/api/providers/verification" @("provider"))
    (New-Route "POST" "/api/providers/verification" @("provider"))
    (New-Route "GET" "/api/providers/services" @("provider"))
    (New-Route "POST" "/api/providers/services" @("provider"))
    (New-Route "GET" "/api/providers/services/$fake" @("provider"))
    (New-Route "PUT" "/api/providers/services/$fake" @("provider"))
    (New-Route "PATCH" "/api/providers/services/$fake/status" @("provider"))
    (New-Route "GET" "/api/providers/availability" @("provider"))
    (New-Route "PUT" "/api/providers/availability" @("provider"))
    (New-Route "GET" "/api/providers/portfolio" @("provider"))
    (New-Route "POST" "/api/providers/portfolio" @("provider"))
    (New-Route "GET" "/api/providers/portfolio/$fake" @("provider"))
    (New-Route "PUT" "/api/providers/portfolio/$fake" @("provider"))
    (New-Route "DELETE" "/api/providers/portfolio/$fake" @("provider"))
    (New-Route "POST" "/api/providers/portfolio/$fake/images" @("provider"))
    (New-Route "DELETE" "/api/providers/portfolio/$fake/images/$fake" @("provider"))

    # ---- Bookings ----
    (New-Route "POST" "/api/bookings" @("customer"))
    (New-Route "GET" "/api/bookings/my" @("customer"))
    (New-Route "GET" "/api/bookings/provider" @("provider"))
    (New-Route "GET" "/api/bookings/$fake" @("customer", "provider", "admin"))
    (New-Route "PATCH" "/api/bookings/$fake/accept" @("provider"))
    (New-Route "PATCH" "/api/bookings/$fake/reject" @("provider"))
    (New-Route "PATCH" "/api/bookings/$fake/cancel" @("customer", "provider"))
    (New-Route "PATCH" "/api/bookings/$fake/complete" @("provider"))
    (New-Route "PATCH" "/api/bookings/$fake/payment" @("provider"))

    # ---- Favorites (customer only) ----
    (New-Route "GET" "/api/favorites" @("customer"))
    (New-Route "POST" "/api/favorites/providers/$fake" @("customer"))
    (New-Route "DELETE" "/api/favorites/providers/$fake" @("customer"))
    (New-Route "POST" "/api/favorites/services/$fake" @("customer"))
    (New-Route "DELETE" "/api/favorites/services/$fake" @("customer"))

    # ---- Reviews ----
    (New-Route "POST" "/api/reviews" @("customer"))
    (New-Route "PUT" "/api/reviews/$fake" @("customer"))
    (New-Route "GET" "/api/reviews/my" @("customer"))
    (New-Route "GET" "/api/reviews/received" @("provider"))

    # ---- Reports (customer or provider) ----
    (New-Route "POST" "/api/reports" @("customer", "provider"))
    (New-Route "GET" "/api/reports/my" @("customer", "provider"))

    # ---- Admin (admin only) ----
    (New-Route "GET" "/api/admin/analytics" @("admin"))
    (New-Route "GET" "/api/admin/verifications" @("admin"))
    (New-Route "GET" "/api/admin/verifications/$fake" @("admin"))
    (New-Route "PATCH" "/api/admin/verifications/$fake/review" @("admin"))
    (New-Route "GET" "/api/admin/categories" @("admin"))
    (New-Route "POST" "/api/admin/categories" @("admin"))
    (New-Route "PUT" "/api/admin/categories/$fake" @("admin"))
    (New-Route "PATCH" "/api/admin/categories/$fake/status" @("admin"))
    (New-Route "GET" "/api/admin/services" @("admin"))
    (New-Route "PATCH" "/api/admin/services/$fake/status" @("admin"))
    (New-Route "GET" "/api/admin/reviews" @("admin"))
    (New-Route "PATCH" "/api/admin/reviews/$fake/moderate" @("admin"))
    (New-Route "GET" "/api/admin/contact-messages" @("admin"))
    (New-Route "GET" "/api/admin/contact-messages/$fake" @("admin"))
    (New-Route "PATCH" "/api/admin/contact-messages/$fake" @("admin"))
    (New-Route "GET" "/api/admin/users" @("admin"))
    (New-Route "GET" "/api/admin/users/$fake" @("admin"))
    (New-Route "PATCH" "/api/admin/users/$fake/status" @("admin"))
    (New-Route "GET" "/api/admin/bookings" @("admin"))
    (New-Route "GET" "/api/admin/bookings/$fake" @("admin"))
    (New-Route "GET" "/api/admin/reports" @("admin"))
    (New-Route "GET" "/api/admin/reports/$fake" @("admin"))
    (New-Route "PATCH" "/api/admin/reports/$fake/review" @("admin"))
  )

  $passed = 0
  $failed = 0

  foreach ($route in $routes) {
    $routeOk = $true
    $summary = @()

    foreach ($actor in $actors) {
      $isAllowed = ($route.Allow -contains "any") `
        -or ($route.Allow -contains "login" -and $actor -ne "anon") `
        -or ($route.Allow -contains $actor)

      if ($isAllowed -and $route.OnlyDenied) { continue }

      $status = Get-StatusCode -Method $route.Method -Path $route.Path -Session $sessions[$actor]

      if ($isAllowed) {
        $ok = ($status -ne 401) -and ($status -ne 403) -and ($status -ne 0) -and ($status -ne 429)
        $expected = "not 401/403"
      }
      elseif ($actor -eq "anon") {
        $ok = ($status -eq 401)
        $expected = "401"
      }
      else {
        $ok = ($status -eq 403)
        $expected = "403"
      }

      if ($ok) { $passed++ } else { $failed++; $routeOk = $false }
      $mark = if ($ok) { "ok" } else { "WRONG (wanted $expected)" }
      $summary += "$actor=$status $mark"
    }

    $label = "{0,-6} {1}" -f $route.Method, $route.Path
    if ($routeOk) {
      Write-Host "PASS  $label" -ForegroundColor Green
    }
    else {
      Write-Host "FAIL  $label" -ForegroundColor Red
      Write-Host ("      " + ($summary -join " | ")) -ForegroundColor Yellow
    }
  }

  Write-Host ""
  Write-Host "Passed: $passed   Failed: $failed" -ForegroundColor Cyan
  if ($failed -eq 0) {
    Write-Host "All permission checks passed." -ForegroundColor Green
  }
  else {
    Write-Host "Copy the FAIL lines (with the yellow line under each) and send them to me." -ForegroundColor Yellow
  }
}

Run-PermissionTests