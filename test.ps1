Set-Location $PSScriptRoot
$ErrorActionPreference="Stop"
New-Item -Force -ItemType Directory build/tests | Out-Null
. ./deps.ps1
if (!(Test-Path build/protobuf.jar)){
 Get-BrisaArtifact com/google/protobuf/protobuf-javalite/4.32.1/protobuf-javalite-4.32.1.jar 55B046D3213F1046A2172E28E32A2BC72BBD49AEBC66A4E44B99DB9FFF6DEF8E
 Copy-Item build/protobuf-javalite-4.32.1.jar build/protobuf.jar
}
if ((Get-FileHash build/protobuf.jar).Hash -ne '55B046D3213F1046A2172E28E32A2BC72BBD49AEBC66A4E44B99DB9FFF6DEF8E'){throw 'protobuf'}
Get-BrisaArtifact org/json/json/20250517/json-20250517.jar 3EA61B2A06E31EDF1C91134FE9106B0EBB16628BE169F3DB75BC7A2B06B45796
$cp="build/protobuf.jar;build/json-20250517.jar;build/tests"
javac -encoding UTF-8 -cp $cp -d build/tests src/Channel.java src/Monetization.java src/Wire.java src/Lg.java src/Samsung.java src/Ssdp.java src/PjLink.java src/Roku.java Test.java Integrations.java
if ($LASTEXITCODE){throw "Falha ao compilar testes"}
foreach($test in 'Test','Integrations'){
 java -cp $cp "brisa.controle.$test"
 if($LASTEXITCODE){throw "Falha nos testes"}
}
node gestures.cjs
if($LASTEXITCODE){throw "Falha nos gestos"}
