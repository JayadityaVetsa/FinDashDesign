FROM maven:3.9.11-eclipse-temurin-21 AS build
WORKDIR /src
COPY pom.xml ./
COPY src src
RUN mvn -B -ntp package
FROM eclipse-temurin:21-jre
WORKDIR /app
COPY --from=build /src/target/analytics-1.0.0.jar service.jar
USER 10001
ENTRYPOINT ["java","-jar","service.jar"]
