$global:passed = 0
$global:failed = 0

function Assert-Test($name, $condition, $details) {
    if ($condition) {
        $global:passed++
        Write-Host " [PASS] $name" -ForegroundColor Green
        if ($details) { Write-Host "        $details" -ForegroundColor Gray }
    } else {
        $global:failed++
        Write-Host " [FAIL] $name" -ForegroundColor Red
        if ($details) { Write-Host "        $details" -ForegroundColor Yellow }
    }
}

Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host "    AEGIS MICROSERVICES FULL SYSTEM INTEGRATION TEST      " -ForegroundColor Cyan
Write-Host "==========================================================" -ForegroundColor Cyan

# 1. Eureka Server Check
try {
    $apps = Invoke-RestMethod -Uri "http://localhost:2026/eureka/apps" -Headers @{"Accept"="application/json"} -TimeoutSec 5
    $registered = $apps.applications.application.name
    Assert-Test "Eureka Server Registry" ($registered.Count -ge 5) "Registered services: $($registered -join ', ')"
} catch {
    Assert-Test "Eureka Server Registry" $false $_.Exception.Message
}

# 2. Auth Service Tests (via API Gateway)
$testUser = "commander_" + (Get-Random -Minimum 1000 -Maximum 9999)
$testPass = "SecurePass123!"
$jwtToken = ""

# 2a. Register User
try {
    $regBody = @{ username = $testUser; password = $testPass; role = "OFFICIAL" } | ConvertTo-Json
    $regRes = Invoke-WebRequest -Uri "http://localhost:8080/auth/register" -Method POST -Body $regBody -ContentType "application/json" -TimeoutSec 5 -UseBasicParsing
    Assert-Test "Auth: User Registration (Gateway -> Auth Service)" ($regRes.StatusCode -eq 201) "Status: $($regRes.StatusCode), Response: $($regRes.Content)"
} catch {
    Assert-Test "Auth: User Registration (Gateway -> Auth Service)" $false $_.Exception.Message
}

# 2b. Login User and Extract JWT
try {
    $loginBody = @{ username = $testUser; password = $testPass } | ConvertTo-Json
    $loginRes = Invoke-RestMethod -Uri "http://localhost:8080/auth/login" -Method POST -Body $loginBody -ContentType "application/json" -TimeoutSec 5
    $jwtToken = $loginRes.token
    Assert-Test "Auth: Login & JWT Issuance" (![string]::IsNullOrEmpty($jwtToken)) "Role: $($loginRes.role), User: $($loginRes.username)"
} catch {
    Assert-Test "Auth: Login & JWT Issuance" $false $_.Exception.Message
}

$authHeaders = @{
    "Authorization" = "Bearer $jwtToken"
    "Content-Type" = "application/json"
}

# 3. Incident Service Tests
$incidentId = $null
try {
    $incBody = @{
        title = "Severe Flash Flood - Sector 4"
        description = "Water levels rising rapidly near residential area"
        type = "FLOOD"
        location = "Sector 4 North Bridge"
        reportedBy = $testUser
    } | ConvertTo-Json

    $incRes = Invoke-RestMethod -Uri "http://localhost:8080/incidents" -Method POST -Body $incBody -Headers $authHeaders -TimeoutSec 5
    $incidentId = $incRes.id
    Assert-Test "Incident: Create Incident (POST /incidents)" ($incidentId -ne $null) "Incident ID: $incidentId, Status: $($incRes.status)"
} catch {
    Assert-Test "Incident: Create Incident (POST /incidents)" $false $_.Exception.Message
}

# 3b. Fetch Incidents
try {
    $allInc = Invoke-RestMethod -Uri "http://localhost:8080/incidents" -Method GET -Headers $authHeaders -TimeoutSec 5
    Assert-Test "Incident: Fetch Incidents (GET /incidents)" ($allInc.Count -gt 0) "Total Incidents: $($allInc.Count)"
} catch {
    Assert-Test "Incident: Fetch Incidents (GET /incidents)" $false $_.Exception.Message
}

