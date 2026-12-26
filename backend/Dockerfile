# Stage 1: build the jar with the full JDK.
FROM eclipse-temurin:21-jdk-noble AS build
WORKDIR /build
# Dependencies first, so Docker reuses this layer until pom.xml changes.
COPY mvnw pom.xml ./
COPY .mvn .mvn
RUN chmod +x mvnw && ./mvnw -B -q dependency:go-offline
COPY src src
# Tests need Docker for their database, so they run in CI (./mvnw verify), not here.
RUN ./mvnw -B -q package -DskipTests && cp target/spendly-backend-*.jar app.jar

# Stage 2: run it with only the Java runtime, as a user that can't change the system.
FROM eclipse-temurin:21-jre-noble
RUN useradd --system --uid 10001 --no-create-home spendly
WORKDIR /app
COPY --from=build /build/app.jar app.jar
USER spendly
EXPOSE 8080
# Size the Java heap from the container's memory limit, leaving room for everything else.
ENV JAVA_TOOL_OPTIONS="-XX:MaxRAMPercentage=75 -XX:+ExitOnOutOfMemoryError"
ENTRYPOINT ["java", "-jar", "app.jar"]
