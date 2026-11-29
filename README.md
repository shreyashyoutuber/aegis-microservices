# AEGIS Microservices

AEGIS is an emergency-response application built from Spring Boot microservices, a React frontend, Eureka service discovery, and MySQL persistence.

## Run the complete stack with Docker Compose

### Prerequisites

- Docker Desktop with the **Linux container engine** running
- Docker Compose v2

### Configure local secrets

Copy the example environment file:

```powershell
Copy-Item .env.example .env
```

Replace the two MySQL password placeholders in `.env`. Generate a base64-encoded, random 32-byte JWT secret in PowerShell:

```powershell
$bytes = New-Object byte[] 32
$rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
$rng.GetBytes($bytes)
$rng.Dispose()
[Convert]::ToBase64String($bytes)
```

Copy the generated value into `JWT_SECRET` in `.env`. Do not commit `.env`; it contains local credentials. The example ports avoid the default ports used by the non-containerized development setup. You can change them in `.env` if needed.

### Build and start

From the repository root:

```powershell
docker compose up --build -d
docker compose ps
```

Compose builds the six Java services and the frontend, waits for MySQL and Eureka health checks before starting dependents, and stores MySQL data in a named volume.

| Component | Local address |
|---|---|
| React application | `http://localhost:15173` |
| Emergency broadcast dashboard | `http://localhost:15173/dashboard.html` |
| API Gateway (local machine only) | `http://localhost:18080` |
| Eureka (local machine only) | `http://localhost:12026` |

The dashboard's QR code works for a phone when the dashboard is opened through the computer's LAN address, for example `http://<computer-LAN-IP>:15173/dashboard.html`. The phone must be on a network that can reach the computer.

### Check and stop

```powershell
docker compose logs -f
docker compose down
```

`docker compose down` preserves the database volume. To permanently remove the containerized database and its data, use `docker compose down --volumes`.

## Services

| Service | Container port | Database |
|---|---:|---|
| Eureka Server | 2026 | — |
| API Gateway | 8080 | — |
| Auth Service | 8085 | `aegis_auth` |
| Incident Service | 8081 | `aegis_incidents` |
| Resource Service | 8082 | `aegis_resources` |
| Response Service | 8083 | `aegis_dispatch` |
| Frontend (Nginx) | 80 | — |
| MySQL | 3306 (internal only) | — |

The frontend's Nginx server proxies API requests through the gateway and serves the response-service dashboard and alert pages on the same origin. MySQL is not published to the host. The Compose environment overrides local H2/localhost settings and connects all services to MySQL and Eureka by their Compose DNS names.

For local development without Docker, each service can still be run with its own Maven project and the frontend with its npm scripts. The Docker configuration is for local integration; cloud deployment and production secrets/networking need separate configuration.
