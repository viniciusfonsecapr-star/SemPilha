package brisa.controle;
import android.security.keystore.*;
import java.net.*;
import javax.net.ssl.*;
import java.security.*;
import java.security.cert.X509Certificate;
import java.security.interfaces.RSAPublicKey;
import java.util.concurrent.*;
import java.io.*;
import static brisa.controle.Wire.*;

class Tv extends X509ExtendedKeyManager implements X509TrustManager {
 final String id,ip;
 final KeyStore ks;
 volatile String pin;
 volatile SSLSocket socket;
 volatile boolean closed,ready;
 volatile long readyAt=-1;
 volatile String stage="Chave do celular";
 volatile boolean mismatch;
 public String chooseEngineClientAlias(String[] k,Principal[] p,SSLEngine e){return id;}
 final ArrayBlockingQueue<String> codes=new ArrayBlockingQueue<>(1);
 static KeyStore store()throws Exception{
  KeyStore k=KeyStore.getInstance("AndroidKeyStore");k.load(null);return k;
 }
 Tv(String id,String ip,String pin)throws Exception{
  this.id=id;this.ip=ip;this.pin=pin;ks=store();
 }
 public String chooseClientAlias(String[] k,Principal[] p,Socket s){return id;}
 public String chooseServerAlias(String k,Principal[] p,Socket s){return null;}
 public String[] getClientAliases(String k,Principal[] p){return new String[]{id};}
 public String[] getServerAliases(String k,Principal[] p){return null;}
 public PrivateKey getPrivateKey(String a){
  try{return (PrivateKey)ks.getKey(id,null);}catch(Exception e){throw new IllegalStateException(e);}
 }
 public X509Certificate[] getCertificateChain(String a){
  try{return new X509Certificate[]{(X509Certificate)ks.getCertificate(id)};}catch(Exception e){throw new IllegalStateException(e);}
 }
 public X509Certificate[] getAcceptedIssuers(){return new X509Certificate[0];}
 public void checkClientTrusted(X509Certificate[] c,String a)throws java.security.cert.CertificateException{throw new java.security.cert.CertificateException();}
 static String fingerprint(X509Certificate cert){
  return android.util.Base64.encodeToString(cert.getPublicKey().getEncoded(),2);
 }
 public void checkServerTrusted(X509Certificate[] c,String a)throws java.security.cert.CertificateException{
  // First connection is provisional until verification of the displayed code.
  if(c.length==0||!(c[0].getPublicKey() instanceof RSAPublicKey))throw new java.security.cert.CertificateException();
  if(!Wire.matches(pin,fingerprint(c[0]))){mismatch=true;throw new java.security.cert.CertificateException();}
 }
 SSLSocket open(int port)throws Exception{
  SSLContext ctx=SSLContext.getInstance("TLS");
  ctx.init(new KeyManager[]{this},new TrustManager[]{this},null);
  SSLSocket s=(SSLSocket)ctx.getSocketFactory().createSocket();socket=s;
  if(closed)throw new IOException();
  stage="Rede · porta "+port;
  s.connect(new InetSocketAddress(ip,port),6000);s.setSoTimeout(15000);
  stage="TLS · porta "+port;s.startHandshake();return s;
 }
 void createKey()throws Exception{
   KeyPairGenerator g=KeyPairGenerator.getInstance("RSA","AndroidKeyStore");
   g.initialize(new KeyGenParameterSpec.Builder(id,KeyProperties.PURPOSE_SIGN)
    // Conscrypt performs TLS signature encoding before calling the hardware keystore.
    .setKeySize(2048).setDigests(KeyProperties.DIGEST_NONE,"SHA-256","SHA-384","SHA-512")
    .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
    .setSignaturePaddings("PKCS1","PSS").build());g.generateKeyPair();
 }
 void pair(Runnable ask)throws Exception{
  if(pin!=null)throw new IllegalStateException();
  synchronized(Tv.class){
   if(closed)throw new IOException();
   if(!ks.containsAlias(id)||!tlsCapable())createKey();
  }
  stage="Preparação TLS";
  try(SSLSocket s=open(6467)){
   X509Certificate peer=(X509Certificate)s.getSession().getPeerCertificates()[0];
   InputStream in=s.getInputStream();OutputStream out=s.getOutputStream();
   begin(in,out,value->stage=value);stage="Tempo para digitar o código";ask.run();
   String code=codes.poll(90,TimeUnit.SECONDS);
   if(closed||code==null)throw new SocketTimeoutException();
   stage="Verificação do código";
   byte[] proof=secret(code,(RSAPublicKey)ks.getCertificate(id).getPublicKey(),(RSAPublicKey)peer.getPublicKey());
   stage="Confirmação pela TV";
   send(out,pairing(40,msg(1,proof)));expect(in,41);pin=fingerprint(peer);
  }
 }
 boolean tlsCapable()throws Exception{
  KeyFactory factory=KeyFactory.getInstance("RSA","AndroidKeyStore");
  KeyInfo info=factory.getKeySpec(getPrivateKey(id),KeyInfo.class);
  return java.util.Arrays.asList(info.getDigests()).contains(KeyProperties.DIGEST_NONE);
 }
 String failure(Exception e){
  android.util.Log.w("BrisaWifi",stage+" / "+e.getClass().getSimpleName());
  if(mismatch)return "Identidade da TV diferente. Confira o aparelho e o IP antes de continuar.";
  return Wire.error(stage,e);
 }
 final Wire w=new Wire();
 void launch(String link)throws IOException{
  if(!ready||closed)throw new IOException();
  send(socket.getOutputStream(),w.launch(link));
 }
 void control(Runnable onReady)throws Exception{
  stage="Chave do perfil";
  if(!ks.containsAlias(id))throw new IOException();
  if(pin==null)throw new IOException();
  try(SSLSocket s=open(6466)){
   stage="Ativação do controle";
   while(!closed){
    if(w.process(read(s.getInputStream()),s.getOutputStream())){
     stage="Sessão do controle";s.setSoTimeout(65000);
     if(readyAt<0)readyAt=android.os.SystemClock.elapsedRealtime();
     ready=true;onReady.run();
    }
   }
  }
 }
 void press(int k)throws IOException{if(ready&&!closed)send(socket.getOutputStream(),key(k));}
 void typeText(String value)throws IOException{
  if(closed||!ready)throw new IOException();
  w.type(socket.getOutputStream(),value);
 }
 void writeText(String value)throws IOException{
  if(closed||!ready)throw new IOException();
  w.search(socket.getOutputStream(),value);
 }
 void failedWrite(){
  ready=false;
  // Interrupt the reader so its single recovery path takes over.
  try{if(socket!=null)socket.close();}catch(IOException ignored){}
 }
 void close(){closed=true;ready=false;codes.offer("");try{if(socket!=null)socket.close();}catch(Exception ignored){}}
}

