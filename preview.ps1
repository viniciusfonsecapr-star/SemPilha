Set-Location $PSScriptRoot
node preview.cjs
if($LASTEXITCODE){throw "Falha na prévia"}
