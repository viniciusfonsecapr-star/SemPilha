param([string]$Tools,[string]$Sdk="C:\Users\pc\AppData\Local\Packages\Claude_pzs8sxrjxfjjc\LocalCache\Local\Android\Sdk")
$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot

$jdk17=(Get-ChildItem "C:/Program Files/Eclipse Adoptium/jdk-17*" -ErrorAction SilentlyContinue | Select-Object -First 1).FullName
if ($jdk17) {
 $env:JAVA_HOME=$jdk17
 $env:PATH="$jdk17\bin;$env:PATH"
}
if ($Sdk -and (Test-Path $Sdk)) {
 $env:ANDROID_HOME=$Sdk
 $env:ANDROID_SDK_ROOT=$Sdk
} elseif ($env:ANDROID_HOME -and (Test-Path "$env:ANDROID_HOME/build-tools")) {
 $Sdk=$env:ANDROID_HOME
} else {
 throw "SDK Android não encontrado em $Sdk"
}

if (!$Tools) {
 foreach ($ver in @("36.0.0","37.0.0","34.0.0")) {
  if (Test-Path "$Sdk/build-tools/$ver") { $Tools="$Sdk/build-tools/$ver"; break }
 }
 if (!$Tools) {
  $Tools=(Get-ChildItem "$Sdk/build-tools" -Directory -ErrorAction Stop | Sort-Object Name -Descending | Select-Object -First 1).FullName
 }
}
$Tools=(Resolve-Path -LiteralPath $Tools -ErrorAction Stop).Path

function Invoke-BuildTool {
 $exe=$args[0]; $params=$args[1..($args.Length-1)]
 & $exe @params
 if ($LASTEXITCODE) { throw "$($args[0]) falhou (exit $LASTEXITCODE)" }
}

New-Item -Force -ItemType Directory build | Out-Null
if (!(Test-Path build/debug.jks)) {
 Invoke-BuildTool keytool -genkeypair -keystore build/debug.jks -storepass android -keypass android -alias debug -keyalg RSA -validity 3650 -dname 'CN=Brisa Debug'
}

Invoke-BuildTool .\gradlew.bat assembleRelease --no-daemon

$apkOut=Get-ChildItem "build/gradle-out/outputs/apk/release/*.apk" -ErrorAction Stop | Select-Object -First 1
if (!$apkOut) { throw "APK release não encontrado em build/gradle-out/outputs/apk/release/" }

$zipalign=Join-Path $Tools "zipalign.exe"
$apksigner=Join-Path $Tools "lib\apksigner.jar"
if (!(Test-Path $apksigner)) {
 $apksigner=(Get-ChildItem "$Sdk/build-tools" -Filter apksigner.jar -Recurse -ErrorAction Stop | Sort-Object FullName -Descending | Select-Object -First 1).FullName
}
if (Test-Path $zipalign) {
 Invoke-BuildTool $zipalign -f -p 4 $apkOut.FullName "build/aligned.apk"
} else {
 Copy-Item -Force $apkOut.FullName "build/aligned.apk"
}
Invoke-BuildTool java -jar $apksigner sign --v1-signing-enabled true --v2-signing-enabled true --v3-signing-enabled true --ks build/debug.jks --ks-pass pass:android --out BrisaControle-10.apk build/aligned.apk
Invoke-BuildTool java -jar $apksigner verify --verbose --print-certs BrisaControle-10.apk
