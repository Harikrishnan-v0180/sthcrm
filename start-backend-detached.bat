@echo off
set JAVA_HOME=C:\Users\Harikrishnan V\.gemini\antigravity-ide\tools\jdk-23.0.2+7
set PATH=%JAVA_HOME%\bin;%PATH%
set MAVEN_OPTS=-Xms256m -Xmx1024m
cd /d "C:\Users\Harikrishnan V\Desktop\sthcrm\backend"
"C:\Users\Harikrishnan V\.gemini\antigravity-ide\tools\apache-maven-3.9.16\bin\mvn.cmd" spring-boot:run >> "C:\Users\Harikrishnan V\Desktop\sthcrm\backend-run.log" 2>&1
