# ---- Build stage ----
FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /app

# Copy the full backend (small project) and build the runnable jar.
COPY . .
RUN mvn -q -B -DskipTests package

# ---- Runtime stage ----
FROM eclipse-temurin:21-jre
WORKDIR /app
RUN groupadd --system eyvora && useradd --system --gid eyvora eyvora
COPY --from=build /app/eyvora-app/target/eyvora-app-1.0.0.jar /app/app.jar

# Uploads are written here (ephemeral on Render free; add a disk to persist).
RUN mkdir -p /app/uploads && chown -R eyvora:eyvora /app
ENV UPLOAD_DIR=/app/uploads

USER eyvora
EXPOSE 8080
# Render injects PORT; the app reads ${PORT:8080}. Keep the whole JVM inside
# the 512 MB free instance. Measured on this app: ~99 MB metaspace after
# startup, so a 96 MB cap aborts requests with OutOfMemoryError: Metaspace.
ENV JAVA_OPTS="-Xmx280m -Xms128m -XX:MetaspaceSize=128m -XX:MaxMetaspaceSize=192m -XX:+UseSerialGC -XX:MaxDirectMemorySize=32m"
ENTRYPOINT ["sh", "-c", "java $JAVA_OPTS -jar /app/app.jar"]
