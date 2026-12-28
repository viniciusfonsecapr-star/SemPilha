package brisa.controle;
import android.webkit.*;
import java.util.*;
import java.io.*;
import org.json.*;

final class Hub {
 final Main a;
 final String view;
 final WebView web;
 final AdController ads;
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
  prefs.put("simple",a.prefs.getBoolean("simple",false));
  prefs.put("cyan",a.prefs.getBoolean("cyan",false));
  prefs.put("qa",BuildConfig.DEBUG?a.prefs.getString("monetization/qa","auto"):"auto");
  prefs.put("showQa",BuildConfig.DEBUG);
  // Only include manufacturer/model pairs verified on affected hardware.
  Set<String> confirmedModels=Collections.emptySet();
  prefs.put("suggestSimple",!a.prefs.contains("simple")&&confirmedModels.contains(android.os.Build.MANUFACTURER+"/"+android.os.Build.MODEL));
  JSONObject mon=a.monetization().toJson();
  String args=new JSONArray().put(view).put(rows).put(prefs).put(mon).toString();
  StringBuilder html=new StringBuilder();
  try(BufferedReader in=new BufferedReader(new InputStreamReader(a.getAssets().open("hub.html"),"UTF-8"))){
   for(String s;(s=in.readLine())!=null;)html.append(s).append('\n');
  }
  web=new WebView(a);web.setBackgroundColor(0xff121619);
  WebSettings c=web.getSettings();c.setAllowFileAccess(false);c.setAllowContentAccess(false);
  c.setBlockNetworkLoads(true);c.setJavaScriptEnabled(true);
  web.setWebViewClient(new WebViewClient(){
   public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest r){return true;}
   public boolean shouldOverrideUrlLoading(WebView v,String url){return true;}
   public void onPageFinished(WebView v,String url){
    if(a.hub==Hub.this){
     v.evaluateJavascript("render.apply(null,"+args+")",null);
     ready=true;results();ads.refresh();
    }
   }
  });
  web.addJavascriptInterface(this,"Hub");
  ads=new AdController(a,web,false,view.startsWith("find")?AdController.BannerProfile.COMPACT:AdController.BannerProfile.LARGE);
  a.setContentView(ads.container);
  web.loadDataWithBaseURL(null,html.toString(),"text/html","UTF-8",null);
 }
 boolean ready;
 void results(){
  if(!ready||a.hub!=this||a.search==null||!view.startsWith("find"))return;
  JSONArray rows=new JSONArray();
  Map<String,String> known=new HashMap<>();
  for(String field:a.prefs.getAll().keySet())if(field.endsWith("/name")){
   String id=field.split("/")[0];
   if(Main.WIFI.equals(a.get(id,"/type"))&&a.projector(id)==a.projector&&!a.get(id,"/pin").isEmpty())
    known.put(a.get(id,"/data"),a.get(id,"/name"));
  }
  for(Map.Entry<String,String> item:a.search.devices.entrySet()){
   String ip=item.getKey();
   rows.put(new JSONArray().put(item.getValue()).put(ip).put(known.getOrDefault(ip,"")));
  }
  web.evaluateJavascript("results("+rows+","+JSONObject.quote(a.search.state)+")",null);
 }
 void close(){
  ads.close();
  web.removeJavascriptInterface("Hub");
  if(web.getParent() instanceof android.view.ViewGroup)((android.view.ViewGroup)web.getParent()).removeView(web);
  web.destroy();
 }
 @JavascriptInterface public void act(String id){
  if(id==null)return;
  a.runOnUiThread(()->{
   if(a.hub!=this||!a.foreground||!a.hasWindowFocus())return;
   if(id.equals("home")){if(!"home".equals(view))a.home();return;}
   if(id.equals("premium")){a.openPremiumDialog();return;}
   if(id.equals("wifiQuick")){a.projector=false;a.discover();return;}
   if(id.startsWith("tab:")){a.openTab(id.substring(4));return;}
   if(id.equals("graphics")&&(view.equals("settings")||view.equals("home"))){a.graphicsTest();return;}
   if(view.startsWith("find")){
    if(id.equals("again"))a.discover();
    else if(id.equals("back"))a.connections.choose(a.projector);
    else if(id.equals("ip")){a.stop();a.form(Main.WIFI,"");}
    else if(id.startsWith("pick:")&&a.search!=null){
     String ip=id.substring(5),name=a.search.devices.get(ip);
     if(name!=null){a.stop();a.discovered(name,ip);}
    }
   }else if(view.equals("home")){
    switch(id){
     case "tv":a.connections.choose(false);return;
     case "projector":a.connections.choose(true);return;
     case "settings":AdController.maybeShowInterstitial(a,a::settings);return;
     case "demo":AdController.maybeShowInterstitial(a,()->a.remote("demo"));return;
     case "manage":a.listProfiles();return;
    }
    for(int i=0;i<ids.size();i++){
     String p=ids.get(i),t=a.get(p,"/type");
     if(id.equals("manage"+i)){a.select(p);return;}
     if(id.equals("open"+i)){
      if(Main.IR.equals(t)||(Main.WIFI.equals(t)&&!a.get(p,"/pin").isEmpty()))
       AdController.maybeShowInterstitial(a,()->a.remote(p));
      else
       AdController.maybeShowInterstitial(a,()->a.select(p));
      return;
     }
    }
   }else if(view.equals("settings")){
    if(id.matches("(touch|repeat|restoreIR|updates|simple|cyan):(true|false)")){
     String[] parts=id.split(":");a.prefs.edit().putBoolean(parts[0],Boolean.parseBoolean(parts[1])).apply();
     if(parts[0].equals("cyan"))a.showHub("settings");
    }else if(BuildConfig.DEBUG&&id.matches("qa:(auto|trial|ads|premium)")){
     a.prefs.edit().putString("monetization/qa",id.substring(3)).apply();
     a.showHub("settings");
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
