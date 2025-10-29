@echo off
REM ============================================================================
REM LadybirdGraf - Complete Application Startup
REM Launches: Firebase Emulators + Genkit Dev + Next.js Dev
REM ============================================================================

setlocal enabledelayedexpansion

echo.
echo ============================================================================
echo  LADYBIRDGRAF - COMPLETE APPLICATION STARTUP
echo ============================================================================
echo.

REM Sprawdź Javę
echo [1/4] Checking Java installation...
java -version >nul 2>&1
if errorlevel 1 (
    echo ❌ Java is not installed!
    echo.
    echo Run: scripts\setup-java.bat
    pause
    exit /b 1
)
echo ✅ Java found

REM Sprawdź Node modules
echo [2/4] Checking npm dependencies...
if not exist "node_modules" (
    echo Installing npm packages...
    call npm install
    if errorlevel 1 (
        echo ❌ npm install failed!
        pause
        exit /b 1
    )
)
echo ✅ Dependencies ready

REM Sprawdź env files
echo [3/4] Checking environment files...
if not exist ".env" (
    echo ❌ .env file not found!
    pause
    exit /b 1
)
if not exist ".env.local" (
    echo ❌ .env.local file not found!
    pause
    exit /b 1
)
echo ✅ Environment files ready

REM Uruchom serwisy
echo [4/4] Starting services...
echo.
echo ============================================================================
echo  STARTING SERVICES (3 terminals will open)
echo ============================================================================
echo.

REM Terminal 1: Firebase Emulators
echo Starting Firebase Emulators on port 8080...
start "Firebase Emulators" cmd /k "title Firebase Emulators && npm run emulators"
timeout /t 3 /nobreak

REM Terminal 2: Genkit Dev Server
echo Starting Genkit Dev on port 4000...
start "Genkit Dev Server" cmd /k "title Genkit Dev Server && npm run genkit:dev"
timeout /t 3 /nobreak

REM Terminal 3: Next.js Dev Server
echo Starting Next.js on port 9002...
start "Next.js Dev Server" cmd /k "title Next.js Dev Server && npm run dev"

echo.
echo ============================================================================
echo  ALL SERVICES STARTING
echo ============================================================================
echo.
echo Waiting for services to be ready (30 seconds)...
echo.

timeout /t 5 /nobreak

:wait_loop
REM Sprawdź czy Firebase jest gotowe
powershell -Command "try { $null = Invoke-WebRequest http://localhost:8080 -TimeoutSec 2; exit 0 } catch { exit 1 }"
set FIREBASE_OK=!errorlevel!

REM Sprawdź czy Genkit jest gotowe
powershell -Command "try { $null = Invoke-WebRequest http://localhost:4000 -TimeoutSec 2; exit 0 } catch { exit 1 }"
set GENKIT_OK=!errorlevel!

REM Sprawdź czy Next.js jest gotowe
powershell -Command "try { $null = Invoke-WebRequest http://localhost:9002 -TimeoutSec 2; exit 0 } catch { exit 1 }"
set NEXTJS_OK=!errorlevel!

if "!FIREBASE_OK!" equ "0" if "!GENKIT_OK!" equ "0" if "!NEXTJS_OK!" equ "0" (
    goto all_ready
)

timeout /t 5 /nobreak
goto wait_loop

:all_ready
echo.
echo ============================================================================
echo  ✅ ALL SERVICES READY
echo ============================================================================
echo.
echo Firebase Emulators:  http://localhost:8080 (Firestore)
echo Firebase Auth:       http://localhost:9099
echo Firebase UI:         http://localhost:4001
echo Genkit Dev Server:   http://localhost:4000
echo Next.js App:         http://localhost:9002
echo.
echo Opening application in browser...
echo.
timeout /t 2 /nobreak

REM Otwórz aplikację w przeglądarce
start "" "http://localhost:9002"

echo ============================================================================
echo  Application is running!
echo.
echo To stop all services:
echo   1. Close each terminal window (Ctrl+C)
echo   2. Or use: npm run services:stop (if configured)
echo.
echo ============================================================================
echo.

pause
