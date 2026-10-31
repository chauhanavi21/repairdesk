#!/usr/bin/env sh
set -eu
cd "$(dirname "$0")/.."
export MAVEN_USER_HOME="$PWD/.tools/maven"
sh ./mvnw "-Dmaven.repo.local=$PWD/.m2" -B -ntp -DskipTests package
exec java -jar target/repairdesk-1.0.0.jar "--server.port=${PORT:-8090}" --debug=false
