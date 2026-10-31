FROM maven:3.9.9-eclipse-temurin-21 AS build
WORKDIR /build
COPY pom.xml .
RUN mvn -B -ntp dependency:go-offline
COPY src ./src
RUN mvn -B -ntp verify

FROM eclipse-temurin:21-jre-jammy
RUN groupadd --system repairdesk && useradd --system --gid repairdesk --create-home repairdesk
WORKDIR /app
COPY --from=build --chown=repairdesk:repairdesk /build/target/repairdesk-1.0.0.jar app.jar
RUN mkdir data && chown repairdesk:repairdesk data
USER repairdesk
ENV SERVER_ADDRESS=0.0.0.0
EXPOSE 8090
ENTRYPOINT ["java", "-XX:MaxRAMPercentage=75.0", "-jar", "/app/app.jar"]
