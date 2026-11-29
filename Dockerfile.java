FROM maven:3.9.9-eclipse-temurin-21 AS build

ARG SERVICE_DIR

WORKDIR /workspace
COPY ${SERVICE_DIR}/pom.xml ./pom.xml
COPY ${SERVICE_DIR}/src ./src
RUN mvn --batch-mode --no-transfer-progress -DskipTests package

FROM eclipse-temurin:21-jre

ARG APP_PORT
ENV APP_PORT=${APP_PORT}

RUN apt-get update \
    && apt-get install -y --no-install-recommends curl \
    && rm -rf /var/lib/apt/lists/* \
    && groupadd --system app \
    && useradd --system --gid app --home-dir /app app

WORKDIR /app
COPY --from=build --chown=app:app /workspace/target/*.jar /app/app.jar
USER app

EXPOSE ${APP_PORT}
HEALTHCHECK --interval=10s --timeout=5s --start-period=45s --retries=12 \
    CMD curl --fail --silent http://127.0.0.1:${APP_PORT}/actuator/health >/dev/null || exit 1

ENTRYPOINT ["java", "-XX:MaxRAMPercentage=75.0", "-jar", "/app/app.jar"]
