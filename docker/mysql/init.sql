CREATE DATABASE IF NOT EXISTS aegis_incidents
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_0900_ai_ci;

CREATE DATABASE IF NOT EXISTS aegis_resources
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_0900_ai_ci;

CREATE DATABASE IF NOT EXISTS aegis_dispatch
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_0900_ai_ci;

GRANT ALL PRIVILEGES ON aegis_incidents.* TO 'aegis_app'@'%';
GRANT ALL PRIVILEGES ON aegis_resources.* TO 'aegis_app'@'%';
GRANT ALL PRIVILEGES ON aegis_dispatch.* TO 'aegis_app'@'%';
