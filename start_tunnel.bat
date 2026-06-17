@echo off
echo Starting localtunnel for Arkoo Leads API...
:loop
call npx localtunnel --port 3002 --subdomain arkoo-leads-api
echo Localtunnel disconnected. Restarting in 3 seconds...
timeout /t 3 /nobreak >nul
goto loop
