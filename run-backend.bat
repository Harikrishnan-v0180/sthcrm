@echo off
set "JAVA_HOME=C:\Users\Harikrishnan V\.gemini\antigravity-ide\tools\jdk-23.0.2+7"
set "PATH=%JAVA_HOME%\bin;C:\Users\Harikrishnan V\.gemini\antigravity-ide\tools\apache-maven-3.9.16\bin;%PATH%"
cd /d "C:\Users\Harikrishnan V\Desktop\sthcrm\backend"
mvn spring-boot:run
