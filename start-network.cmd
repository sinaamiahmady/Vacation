@echo off
rem Start the vacation app so other computers in your network can open it.
rem Same as: start.cmd network  (host 0.0.0.0, port 18080)
call "%~dp0start.cmd" network
