function Get-BrisaArtifact([string]$Path,[string]$Hash){
 $file="build/"+($Path.Split('/')[-1])
 if(!(Test-Path $file)){curl.exe -fsSL "https://repo.maven.apache.org/maven2/$Path" -o $file}
 if((Get-FileHash $file).Hash -ne $Hash){throw "Arquivo inesperado: $file"}
}
$ws="build/Java-WebSocket-1.6.0.jar"
$logapi="build/slf4j-api-2.0.17.jar"
Get-BrisaArtifact org/java-websocket/Java-WebSocket/1.6.0/Java-WebSocket-1.6.0.jar EAE29213E4F16515639C28957200F011B3967FFFCADA1962CF0255D24919C22F
Get-BrisaArtifact org/slf4j/slf4j-api/2.0.17/slf4j-api-2.0.17.jar 7B751D952061954D5ABFED7181C1F645D336091B679891591D63329C622EB832
