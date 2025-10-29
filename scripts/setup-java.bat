@echo off
REM ============================================================================
REM Setup Java for Firebase Emulators - Windows Batch Script
REM ============================================================================
REM Sprawdza czy Java jest zainstalowana
REM Jeśli nie, pokazuje instrukcje instalacji
REM ============================================================================

setlocal enabledelayedexpansion

echo.
echo ============================================================================
echo  FIREBASE EMULATORS - JAVA SETUP HELPER
echo ============================================================================
echo.

REM Sprawdź czy Java jest zainstalowana
java -version >nul 2>&1

if errorlevel 1 (
    echo ❌ JAVA NOT FOUND IN PATH
    echo.
    echo Firebase Emulators require Java 11 or newer.
    echo.
    echo ============================================================================
    echo  SOLUTION: Install Java (Choose one option)
    echo ============================================================================
    echo.
    echo OPTION 1: Amazon Corretto (RECOMMENDED - Free)
    echo   Download: https://corretto.aws/downloads/latest/amazon-corretto-11-x64-windows-jdk.msi
    echo   - Install and Java will be added to PATH automatically
    echo   - After installation, close and reopen terminal
    echo.
    echo OPTION 2: Eclipse Temurin (Free)
    echo   Download: https://adoptium.net/temurin/releases/?version=11
    echo   - Install and check "Add to PATH" option
    echo.
    echo OPTION 3: Oracle JDK (May require license agreement)
    echo   Download: https://www.oracle.com/java/technologies/downloads/#java11-windows
    echo.
    echo ============================================================================
    echo.
    echo After installing Java:
    echo   1. Close this terminal and ALL other terminals
    echo   2. Open a NEW terminal
    echo   3. Run this script again to verify
    echo.
    pause
    exit /b 1
) else (
    for /f "tokens=*" %%i in ('java -version 2^>^&1') do set JAVA_VERSION=%%i
    echo ✅ JAVA FOUND
    echo    !JAVA_VERSION!
    echo.
    echo ============================================================================
    echo  Setup Complete - Ready to Run Emulators
    echo ============================================================================
    echo.
    echo Next steps:
    echo   1. Open 3 terminals
    echo   2. Terminal 1: npm run emulators
    echo   3. Terminal 2: npm run genkit:dev
    echo   4. Terminal 3: npm run dev
    echo.
    echo Or use: npm run services:start (if configured)
    echo.
    exit /b 0
)
