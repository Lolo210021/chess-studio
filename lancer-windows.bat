@echo off
rem Double-cliquez pour lancer Chess Studio sur http://localhost:4173
cd /d "%~dp0"
where npm >nul 2>&1 || (echo Node.js introuvable : https://nodejs.org & pause & exit /b 1)
if not exist node_modules npm install --no-audit --no-fund
npm run build
start http://localhost:4173
npx vite preview --port 4173 --strictPort
pause
