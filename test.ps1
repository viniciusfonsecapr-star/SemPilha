Set-Location $PSScriptRoot
javac -encoding UTF-8 -cp build/protobuf.jar -d build/tests src/Wire.java Test.java
if ($LASTEXITCODE){throw "Falha ao compilar testes"}
java -cp "build/protobuf.jar;build/tests" brisa.controle.Test
if ($LASTEXITCODE){throw "Falha nos testes"}
