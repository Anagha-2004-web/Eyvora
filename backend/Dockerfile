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
# Render injects PORT; the app reads ${PORT:8080}. Keep the heap inside the
# 512 MB free instance: 300 MB heap + ~96 MB metaspace + thread stacks.
ENV JAVA_OPTS="-Xmx300m -XX:MaxMetaspaceSize=96m -XX:+UseSerialGC"
ENTRYPOINT ["sh", "-c", "java $JAVA_OPTS -jar /app/app.jar"]
