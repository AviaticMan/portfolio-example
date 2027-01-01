@echo off
setlocal

 echo ========================================
 echo      EXAMPLE PORTFOLIO UPLOAD
 echo ========================================
 echo.

 echo [1/3] Generating missing previews...
 node generate-previews.js

 if errorlevel 1 (
     echo.
     echo ERROR: Preview generation failed.
     pause
     exit /b 1
 )

 echo.
 echo [2/3] Syncing originals to R2 (including deletions)...
 rclone sync "%CD%\assets" "r2:example-portfolio/assets" --exclude ".previews/**"

 if errorlevel 1 (
     echo.
     echo ERROR: Original photo sync failed.
     pause
     exit /b 1
 )

 echo.
 echo [3/3] Syncing previews to R2 (including deletions)...
 rclone sync "%CD%\assets\.previews" "r2:example-portfolio/assets/.previews"

 if errorlevel 1 (
     echo.
     echo ERROR: Preview sync failed.
     pause
     exit /b 1
 )

 echo.
 echo ========================================
 echo             UPLOAD COMPLETE
 echo ========================================
 echo.

 pause
