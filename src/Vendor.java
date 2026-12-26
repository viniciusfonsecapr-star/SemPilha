package brisa.controle;
import javax.net.ssl.*;
import java.net.*;
import java.security.MessageDigest;
import java.security.cert.*;
import java.util.concurrent.*;
import java.util.*;
import org.json.*;
import org.java_websocket.client.WebSocketClient;
import org.java_websocket.handshake.ServerHandshake;
import android.app.AlertDialog;

final class Vendor {
 final Main app;
 final String id,ip;
 final boolean samsung;
 volatile boolean closed,ready;
 volatile String pin,candidate,credential;
 volatile Channel main,pointer;
 int sequence;
 AlertDialog prompt;
 final ScheduledExecutorService pool=Executors.newScheduledThreadPool(2);
 Vendor(Main a,String profile,String address,boolean isSamsung){
  app=a;id=profile;ip=address;samsung=isSamsung;pin=a.get(id,"/peer");credential=a.get(id,"/credential");
 }
 void ui(Runnable action){app.runOnUiThread(()->{if(!closed&&app.vendor==this)action.run();});}
 void status(String text){ui(()->app.status.setText(text));}
 void fail(String text){ui(()->{app.status.setText(text);close();});}
 void close(){
  closed=true;ready=false;
  if(prompt!=null)prompt.dismiss();
  if(main!=null)main.close();if(pointer!=null)pointer.close();
  pool.shutdownNow();
 }
 void start(){
  if(!Wire.local(ip)){fail("Endereço local inválido.");return;}
  pool.schedule(()->{if(!ready)fail("Tempo esgotado. Verifique a autorização na TV.");},75,TimeUnit.SECONDS);
  pool.execute(()->{
   try{
    credential=TokenStore.read(id,credential);
    if(!credential.isEmpty()&&pin.isEmpty())throw new SecurityException();
    connect(false,"/");
   }catch(Exception e){fail("Não foi possível abrir a credencial deste perfil.");}
  });
 }
 static String fingerprint(X509Certificate cert)throws Exception{
  byte[] raw=MessageDigest.getInstance("SHA-256").digest(cert.getPublicKey().getEncoded());
  StringBuilder b=new StringBuilder();
  for(byte n:raw)b.append(String.format(Locale.ROOT,"%02X",n&255));
  return b.toString();
 }
 X509TrustManager verifier(){
  return new X509TrustManager(){
   public void checkServerTrusted(X509Certificate[] chain,String alg)throws CertificateException{
    if(chain.length==0)throw new CertificateException();
    try{candidate=fingerprint(chain[0]);}catch(Exception e){throw new CertificateException();}
    if(!candidate.equals(pin))throw new CertificateException();
   }
   public void checkClientTrusted(X509Certificate[] chain,String alg)throws CertificateException{throw new CertificateException();}
   public X509Certificate[] getAcceptedIssuers(){return new X509Certificate[0];}
  };
 }
 void confirm(String firstKey){
  ui(()->prompt=new AlertDialog.Builder(app).setTitle("Confiar nesta TV?")
   .setMessage("Confira o IP na sua TV e use apenas uma rede confiável. A identidade inicial não foi verificada. Autorize o Brisa também na TV.\n\n"+ip+"\nChave SHA-256\n"+firstKey)
   .setNegativeButton("Cancelar",(d,w)->app.home()).setOnCancelListener(d->app.home())
   .setPositiveButton("Continuar",(d,w)->{if(!closed){pin=firstKey;pool.execute(()->connect(false,"/"));}}).show());
 }
 void connect(boolean auxiliary,String path){
  if(closed)return;
  int port=samsung?8002:3001;
  SSLSocket tls=null;
  try{
   SSLContext ctx=SSLContext.getInstance("TLS");ctx.init(null,new TrustManager[]{verifier()},null);
   tls=(SSLSocket)ctx.getSocketFactory().createSocket();
   tls.connect(new InetSocketAddress(ip,port),6000);tls.setSoTimeout(10000);tls.startHandshake();
   if(closed||pin.isEmpty()||!pin.equals(fingerprint((X509Certificate)tls.getSession().getPeerCertificates()[0])))throw new CertificateException();
   tls.setSoTimeout(0);
   Channel ws=new Channel(new URI("wss://"+ip+":"+port+(samsung?Samsung.path(credential):path)),auxiliary);
   ws.setSocket(tls);
   if(auxiliary)pointer=ws;else main=ws;
   if(closed)return;
   ws.connect();tls=null;
  }catch(Exception ex){
   if(closed)return;
   if(pin.isEmpty()&&candidate!=null&&!auxiliary)confirm(candidate);
   else if(auxiliary)status("Navegação indisponível. Teste o volume.");
   else if(candidate!=null&&!candidate.equals(pin))fail("Identidade diferente. Confira o IP e o perfil.");
   else fail("Sem conexão segura na porta "+port+". Confira a TV e o acesso remoto.");
  }finally{if(tls!=null)try{tls.close();}catch(Exception ignored){}}
 }
 void accept(String token)throws Exception{
  if(ready||closed)return;
  if(token.length()>2048)throw new SecurityException();
  String encrypted=TokenStore.save(id,token);
  ready=true;
  ui(()->{
   app.prefs.edit().putString(id+"/peer",pin).putString(id+"/credential",encrypted).apply();
   app.status.setText(samsung?"Samsung · Autorizado":"LG · Autorizado · Iniciando navegação");
  });
 }
 class Channel extends WebSocketClient {
  final boolean aux;
  Channel(URI target,boolean aux){super(target);this.aux=aux;}
  public void onOpen(ServerHandshake h){
   if(closed){close();return;}
   if(aux){status("LG · Controle conectado");return;}
   status("Autorize o Brisa na TV, se solicitado.");
   try{if(!samsung)send(Lg.register(credential));}catch(Exception e){fail("Falha ao solicitar autorização LG.");}
  }
  public void onMessage(String data){
   if(closed||aux)return;
   try{
    JSONObject m=new JSONObject(data);
    if(samsung){
     String token=Samsung.authorized(m);
     if(token!=null)accept(token.isEmpty()?credential:token);
     return;
    }
    String kind=m.optString("type"),request=m.optString("id");
    if(kind.equals("error")){
     if(!ready)fail("LG recusou a autorização. Confira a permissão na TV.");
     else status("LG · Operação indisponível ou recusada.");return;
    }
    if(kind.equals("registered")&&!ready){
     String key=m.getJSONObject("payload").getString("client-key");
     if(key.isEmpty()||key.length()>2048)throw new SecurityException();
     accept(key);send(Lg.request("pointer",0));
    }else if(ready&&kind.equals("response")&&request.equals("pointer")&&pointer==null){
     String path=Lg.pointer(ip,m.getJSONObject("payload").getString("socketPath"));
     pool.execute(()->Vendor.this.connect(true,path));
    }
   }catch(Exception e){if(ready)status("Resposta incompatível. Teste o volume.");else fail("Autorização recusada ou incompatível.");}
  }
  public void onClose(int code,String reason,boolean remote){
   if(aux)status("LG · Navegação encerrada. Teste o volume.");
   else fail("TV desconectada. Verifique a autorização e tente novamente.");
  }
  public void onError(Exception e){
   if(aux)status("LG · Navegação indisponível.");else fail("Falha no canal seguro da TV.");
  }
 }
 void press(int i){
  if(!ready||closed){app.toast("Sem autorização ativa.");return;}
  try{
   if(samsung)main.send(Samsung.key(i));
   else if(i>=7)main.send(Lg.request("vol"+(++sequence),i));
   else if(pointer!=null&&pointer.isOpen())pointer.send(Lg.button(i));
   else app.toast("Navegação LG indisponível.");
  }catch(Exception e){app.toast("Falha ao enviar tecla.");}
 }
}

