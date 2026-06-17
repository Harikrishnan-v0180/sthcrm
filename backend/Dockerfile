# syntax=docker/dockerfile:1.6

# ---- Build stage: compile the Spring Boot fat-jar ----------------------------
FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /workspace

# Cache dependencies first by copying only the POM.
COPY pom.xml .
RUN mvn -B -q -DskipTests dependency:go-offline

# Now copy sources and build.
COPY src ./src
RUN mvn -B -q -DskipTests package \
 && mv target/$(ls target | grep -E 'sth-crm.*\.jar$' | head -1) target/app.jar

# ---- Runtime stage: slim JRE on multi-arch (amd64 + arm64) --------------------
FROM eclipse-temurin:21-jre
WORKDIR /app

# curl is handy for healthchecks inside the container.
RUN apt-get update && apt-get install -y --no-install-recommends curl \
 && rm -rf /var/lib/apt/lists/*

COPY --from=build /workspace/target/app.jar /app/app.jar

# JVM settings tuned for ~2 GB heap on a t4g.large (8 GiB host).
ENV JAVA_OPTS="-XX:+UseG1GC -XX:MaxRAMPercentage=50 -Djava.security.egd=file:/dev/./urandom"
ENV SERVER_PORT=8080

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=120s --retries=3 \
  CMD curl -fs http://localhost:8080/actuator/health || exit 1

ENTRYPOINT ["sh", "-c", "exec java $JAVA_OPTS -jar /app/app.jar"]
