package brisa.controle;
import android.webkit.*;
import android.widget.*;
import android.app.AlertDialog;
import android.text.*;
import org.json.JSONArray;
import java.io.*;

final class Panel {
 final Main host;
 final String id,link,extra;
 boolean enabled(int i){
  if(id.equals("demo"))return true;
  if(link.equals("IR"))return !extra.split(" ")[i].equals("-");
  return link.equals("Wi-Fi")&&host.tv!=null&&host.tv.ready&&(i!=1||(host.tv.w.features&32)!=0);
 }
 void extraKey(int i){
  if(!enabled(i))return;
  if(id.equals("demo")){host.status.setText("Simulação · "+ExtraKeys.names[i]);return;}
  Runnable send=()->{
   if(host.panel!=this||!enabled(i))return;
   if(link.equals("IR"))host.transmit(host.protocol(id),extra,i,ExtraKeys.names[i]);
   else host.sendKey(ExtraKeys.android[i]);
  };
  if(i==1)new AlertDialog.Builder(host).setTitle("Alternar energia?")
   .setMessage("O aparelho pode desligar e perder a conexão. Para ligar novamente, pode ser necessário o botão físico.")
   .setNegativeButton("Cancelar",null).setPositiveButton("Continuar",(d,w)->send.run()).show();
  else send.run();
 }
 final WebView web;
 final AdController ads;
 final boolean testing;
 boolean previewSimple;
 boolean ready;
 boolean currentTouch;
 boolean initializedMode;
 Panel(Main a,String profile,String type)throws Exception{
  this(a,profile,type,false);
 }
 Panel(Main a,String profile,String type,boolean test)throws Exception{
  testing=test;previewSimple=a.prefs.getBoolean("simple",false);
  host=a;id=profile;extra=ExtraKeys.lookup(a,id);
  link=id.equals("demo")?"Demo":Main.IR.equals(type)?"IR":Main.BT.equals(type)?"HID":Main.WIFI.equals(type)?"Wi-Fi":"WSS";
  StringBuilder content=new StringBuilder();
  try(BufferedReader in=new BufferedReader(new InputStreamReader(a.getAssets().open("remote.html"),"UTF-8"))){
   for(String s;(s=in.readLine())!=null;)content.append(s).append('\n');
  }
  web=new WebView(a);web.setBackgroundColor(0xff121619);
  int htmlIdx=content.indexOf("<html");
  StringBuilder extraClasses=new StringBuilder();
  if(a.prefs.getBoolean("simple",false)){
   web.setLayerType(android.view.View.LAYER_TYPE_SOFTWARE,null);
   extraClasses.append(" simple");
  }
  if(a.prefs.getBoolean("cyan",false))extraClasses.append(" cyan");
  if(htmlIdx>=0&&extraClasses.length()>0)content.insert(htmlIdx+5," class=\""+extraClasses.toString().trim()+"\"");
  web.setImportantForAutofill(android.view.View.IMPORTANT_FOR_AUTOFILL_NO_EXCLUDE_DESCENDANTS);
  WebSettings config=web.getSettings();config.setAllowFileAccess(false);config.setAllowContentAccess(false);
  config.setBlockNetworkLoads(true);config.setJavaScriptEnabled(true);config.setSaveFormData(false);
  web.setWebViewClient(new WebViewClient(){
   public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest r){return true;}
   public boolean shouldOverrideUrlLoading(WebView v,String url){return true;}
   public void onPageFinished(WebView v,String url){
    ready=true;
    if(testing&&host.panel==Panel.this)v.evaluateJavascript("graphicsTest("+previewSimple+")",null);
    else refresh();
   }
  });
  web.addJavascriptInterface(this,"Brisa");
  currentTouch=a.pendingTab!=null?"touch".equals(a.pendingTab):a.prefs.getBoolean("touch",false);
  ads=new AdController(a,web,test,("keyboard".equals(a.pendingTab)||currentTouch)?AdController.BannerProfile.COMPACT:AdController.BannerProfile.ADAPTIVE);
  a.status.addTextChangedListener(new TextWatcher(){
   public void beforeTextChanged(CharSequence s,int start,int count,int after){}
   public void onTextChanged(CharSequence s,int start,int before,int count){}
   public void afterTextChanged(Editable e){refresh();}
  });
  a.setContentView(ads.container);
  web.loadDataWithBaseURL(null,content.toString(),"text/html","UTF-8",null);
 }
 void refresh(){
  if(!ready||host.panel!=this)return;
  String[] f=Wire.favorite(host.prefs.getAll(),id);
  String initialTab=host.pendingTab;host.pendingTab=null;
  if(!initializedMode||initialTab!=null){
   currentTouch=initialTab!=null?"touch".equals(initialTab):host.prefs.getBoolean("touch",false);
   initializedMode=true;
  }
  boolean initialTouch=currentTouch;
  JSONArray args=new JSONArray().put(id.equals("demo")?"Demonstração":host.get(id,"/name")).put(link)
    .put(host.status.getText().toString()).put(f==null?"":f[0]).put(initialTouch)
    .put(host.prefs.getBoolean("repeat",true));
  JSONArray flags=new JSONArray();
  for(int i=0;i<8;i++)flags.put(enabled(i));
  args.put(flags).put(link.equals("Wi-Fi")&&host.tv!=null&&host.tv.ready&&!host.tv.closed);
  args.put(host.monetization().toJson());
  web.evaluateJavascript("show.apply(null,"+args.toString()+")",null);
  if("keyboard".equals(initialTab))web.evaluateJavascript("if(typeof edit==='function')edit(true)",null);
  ads.setProfile(("keyboard".equals(initialTab)||currentTouch)?AdController.BannerProfile.COMPACT:AdController.BannerProfile.ADAPTIVE);
  ads.setSuppressed(testing);
  ads.refresh();
 }
 void close(){
  ready=false;ads.close();web.removeJavascriptInterface("Brisa");
  if(web.getParent() instanceof android.view.ViewGroup)((android.view.ViewGroup)web.getParent()).removeView(web);
  web.destroy();
 }
 boolean writing,menuOpen;
 final java.util.concurrent.atomic.AtomicBoolean erasing=new java.util.concurrent.atomic.AtomicBoolean();
 void result(boolean success,String message){
  if(host.panel!=this)return;
  writing=false;
  web.evaluateJavascript("sent("+success+","+org.json.JSONObject.quote(message)+")",null);
 }
 @JavascriptInterface public void write(String text){
  dispatchText(text,false);
 }
 @JavascriptInterface public void search(String text){
  dispatchText(text,true);
 }
 private void dispatchText(String text,boolean submitSearch){
  host.runOnUiThread(()->{
   if(host.panel!=this||writing||testing)return;
   if(!host.foreground||!host.hasWindowFocus()||text==null||text.isEmpty()||text.length()>500){
    result(false,"Confira o texto antes de enviar.");return;
   }
   if(id.equals("demo")){result(true,submitSearch?"Simulação · Busca enviada":"Simulação · Texto enviado");return;}
   Tv s=host.tv;
   if(!link.equals("Wi-Fi")||s==null||s.closed||!s.ready){result(false,"Sem conexão. Aguarde e tente novamente.");return;}
   if((s.w.features&Wire.IME)==0){result(false,"A TV não anunciou suporte ao teclado.");return;}
   writing=true;
   host.keys.execute(()->{
    try{
     if(submitSearch)s.writeText(text);else s.typeText(text);
     host.runOnUiThread(()->result(true,submitSearch?"Busca enviada para a TV.":"Texto enviado para a TV."));
    }
    catch(Exception ex){s.failedWrite();host.runOnUiThread(()->result(false,"Conexão interrompida. Confira a TV antes de repetir."));}
   });
  });
 }
 @JavascriptInterface public void send(String s){
  host.runOnUiThread(()->{
   if(host.panel!=this||s==null||!host.foreground||!host.hasWindowFocus())return;
   if(testing){
    switch(s){
     case "opened":menuOpen=true;break;
     case "closed":menuOpen=false;break;
     case "previewSimple":case "previewNormal":
      previewSimple=s.equals("previewSimple");
      web.setLayerType(previewSimple?android.view.View.LAYER_TYPE_SOFTWARE:android.view.View.LAYER_TYPE_NONE,null);
      web.invalidate();break;
     case "saveGraphics":
      host.prefs.edit().putBoolean("simple",previewSimple).apply();
      host.settings();host.toast("Modo gráfico salvo.");break;
     case "cancelGraphics":host.settings();break;
    }
    return;
   }
   if(s.matches("[0-8]")){host.press(id,Integer.parseInt(s));return;}
   if(s.matches("x[0-7]")){extraKey(Integer.parseInt(s.substring(1)));return;}
   switch(s){
    case "home":AdController.maybeShowInterstitial(host,host::home);break;
    case "premium":host.openPremiumDialog();break;
    case "erase":
     if(id.equals("demo"))web.evaluateJavascript("document.getElementById('tip').textContent='Simulação · Apagar na TV'",null);
     else if(link.equals("Wi-Fi")){
      Tv current=host.tv;
      if(current==null||!current.ready||current.closed){host.toast("Sem conexão ativa.");return;}
      if(!erasing.compareAndSet(false,true))return;
      host.keys.execute(()->{
       try{current.press(67);}catch(Exception e){current.failedWrite();}
       finally{erasing.set(false);}
      });
     }
     break;
    case "touch":case "ring":
     currentTouch=s.equals("touch");
     host.prefs.edit().putBoolean("touch",currentTouch).apply();
     ads.setProfile(currentTouch?AdController.BannerProfile.COMPACT:AdController.BannerProfile.ADAPTIVE);
     ads.setSuppressed(testing);
     AdController.maybeShowInterstitial(host,()->{});
     break;
    case "keyboard":
     ads.setProfile(AdController.BannerProfile.COMPACT);
     ads.setSuppressed(testing);
     AdController.maybeShowInterstitial(host,()->{});
     break;
    case "net":host.openApp(id,"Netflix",Wire.NETFLIX);break;
    case "prime":host.openApp(id,"Prime Video",Wire.PRIME);break;
    case "yt":host.openApp(id,"YouTube",Wire.YOUTUBE);break;
    case "edit":host.editFavorite(id);break;
    case "fav":
     String[] f=Wire.favorite(host.prefs.getAll(),id);
     if(f==null)host.editFavorite(id);else host.openApp(id,f[0],f[1]);break;
    case "profile":if(!id.equals("demo"))host.select(id);break;
    case "retry":if(link.equals("Wi-Fi"))host.reconnect(id);break;
    case "codes":if(link.equals("IR"))host.brands();break;
    case "settings":AdController.maybeShowInterstitial(host,host::settings);break;
    case "repeatOn":case "repeatOff":host.prefs.edit().putBoolean("repeat",s.equals("repeatOn")).apply();break;
    case "opened":menuOpen=true;break;
    case "closed":menuOpen=false;break;
   }
  });
 }
}


