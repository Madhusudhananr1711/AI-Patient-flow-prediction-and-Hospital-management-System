@echo off
echo ========================================
echo  MediFlow AI — Backend Startup (Java 24)
echo ========================================

REM Verify Java version
java -version 2>&1 | findstr "24"
if %errorlevel%==0 (
    echo Java 24 detected OK
    goto start
)

REM Try to find Java 24
for /d %%i in ("C:\Program Files\Java\jdk-24*") do set JAVA_HOME=%%i
for /d %%i in ("C:\Program Files\Eclipse Adoptium\jdk-24*") do set JAVA_HOME=%%i
for /d %%i in ("C:\Program Files\Microsoft\jdk-24*") do set JAVA_HOME=%%i

if defined JAVA_HOME (
    set PATH=%JAVA_HOME%\bin;%PATH%
    echo Using Java at: %JAVA_HOME%
)

:start
echo.
echo Starting Spring Boot (Java 24 + Spring Boot 3.3.5)...
cd /d %~dp0backend
mvn clean spring-boot:run -Dmaven.compiler.release=24

pause
