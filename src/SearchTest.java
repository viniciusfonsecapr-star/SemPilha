package brisa.controle;
import java.net.*;
import java.security.*;
import java.util.concurrent.*;
import javax.net.ssl.*;

public final class SearchTest extends Main {
 static void localTest(){
  String alias="selftest-"+java.util.UUID.randomUUID();
  ExecutorService service=Executors.newSingleThreadExecutor();
  String stage="key";
  try{
   Tv client=new Tv(alias,"127.0.0.1",null){
    public String chooseServerAlias(String type,Principal[] p,Socket s){return "RSA".equals(type)?id:null;}
    public String chooseEngineServerAlias(String type,Principal[] p,SSLEngine e){return "RSA".equals(type)?id:null;}
    public void checkClientTrusted(java.security.cert.X509Certificate[] c,String alg)throws java.security.cert.CertificateException{checkServerTrusted(c,alg);}
   };
   client.createKey();
   if(!client.tlsCapable())throw new GeneralSecurityException();
   client.pin=Tv.fingerprint(client.getCertificateChain(alias)[0]);
   SSLContext ctx=SSLContext.getInstance("TLS");
   ctx.init(new KeyManager[]{client},new TrustManager[]{client},null);
   stage="handshake";
   try(SSLServerSocket server=(SSLServerSocket)ctx.getServerSocketFactory().createServerSocket(0,1,InetAddress.getByName("127.0.0.1"))){
    server.setNeedClientAuth(true);server.setSoTimeout(8000);
    Future<Boolean> result=service.submit(()->{
     try(SSLSocket peer=(SSLSocket)server.accept()){
      peer.setSoTimeout(8000);peer.startHandshake();
      return peer.getSession().getPeerCertificates().length>0;
     }
    });
    try(SSLSocket socket=client.open(server.getLocalPort())){
     if(!result.get(9,TimeUnit.SECONDS))throw new GeneralSecurityException();
     android.util.Log.i("BrisaLocal","OK mTLS "+socket.getSession().getProtocol());
    }
   }
  }catch(Exception e){android.util.Log.e("BrisaLocal",stage+" "+e.getClass().getSimpleName());}
  finally{service.shutdownNow();try{Tv.store().deleteEntry(alias);}catch(Exception ignored){}}
 }
}
