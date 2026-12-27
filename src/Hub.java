package brisa.controle;
import android.webkit.*;
import java.util.*;
import java.io.*;
import org.json.*;

final class Hub {
 final Main a;
 final String view;
 final WebView web;
 final List<String> ids=new ArrayList<>();
 Hub(Main host,String screen)throws Exception{
  a=host;view=screen;
  JSONArray rows=new JSONArray();
  if(view.equals("home"))for(String key:new TreeSet<>(a.prefs.getAll().keySet())){
   if(!key.endsWith("/name"))continue;
   String id=key.split("/")[0],type=a.get(id,"/type");
   ids.add(id);
   rows.put(new JSONArray().put(a.get(id,"/name")).put(Main.WIFI.equals(type)?"Android TV · Wi-Fi":type).put(a.projector(id)));
  }
  JSONObject prefs=new JSONObject();
  for(String k:new String[]{"touch","repeat","restoreIR","updates"})prefs.put(k,a.prefs.getBoolean(k,!k.equals("touch")));
  String args=new JSONArray().put(view).put(rows).put(prefs).toString();
  StringBuilder html=new StringBuilder();
  try(BufferedReader in=new BufferedReader(new InputStreamReader(a.getAssets().open("hub.html"),"UTF-8"))){
   for(String s;(s=in.readLine())!=null;)html.append(s).append('\n');
  }
  web=new WebView(a);web.setBackgroundColor(0xff021119);
  WebSettings c=web.getSettings();c.setAllowFileAccess(false);c.setAllowContentAccess(false);
  c.setBlockNetworkLoads(true);c.setJavaScriptEnabled(true);
  web.setWebViewClient(new WebViewClient(){
   public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest r){return true;}
   public boolean shouldOverrideUrlLoading(WebView v,String url){return true;}
   public void onPageFinished(WebView v,String url){
    if(a.hub==Hub.this)v.evaluateJavascript("render.apply(null,"+args+")",null);
   }
  });
  web.addJavascriptInterface(this,"Hub");
  a.setContentView(web);
  web.loadDataWithBaseURL(null,html.toString(),"text/html","UTF-8",null);
 }
 void close(){
  web.removeJavascriptInterface("Hub");
  if(web.getParent() instanceof android.view.ViewGroup)((android.view.ViewGroup)web.getParent()).removeView(web);
  web.destroy();
 }
 @JavascriptInterface public void act(String id){
  if(id==null)return;
  a.runOnUiThread(()->{
   if(a.hub!=this||!a.foreground||!a.hasWindowFocus())return;
   if(id.equals("home")){a.home();return;}
   if(view.equals("home")){
    switch(id){
     case "tv":a.connections.choose(false);return;
     case "projector":a.connections.choose(true);return;
     case "settings":a.settings();return;
     case "demo":a.remote("demo");return;
     case "manage":a.listProfiles();return;
    }
    for(int i=0;i<ids.size();i++){
     String p=ids.get(i),t=a.get(p,"/type");
     if(id.equals("manage"+i)){a.select(p);return;}
     if(id.equals("open"+i)){
      if(Main.IR.equals(t)||(Main.WIFI.equals(t)&&!a.get(p,"/pin").isEmpty()))a.remote(p);
      else a.select(p);
      return;
     }
    }
   }else if(view.equals("settings")){
    if(id.matches("(touch|repeat|restoreIR|updates):(true|false)")){
     String[] parts=id.split(":");a.prefs.edit().putBoolean(parts[0],Boolean.parseBoolean(parts[1])).apply();
    }else if(id.equals("check"))a.updates.check(true);
    else if(id.equals("versions"))a.updates.open(Channel.SITE);
    else if(id.equals("share"))a.share();
   }else switch(id){
    case "wifi":a.discover();break;
    case "ir":a.brands();break;
    case "ip":a.stop();a.form(Main.WIFI,"");break;
    case "bt":a.bluetooth();break;
    case "pj":if(a.projector)a.connections.manual(PjLink.TYPE);break;
    case "sam":if(!a.projector)a.connections.manual(Samsung.TYPE);break;
    case "lg":if(!a.projector)a.connections.manual(Lg.TYPE);break;
    case "roku":if(!a.projector)new android.app.AlertDialog.Builder(a).setTitle("Roku").setMessage(Roku.HELP)
     .setPositiveButton("Ver infravermelho",(d,w)->a.brands()).setNegativeButton("Voltar",null).show();break;
   }
  });
 }
}
