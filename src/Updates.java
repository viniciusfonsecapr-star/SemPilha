package brisa.controle;
import java.io.*;
import java.net.URL;
import javax.net.ssl.HttpsURLConnection;
import android.content.Intent;
import android.app.AlertDialog;
import android.net.Uri;
final class Updates {
 final Main a;
 boolean busy;
 Updates(Main a){this.a=a;}
 int version(){
  try{return a.getPackageManager().getPackageInfo(a.getPackageName(),0).versionCode;}
  catch(Exception e){return Integer.MAX_VALUE;}
 }
 void open(String url){
  try{a.startActivity(new Intent(Intent.ACTION_VIEW,Uri.parse(url)));}
  catch(Exception ex){a.toast("Instale um navegador para abrir o download.");}
 }
 static Channel load()throws Exception{
  HttpsURLConnection h=(HttpsURLConnection)new URL(Channel.API).openConnection();
  h.setInstanceFollowRedirects(false);h.setConnectTimeout(5500);h.setReadTimeout(6000);
  h.setRequestProperty("User-Agent","BrisaControle-Android");
  try(InputStream in=h.getInputStream()){
   if(h.getResponseCode()!=200)throw new IOException();
   ByteArrayOutputStream data=new ByteArrayOutputStream();
   byte[] buf=new byte[4096];
   for(int n;(n=in.read(buf))!=-1;){
    if(data.size()+n>262144)throw new IOException();
    data.write(buf,0,n);
   }
   return Channel.parse(data.toString("UTF-8"));
  }finally{h.disconnect();}
 }
 void check(boolean manual){
  long age=System.currentTimeMillis()-a.prefs.getLong("checked",0);
  if(!manual&&(!a.prefs.getBoolean("updates",true)||(age>=0&&age<21600000)))return;
  if(busy){if(manual)a.toast("Consulta em andamento.");return;}
  busy=true;
  if(manual)a.toast("Verificando atualizações…");
  new Thread(()->{
   Channel latest=null;
   try{latest=load();}catch(Exception ignored){}
   Channel c=latest;
   a.runOnUiThread(()->{
    busy=false;
    if(!a.foreground||a.isFinishing()||a.isDestroyed())return;
    if(c==null){if(manual)a.toast("Não foi possível consultar o GitHub. Tente novamente.");return;}
    if(!manual&&!a.prefs.getBoolean("updates",true))return;
    if(c.code<=version()){
     a.prefs.edit().putLong("checked",System.currentTimeMillis()).apply();
     if(manual)a.toast("Você já tem a versão mais recente.");return;
    }
    if(!manual&&(!a.hasWindowFocus()||a.keyboardDialog!=null||a.codeDialog!=null))return;
    a.prefs.edit().putLong("checked",System.currentTimeMillis()).apply();
    new AlertDialog.Builder(a).setTitle("Brisa "+c.tag+" disponível")
      .setMessage("Baixe o APK oficial e abra o arquivo para confirmar a atualização no Android. Não desinstale a versão atual.")
      .setNegativeButton("Depois",null).setNeutralButton("Novidades",(d,w)->open(Channel.SITE+"tag/"+c.tag))
      .setPositiveButton("Baixar",(d,w)->open(c.url)).show();
   });
  },"BrisaUpdates").start();
 }
}
