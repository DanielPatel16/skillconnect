# Stage 9 test: favorites, reviews and review moderation
# Run from the backend folder while "npm run dev" is running in another window:
#   .\tests\stage9.ps1
# This script never uses "exit", so it cannot close your terminal.

$Base = "http://localhost:5000/api"
$FakeId = "64b000000000000000000000"
$script:Passed = 0
$script:Failed = 0

function Check($name, $ok) {
  if ([bool]$ok) {
    Write-Host "PASS  $name" -ForegroundColor Green
    $script:Passed++
  } else {
    Write-Host "FAIL  $name" -ForegroundColor Red
    $script:Failed++
  }
}

function Section($title) {
  Write-Host ""
  Write-Host "=== $title ===" -ForegroundColor Cyan
}

# Sends a request and returns Status, Data (parsed JSON) and Raw text
function Call($method, $path, $session, $body) {
  $params = @{
    Uri                = "$Base$path"
    Method             = $method
    SkipHttpErrorCheck = $true
    ErrorAction        = "Stop"
  }
  if ($null -ne $session) { $params.WebSession = $session }
  if ($null -ne $body) {
    $params.Body = ($body | ConvertTo-Json -Depth 5)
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

# Finds the list of items inside a response (bookings, reviews or items)
function ListFrom($response) {
  if ($null -eq $response -or $null -eq $response.data) { return @() }
  $d = $response.data
  foreach ($name in @("bookings", "reviews", "items")) {
    if ($null -ne $d.$name) { return @($d.$name) }
  }
  return @()
}

function PublicSummary($providerId) {
  return (Call "GET" "/reviews/provider/$providerId`?limit=50" $null $null)
}

function PublicHas($providerId, $reviewId) {
  $r = PublicSummary $providerId
  $items = @(ListFrom $r.Data)
  return (@($items | Where-Object { $_.id -eq $reviewId }).Count -eq 1)
}

function Invoke-Stage9Tests {
  $script:Passed = 0
  $script:Failed = 0

  # ---------- Logins ----------
  $secure = Read-Host "Type the admin password (hidden)" -AsSecureString
  $adminPassword = [System.Net.NetworkCredential]::new("", $secure).Password

  $cust = Login "test.customer@example.com" "Test@12345"
  $prov = Login "test.provider@example.com" "Test@12345"
  $admin = Login "test.admin@example.com" $adminPassword

  if ($null -eq $cust -or $null -eq $prov -or $null -eq $admin) {
    Write-Host "Cannot continue without all three logins." -ForegroundColor Red
    return
  }

  # ---------- Find a service and provider for the favorites tests ----------
  $svcResponse = Call "GET" "/services?limit=1" $null $null
  $firstService = $null
  if ($svcResponse.Data -and $svcResponse.Data.data.services) {
    $firstService = @($svcResponse.Data.data.services)[0]
  }
  if ($null -eq $firstService) {
    Write-Host "No public service found. Create or activate a service first." -ForegroundColor Red
    return
  }
  $serviceId = $firstService._id
  $favProviderId = $firstService.provider._id

  # =====================================================================
  Section "Favorites: access rules"
  # =====================================================================
  $r = Call "GET" "/favorites" $null $null
  Check "Favorites list without login is 401" ($r.Status -eq 401)

  $r = Call "GET" "/favorites" $prov $null
  Check "Provider cannot use favorites (403)" ($r.Status -eq 403)

  # Clean up leftovers from earlier runs
  Call "DELETE" "/favorites/providers/$favProviderId" $cust $null | Out-Null
  Call "DELETE" "/favorites/services/$serviceId" $cust $null | Out-Null

  # =====================================================================
  Section "Favorites: providers"
  # =====================================================================
  $r = Call "POST" "/favorites/providers/abc" $cust $null
  Check "Bad provider id is 400" ($r.Status -eq 400)

  $r = Call "POST" "/favorites/providers/$FakeId" $cust $null
  Check "Unknown provider is 404" ($r.Status -eq 404)

  $r = Call "POST" "/favorites/providers/$favProviderId" $cust $null
  Check "Add provider favorite is 201" ($r.Status -eq 201)

  $r = Call "POST" "/favorites/providers/$favProviderId" $cust $null
  Check "Add same provider again is 409" ($r.Status -eq 409)

  $r = Call "GET" "/favorites" $cust $null
  $provList = @($r.Data.data.providers)
  Check "Favorites list shows the provider" (@($provList | Where-Object { $_.id -eq $favProviderId }).Count -eq 1)
  Check "Favorites list has no email" ($r.Raw -notmatch '"email"')

  $r = Call "DELETE" "/favorites/providers/$favProviderId" $cust $null
  Check "Remove provider favorite is 200" ($r.Status -eq 200)

  $r = Call "DELETE" "/favorites/providers/$favProviderId" $cust $null
  Check "Remove provider favorite again is 404" ($r.Status -eq 404)

  # =====================================================================
  Section "Favorites: services"
  # =====================================================================
  $r = Call "POST" "/favorites/services/abc" $cust $null
  Check "Bad service id is 400" ($r.Status -eq 400)

  $r = Call "POST" "/favorites/services/$FakeId" $cust $null
  Check "Unknown service is 404" ($r.Status -eq 404)

  $r = Call "POST" "/favorites/services/$serviceId" $cust $null
  Check "Add service favorite is 201" ($r.Status -eq 201)

  $r = Call "POST" "/favorites/services/$serviceId" $cust $null
  Check "Add same service again is 409" ($r.Status -eq 409)

  $r = Call "GET" "/favorites" $cust $null
  $svcList = @($r.Data.data.services)
  Check "Favorites list shows the service" (@($svcList | Where-Object { $_.id -eq $serviceId }).Count -eq 1)

  $r = Call "DELETE" "/favorites/services/$serviceId" $cust $null
  Check "Remove service favorite is 200" ($r.Status -eq 200)

  $r = Call "DELETE" "/favorites/services/$serviceId" $cust $null
  Check "Remove service favorite again is 404" ($r.Status -eq 404)

  # =====================================================================
  Section "Reviews: access rules and input checks"
  # =====================================================================
  $r = Call "POST" "/reviews" $null @{ bookingId = $FakeId; rating = 5 }
  Check "Create review without login is 401" ($r.Status -eq 401)

  $r = Call "POST" "/reviews" $prov @{ bookingId = $FakeId; rating = 5 }
  Check "Provider cannot create a review (403)" ($r.Status -eq 403)

  $r = Call "POST" "/reviews" $cust @{ bookingId = "abc"; rating = 5 }
  Check "Bad booking id is 400" ($r.Status -eq 400)

  $r = Call "POST" "/reviews" $cust @{ bookingId = $FakeId; rating = 5 }
  Check "Unknown booking is 404" ($r.Status -eq 404)

  $r = Call "GET" "/reviews/my" $null $null
  Check "My reviews without login is 401" ($r.Status -eq 401)

  $r = Call "GET" "/reviews/received" $cust $null
  Check "Customer cannot read received reviews (403)" ($r.Status -eq 403)

  $r = Call "GET" "/admin/reviews" $cust $null
  Check "Customer cannot use admin reviews (403)" ($r.Status -eq 403)

  # ---------- Find a completed booking that has no review yet ----------
  $rCompleted = Call "GET" "/bookings/my?status=completed&limit=50" $cust $null
  $completed = @(ListFrom $rCompleted.Data)
  $rMine = Call "GET" "/reviews/my?limit=50" $cust $null
  $mine = @(ListFrom $rMine.Data)
  $reviewedIds = @($mine | ForEach-Object { $_.bookingId })

  $target = $completed | Where-Object { $reviewedIds -notcontains $_.id } | Select-Object -First 1

  if ($null -eq $target) {
    Check "Found a completed booking without a review" $false
    Write-Host ""
    Write-Host "No completed booking is free for a new review." -ForegroundColor Yellow
    Write-Host "Make one with tests\booking-part2.ps1 and tests\booking-complete.ps1," -ForegroundColor Yellow
    Write-Host "or delete an old test review in Compass (reviews collection), then run this again." -ForegroundColor Yellow
    if ($completed.Count -eq 0) {
      Write-Host "(The completed-booking list was empty. Raw answer starts with: $($rCompleted.Raw.Substring(0, [Math]::Min(200, $rCompleted.Raw.Length))))" -ForegroundColor Yellow
    }
  } else {
    $bookingId = $target.id
    $reviewProviderId = $target.provider.id
    Check "Found a completed booking without a review" $true

    # Input validation (all of these must fail before anything is saved)
    $r = Call "POST" "/reviews" $cust @{ bookingId = $bookingId }
    Check "Missing rating is 400" ($r.Status -eq 400)

    $r = Call "POST" "/reviews" $cust @{ bookingId = $bookingId; rating = 0 }
    Check "Rating 0 is 400" ($r.Status -eq 400)

    $r = Call "POST" "/reviews" $cust @{ bookingId = $bookingId; rating = 6 }
    Check "Rating 6 is 400" ($r.Status -eq 400)

    $r = Call "POST" "/reviews" $cust @{ bookingId = $bookingId; rating = 4.5 }
    Check "Rating 4.5 is 400" ($r.Status -eq 400)

    $r = Call "POST" "/reviews" $cust @{ bookingId = $bookingId; rating = "5" }
    Check "Rating sent as text is 400" ($r.Status -eq 400)

    $r = Call "POST" "/reviews" $cust @{ bookingId = $bookingId; rating = 5; comment = ("a" * 1001) }
    Check "Comment over 1000 characters is 400" ($r.Status -eq 400)

    $r = Call "POST" "/reviews" $cust @{ bookingId = $bookingId; rating = 5; comment = 123 }
    Check "Comment sent as a number is 400" ($r.Status -eq 400)

    # A booking that is not completed cannot be reviewed
    $other = $null
    foreach ($s in @("pending", "accepted", "rejected", "cancelled")) {
      $rl = Call "GET" "/bookings/my?status=$s&limit=5" $cust $null
      $l = @(ListFrom $rl.Data)
      if ($l.Count -gt 0) { $other = $l[0]; break }
    }
    if ($null -ne $other) {
      $r = Call "POST" "/reviews" $cust @{ bookingId = $other.id; rating = 5 }
      Check "Review of a not-completed booking is 409" ($r.Status -eq 409)
    } else {
      Write-Host "SKIP  No non-completed booking found for the 409 check" -ForegroundColor Yellow
    }

    # ---------- Public reviews: before ----------
    Section "Reviews: create and rating"
    $r = Call "GET" "/reviews/provider/abc" $null $null
    Check "Public reviews with bad id is 400" ($r.Status -eq 400)

    $r = Call "GET" "/reviews/provider/$FakeId" $null $null
    Check "Public reviews for unknown provider is 404" ($r.Status -eq 404)

    $before = PublicSummary $reviewProviderId
    Check "Public reviews are readable without login (200)" ($before.Status -eq 200)
    $totalBefore = [int]$before.Data.data.summary.totalReviews

    # ---------- Create ----------
    $r = Call "POST" "/reviews" $cust @{
      bookingId        = $bookingId
      rating           = 4
      comment          = "Stage 9 test review"
      moderationStatus = "hidden"
      provider         = $FakeId
      customer         = $FakeId
    }
    Check "Create review is 201" ($r.Status -eq 201)
    $reviewId = $r.Data.data.review.id
    Check "New review is approved (body status ignored)" ($r.Data.data.review.moderationStatus -eq "approved")

    $r = Call "POST" "/reviews" $cust @{ bookingId = $bookingId; rating = 5 }
    Check "Second review for the same booking is 409" ($r.Status -eq 409)

    # ---------- Public view after create ----------
    $after = PublicSummary $reviewProviderId
    Check "Total reviews went up by 1" ([int]$after.Data.data.summary.totalReviews -eq ($totalBefore + 1))
    Check "New review appears in the public list" (PublicHas $reviewProviderId $reviewId)
    Check "Public reviews show no email" ($after.Raw -notmatch '"email"' -and $after.Raw -notmatch 'example\.com')

    $items = @(ListFrom $after.Data)
    if ([int]$after.Data.data.summary.totalReviews -le 50 -and $items.Count -gt 0) {
      $calc = [math]::Round(($items | Measure-Object -Property rating -Average).Average, 1, [MidpointRounding]::AwayFromZero)
      Check "Average rating matches the approved reviews" ([math]::Abs($calc - [double]$after.Data.data.summary.averageRating) -lt 0.001)
    }

    # ---------- My reviews and provider view ----------
    $r = Call "GET" "/reviews/my" $cust $null
    $myList = @(ListFrom $r.Data)
    Check "My reviews contains the new review" (@($myList | Where-Object { $_.id -eq $reviewId }).Count -eq 1)

    $r = Call "GET" "/reviews/received" $prov $null
    Check "Provider can read received reviews (200)" ($r.Status -eq 200)
    $recList = @(ListFrom $r.Data)
    Check "Provider sees the new review (needs test.provider to own the booking)" (@($recList | Where-Object { $_.id -eq $reviewId }).Count -eq 1)

    # ---------- Edit ----------
    Section "Reviews: edit"
    $r = Call "PUT" "/reviews/$reviewId" $cust @{}
    Check "Edit with empty body is 400" ($r.Status -eq 400)

    $r = Call "PUT" "/reviews/$reviewId" $cust @{ rating = 9 }
    Check "Edit with rating 9 is 400" ($r.Status -eq 400)

    $r = Call "PUT" "/reviews/$FakeId" $cust @{ rating = 5 }
    Check "Edit unknown review is 404" ($r.Status -eq 404)

    $r = Call "PUT" "/reviews/$reviewId" $prov @{ rating = 5 }
    Check "Provider cannot edit a review (403)" ($r.Status -eq 403)

    $r = Call "PUT" "/reviews/$reviewId" $cust @{ rating = 5; comment = "Stage 9 edited"; moderationStatus = "hidden" }
    Check "Edit own review is 200" ($r.Status -eq 200)
    Check "Edited rating is saved" ($r.Data.data.review.rating -eq 5)
    Check "Edited comment is saved" ($r.Data.data.review.comment -eq "Stage 9 edited")
    Check "Body moderationStatus is ignored on edit" ($r.Data.data.review.moderationStatus -eq "approved")

    $after = PublicSummary $reviewProviderId
    $items = @(ListFrom $after.Data)
    if ([int]$after.Data.data.summary.totalReviews -le 50 -and $items.Count -gt 0) {
      $calc = [math]::Round(($items | Measure-Object -Property rating -Average).Average, 1, [MidpointRounding]::AwayFromZero)
      Check "Average rating still matches after the edit" ([math]::Abs($calc - [double]$after.Data.data.summary.averageRating) -lt 0.001)
    }

    # ---------- Admin moderation ----------
    Section "Admin moderation"
    $r = Call "GET" "/admin/reviews?status=xyz" $admin $null
    Check "Admin list with bad status is 400" ($r.Status -eq 400)

    $r = Call "GET" "/admin/reviews?status=all&limit=50" $admin $null
    Check "Admin list is 200" ($r.Status -eq 200)
    $adminList = @(ListFrom $r.Data)
    Check "Admin list contains the review" (@($adminList | Where-Object { $_.id -eq $reviewId }).Count -eq 1)
    Check "Admin list shows no email" ($r.Raw -notmatch '"email"')

    $r = Call "PATCH" "/admin/reviews/$reviewId/moderate" $admin @{ status = "pending" }
    Check "Moderate with status pending is 400" ($r.Status -eq 400)

    $r = Call "PATCH" "/admin/reviews/$FakeId/moderate" $admin @{ status = "hidden" }
    Check "Moderate unknown review is 404" ($r.Status -eq 404)

    $r = Call "PATCH" "/admin/reviews/$reviewId/moderate" $cust @{ status = "hidden" }
    Check "Customer cannot moderate (403)" ($r.Status -eq 403)

    # Hide
    $r = Call "PATCH" "/admin/reviews/$reviewId/moderate" $admin @{ status = "hidden" }
    Check "Hide review is 200" ($r.Status -eq 200)

    $r = Call "PATCH" "/admin/reviews/$reviewId/moderate" $admin @{ status = "hidden" }
    Check "Hide again is 409" ($r.Status -eq 409)

    $after = PublicSummary $reviewProviderId
    Check "Total reviews back to the starting number after hide" ([int]$after.Data.data.summary.totalReviews -eq $totalBefore)
    Check "Hidden review is gone from the public list" (-not (PublicHas $reviewProviderId $reviewId))

    $r = Call "PUT" "/reviews/$reviewId" $cust @{ rating = 3 }
    Check "Customer cannot edit a hidden review (409)" ($r.Status -eq 409)

    $r = Call "GET" "/reviews/my" $cust $null
    $myList = @(ListFrom $r.Data)
    $mineHidden = $myList | Where-Object { $_.id -eq $reviewId } | Select-Object -First 1
    Check "Customer still sees own review as hidden" ($null -ne $mineHidden -and $mineHidden.moderationStatus -eq "hidden")

    $r = Call "GET" "/reviews/received" $prov $null
    $recList = @(ListFrom $r.Data)
    Check "Provider no longer sees the hidden review" (@($recList | Where-Object { $_.id -eq $reviewId }).Count -eq 0)

    # Approve again
    $r = Call "PATCH" "/admin/reviews/$reviewId/moderate" $admin @{ status = "approved" }
    Check "Approve review is 200" ($r.Status -eq 200)

    $after = PublicSummary $reviewProviderId
    Check "Total reviews is back up after approve" ([int]$after.Data.data.summary.totalReviews -eq ($totalBefore + 1))
    Check "Approved review is public again" (PublicHas $reviewProviderId $reviewId)

    # Reject, then restore
    $r = Call "PATCH" "/admin/reviews/$reviewId/moderate" $admin @{ status = "rejected" }
    Check "Reject review is 200" ($r.Status -eq 200)

    $after = PublicSummary $reviewProviderId
    Check "Rejected review does not count" ([int]$after.Data.data.summary.totalReviews -eq $totalBefore)

    $r = Call "PATCH" "/admin/reviews/$reviewId/moderate" $admin @{ status = "approved" }
    Check "Restore review to approved is 200" ($r.Status -eq 200)

    $after = PublicSummary $reviewProviderId
    Check "Final total reviews is starting number + 1" ([int]$after.Data.data.summary.totalReviews -eq ($totalBefore + 1))
  }
}

# ---------- Run ----------
Invoke-Stage9Tests

Write-Host ""
Write-Host "Passed: $script:Passed   Failed: $script:Failed" -ForegroundColor Cyan