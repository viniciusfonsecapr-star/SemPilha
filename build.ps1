param([string]$Tools,[string]$Sdk=$env:ANDROID_HOME)
if (!$Tools) {
 if ($Sdk -and (Test-Path "$Sdk/build-tools/34.0.0")) {$Tools="$Sdk/build-tools/34.0.0"}
 else {$Tools="$HOME/android-tools/build-tools/android-14"}
}
$Tools=(Resolve-Path -LiteralPath $Tools -ErrorAction Stop).Path
$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
function Invoke-BuildTool { $exe=$args[0]; $params=$args[1..($args.Length-1)]; & $exe @params
 if ($LASTEXITCODE) {throw "$($args[0]) falhou"} }
New-Item -Force -Type Directory build/classes,build/dex | Out-Null
$jar='build/android-34/android.jar'
if ($Sdk -and (Test-Path "$Sdk/platforms/android-34/android.jar")) {$jar="$Sdk/platforms/android-34/android.jar"}
if (!(Test-Path $jar)) {
 if (!(Test-Path build/platform.zip)) {Invoke-BuildTool curl.exe -fLsS https://dl.google.com/android/repository/platform-34-ext7_r03.zip -o build/platform.zip}
 if ((Get-FileHash build/platform.zip).Hash -ne '16FDB74C55E59AE3EF52DEF135AEC713508467BD56D7DABCD8C9BE31FA8B20F3') {throw 'Arquivo da plataforma diferente da versão testada'}
 Invoke-BuildTool tar -xf build/platform.zip -C build android-34/android.jar
}
Invoke-BuildTool "$Tools/aapt2.exe" compile --dir res -o build/res.zip
Invoke-BuildTool "$Tools/aapt2.exe" link -A assets -I $jar --manifest AndroidManifest.xml -o build/base.apk build/res.zip
if (!(Test-Path build/protobuf.jar)){Invoke-BuildTool curl.exe -fLsS https://repo.maven.apache.org/maven2/com/google/protobuf/protobuf-javalite/4.32.1/protobuf-javalite-4.32.1.jar -o build/protobuf.jar}
if ((Get-FileHash build/protobuf.jar).Hash -ne "55B046D3213F1046A2172E28E32A2BC72BBD49AEBC66A4E44B99DB9FFF6DEF8E"){throw "protobuf"}
$compiler=(Get-ChildItem "C:/Program Files/Eclipse Adoptium/jdk-17*/bin/javac.exe" -ErrorAction SilentlyContinue | Select-Object -First 1).FullName
if (!$compiler){$compiler="javac"}
. ./deps.ps1
$sources=(Get-ChildItem src/*.java).FullName
Invoke-BuildTool $compiler -encoding UTF-8 --release 8 -classpath "$jar;build/protobuf.jar;$ws;$logapi" -d build/classes @sources
Invoke-BuildTool jar cf build/code.jar -C build/classes .
if(!(Test-Path build/r8.jar)){Invoke-BuildTool curl.exe -fsSL https://dl.google.com/dl/android/maven2/com/android/tools/r8/8.9.35/r8-8.9.35.jar -o build/r8.jar}
if((Get-FileHash build/r8.jar).Hash -ne "204B2FC2B0F4E888DC0EF748B58090DEF1BF4185068D36ABBB94841DBC7107A8"){throw "D8"}
Invoke-BuildTool java "-XX:ActiveProcessorCount=3" -Xmx768m -cp build/r8.jar com.android.tools.r8.D8 --min-api 28 --lib $jar --output build/dex build/code.jar build/protobuf.jar $ws $logapi
Invoke-BuildTool jar uf build/base.apk -C build/dex classes.dex LICENSE-websocket LICENSE-slf4j LICENSE-IRDB LICENSE-protobuf LICENSE-androidtvremote2
Invoke-BuildTool "$Tools/zipalign.exe" -f 4 build/base.apk build/aligned.apk
if (!(Test-Path build/debug.jks)) {Invoke-BuildTool keytool -genkeypair -keystore build/debug.jks -storepass android -keypass android -alias debug -keyalg RSA -validity 3650 -dname 'CN=Brisa Debug'}
Invoke-BuildTool java -jar "$Tools/lib/apksigner.jar" sign --ks build/debug.jks --ks-pass pass:android --out BrisaControle-0.6-teste.apk build/aligned.apk
Invoke-BuildTool java -jar "$Tools/lib/apksigner.jar" verify --verbose BrisaControle-0.6-teste.apk








