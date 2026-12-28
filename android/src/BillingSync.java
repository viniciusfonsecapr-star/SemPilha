package brisa.controle;

import android.content.Intent;
import android.net.Uri;
import java.io.BufferedReader;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.atomic.AtomicBoolean;
import org.json.JSONObject;

/**
 * Sincronização de assinatura SemPilha Premium via deep link (`sempilha://premium`)
 * e renovação automática silenciosa de tokens `SP1` próximos da expiração.
 */
final class BillingSync {
 private static final int TIMEOUT_MS=8000;
 private static final AtomicBoolean REFRESHING=new AtomicBoolean(false);
 private static final AtomicBoolean REDEEMING=new AtomicBoolean(false);

 private BillingSync(){}

 private static long effectiveNow(Main a){
  long now=System.currentTimeMillis();
  long maxSeen=a.prefs.getLong("monetization/maxSeen",0L);
  return Math.max(now,maxSeen);
 }

 private static void saveTokenAndRefreshUi(Main a,String token,boolean notify){
  a.prefs.edit().putString("monetization/token",token).putString("monetization/qa","auto").apply();
  if(notify)a.toast("SemPilha Premium ativado!");
  if(a.foreground){
   if(a.hub!=null)a.showHub(a.hub.view);
   else if(a.panel!=null)a.panel.refresh();
  }
 }

 private static void clearTokenAndRefreshUi(Main a){
  a.prefs.edit().remove("monetization/token").apply();
  if(a.foreground){
   a.toast("Sua assinatura SemPilha Premium expirou.");
   if(a.hub!=null)a.showHub(a.hub.view);
   else if(a.panel!=null)a.panel.refresh();
  }
 }

 static void handleIntent(Main a,Intent intent){
  if(a==null||intent==null)return;
  Uri data=intent.getData();
  if(data==null)return;
  if(!"sempilha".equalsIgnoreCase(data.getScheme())||!"premium".equalsIgnoreCase(data.getHost()))return;
  String token=data.getQueryParameter("token");
  String sessionId=data.getQueryParameter("session_id");
  intent.setData(null);
  if(token!=null&&!token.trim().isEmpty()){
   String clean=token.trim();
   if(Monetization.verifyToken(clean,effectiveNow(a))){
    saveTokenAndRefreshUi(a,clean,true);
   }else{
    a.toast("Código de licença inválido ou expirado.");
   }
   return;
  }
  if(sessionId!=null&&!sessionId.trim().isEmpty()){
   String cleanSession=sessionId.trim();
   if(cleanSession.startsWith("cs_")&&cleanSession.length()<=128){
    redeemSession(a,cleanSession);
   }
  }
 }

 private static void redeemSession(Main a,String sessionId){
  if(!REDEEMING.compareAndSet(false,true))return;
  a.toast("Confirmando assinatura SemPilha Premium…");
  new Thread(()->{
   try{
    String encoded=URLEncoder.encode(sessionId,"UTF-8");
    String endpoint=Monetization.VERIFY_BASE_URL+"/token?session_id="+encoded;
    for(int attempt=0;attempt<8;attempt++){
     HttpResult res=httpGet(endpoint);
     if(res.code==200&&res.body!=null){
      JSONObject json=new JSONObject(res.body);
      if(json.optBoolean("active",false)){
       String tok=json.optString("token","").trim();
       if(Monetization.verifyToken(tok,effectiveNow(a))){
        a.runOnUiThread(()->saveTokenAndRefreshUi(a,tok,true));
        return;
       }
      }
     }else if(res.code==403||res.code==404){
      a.runOnUiThread(()->a.toast("Assinatura não encontrada ou inativa."));
      return;
     }
     if(attempt<7)Thread.sleep(2000L);
    }
    a.runOnUiThread(()->a.toast("Pagamento em processamento. Reabra o app em instantes."));
   }catch(Exception ignored){
    // Falha de rede silenciosa: usuário pode tentar novamente ou colar SP1.
   }finally{
    REDEEMING.set(false);
   }
  }).start();
 }

 static void refreshIfNeeded(Main a){
  if(a==null||a.prefs==null)return;
  String tok=a.prefs.getString("monetization/token","").trim();
  if(tok.isEmpty())return;
  if(!Monetization.shouldRefresh(tok,effectiveNow(a),Monetization.PUBLIC_KEY_SPKI_B64))return;
  if(!REFRESHING.compareAndSet(false,true))return;
  new Thread(()->{
   try{
    String payload=new JSONObject().put("token",tok).toString();
    HttpResult res=httpPostJson(Monetization.VERIFY_BASE_URL+"/refresh",payload);
    if(res.code==200&&res.body!=null){
     JSONObject json=new JSONObject(res.body);
     if(json.optBoolean("active",false)){
      String next=json.optString("token","").trim();
      if(Monetization.verifyToken(next,effectiveNow(a))){
       a.runOnUiThread(()->saveTokenAndRefreshUi(a,next,false));
      }
     }
    }else if(res.code==403||res.code==404){
     a.runOnUiThread(()->clearTokenAndRefreshUi(a));
    }
   }catch(Exception ignored){
    // Erro de rede: mantém o token atual silenciosamente.
   }finally{
    REFRESHING.set(false);
   }
  }).start();
 }

 private static final class HttpResult {
  final int code;
  final String body;
  HttpResult(int code,String body){this.code=code;this.body=body;}
 }

 private static String readBody(HttpURLConnection conn)throws Exception{
  InputStream stream=conn.getResponseCode()>=400?conn.getErrorStream():conn.getInputStream();
  if(stream==null)return "";
  StringBuilder sb=new StringBuilder();
  try(BufferedReader in=new BufferedReader(new InputStreamReader(stream,StandardCharsets.UTF_8))){
   String line;
   while((line=in.readLine())!=null&&sb.length()<16384)sb.append(line).append('\n');
  }
  return sb.length()>16384?sb.substring(0,16384):sb.toString();
 }

 private static HttpResult httpGet(String url)throws Exception{
  HttpURLConnection conn=(HttpURLConnection)new URL(url).openConnection();
  try{
   conn.setRequestMethod("GET");
   conn.setConnectTimeout(TIMEOUT_MS);
   conn.setReadTimeout(TIMEOUT_MS);
   conn.setRequestProperty("Accept","application/json");
   return new HttpResult(conn.getResponseCode(),readBody(conn));
  }finally{
   conn.disconnect();
  }
 }

 private static HttpResult httpPostJson(String url,String jsonBody)throws Exception{
  HttpURLConnection conn=(HttpURLConnection)new URL(url).openConnection();
  try{
   conn.setRequestMethod("POST");
   conn.setDoOutput(true);
   conn.setConnectTimeout(TIMEOUT_MS);
   conn.setReadTimeout(TIMEOUT_MS);
   conn.setRequestProperty("Content-Type","application/json; charset=UTF-8");
   conn.setRequestProperty("Accept","application/json");
   byte[] bytes=jsonBody.getBytes(StandardCharsets.UTF_8);
   conn.setFixedLengthStreamingMode(bytes.length);
   try(OutputStream out=conn.getOutputStream()){
    out.write(bytes);
   }
   return new HttpResult(conn.getResponseCode(),readBody(conn));
  }finally{
   conn.disconnect();
  }
 }
}