# 4. Resource Service Tests
$resourceId = $null
try {
    $resBody = @{
        name = "NDRF Rescue Boat Alpha-" + (Get-Random -Minimum 10 -Maximum 99)
        type = "RESCUE_BOAT"
        location = "Sector 4 Station"
        contactInfo = "VHF-CH16 / Sat: 8816-092"
    } | ConvertTo-Json

    $resResponse = Invoke-RestMethod -Uri "http://localhost:8080/resources" -Method POST -Body $resBody -Headers $authHeaders -TimeoutSec 5
    $resourceId = $resResponse.id
    Assert-Test "Resource: Register Resource (POST /resources)" ($resourceId -ne $null) "Resource ID: $resourceId, Status: $($resResponse.status)"
} catch {
    Assert-Test "Resource: Register Resource (POST /resources)" $false $_.Exception.Message
}

# 4b. Fetch Available Resources
try {
    $availRes = Invoke-RestMethod -Uri "http://localhost:8080/resources?status=AVAILABLE" -Method GET -Headers $authHeaders -TimeoutSec 5
    Assert-Test "Resource: Query Available (GET /resources?status=AVAILABLE)" ($availRes.Count -gt 0) "Available Count: $($availRes.Count)"
} catch {
    Assert-Test "Resource: Query Available (GET /resources?status=AVAILABLE)" $false $_.Exception.Message
}

# 5. Response Service Tests (Dispatch Engine & OpenFeign Integration)
$dispatchId = $null
if ($incidentId -and $resourceId) {
    try {
        $dispBody = @{
            incidentId = $incidentId
            resourceId = $resourceId
            notes = "Deploy boat immediately to evacuate family trapped near bridge"
        } | ConvertTo-Json

        $dispRes = Invoke-RestMethod -Uri "http://localhost:8080/dispatch" -Method POST -Body $dispBody -Headers $authHeaders -TimeoutSec 10
        $dispatchId = $dispRes.id
        Assert-Test "Dispatch: Execute Automated Dispatch (POST /dispatch)" ($dispatchId -ne $null) "Dispatch ID: $dispatchId, Assigned: $($dispRes.resourceName)"
    } catch {
        Assert-Test "Dispatch: Execute Automated Dispatch (POST /dispatch)" $false $_.Exception.Message
    }

    # Verify Resource Status Changed to DEPLOYED (Feign Inter-service call verified)
    try {
        $checkRes = Invoke-RestMethod -Uri "http://localhost:8080/resources/$resourceId" -Method GET -Headers $authHeaders -TimeoutSec 5
        Assert-Test "Feign Inter-Service Sync: Resource Status updated to DEPLOYED" ($checkRes.status -eq "DEPLOYED") "Current Status: $($checkRes.status)"
    } catch {
        Assert-Test "Feign Inter-Service Sync: Resource Status updated to DEPLOYED" $false $_.Exception.Message
    }
}

# 6. Broadcast Alert Service Test
try {
    $alertBody = @{
        title = "Flash Flood Evacuation Notice"
        message = "Move to higher ground immediately. Evacuation boats deployed."
    } | ConvertTo-Json
    $alertRes = Invoke-RestMethod -Uri "http://localhost:8080/api/broadcast/dispatch" -Method POST -Body $alertBody -Headers $authHeaders -TimeoutSec 5
    Assert-Test "Cell Broadcast: Emergency Alert Dispatch" ($alertRes.status -eq "SUCCESS") "Broadcast Status: $($alertRes.status)"
} catch {
    Assert-Test "Cell Broadcast: Emergency Alert Dispatch" $false $_.Exception.Message
}

# 7. Frontend UI Test
try {
    $uiRes = Invoke-WebRequest -Uri "http://localhost:5173" -Method GET -TimeoutSec 5 -UseBasicParsing
    Assert-Test "Frontend React UI (Port 5173)" ($uiRes.StatusCode -eq 200) "Vite Frontend Status: $($uiRes.StatusCode)"
} catch {
    Assert-Test "Frontend React UI (Port 5173)" $false $_.Exception.Message
}

Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host "  TEST RESULTS SUMMARY: $($global:passed) PASSED, $($global:failed) FAILED" -ForegroundColor $(if ($global:failed -eq 0) { "Green" } else { "Red" })
Write-Host "==========================================================" -ForegroundColor Cyan
