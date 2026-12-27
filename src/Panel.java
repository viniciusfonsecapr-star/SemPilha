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
 boolean ready;
 Panel(Main a,String profile,String type)throws Exception{
  host=a;id=profile;extra=ExtraKeys.lookup(a,id);
  link=id.equals("demo")?"Demo":Main.IR.equals(type)?"IR":Main.BT.equals(type)?"HID":Main.WIFI.equals(type)?"Wi-Fi":"WSS";
  StringBuilder content=new StringBuilder();
  try(BufferedReader in=new BufferedReader(new InputStreamReader(a.getAssets().open("remote.html"),"UTF-8"))){
   for(String s;(s=in.readLine())!=null;)content.append(s).append('\n');
  }
  web=new WebView(a);web.setBackgroundColor(0xff021119);
  web.setImportantForAutofill(android.view.View.IMPORTANT_FOR_AUTOFILL_NO_EXCLUDE_DESCENDANTS);
  WebSettings config=web.getSettings();config.setAllowFileAccess(false);config.setAllowContentAccess(false);
  config.setBlockNetworkLoads(true);config.setJavaScriptEnabled(true);config.setSaveFormData(false);
  web.setWebViewClient(new WebViewClient(){
   public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest r){return true;}
   public boolean shouldOverrideUrlLoading(WebView v,String url){return true;}
   public void onPageFinished(WebView v,String url){ready=true;refresh();}
  });
  web.addJavascriptInterface(this,"Brisa");
  a.status.addTextChangedListener(new TextWatcher(){
   public void beforeTextChanged(CharSequence s,int start,int count,int after){}
   public void onTextChanged(CharSequence s,int start,int before,int count){}
   public void afterTextChanged(Editable e){refresh();}
  });
  a.setContentView(web);
  web.loadDataWithBaseURL(null,content.toString(),"text/html","UTF-8",null);
 }
 void refresh(){
  if(!ready||host.panel!=this)return;
  String[] f=Wire.favorite(host.prefs.getAll(),id);
  JSONArray args=new JSONArray().put(id.equals("demo")?"Demonstração":host.get(id,"/name")).put(link)
    .put(host.status.getText().toString()).put(f==null?"":f[0]).put(host.prefs.getBoolean("touch",false))
    .put(host.prefs.getBoolean("repeat",true));
  JSONArray flags=new JSONArray();
  for(int i=0;i<8;i++)flags.put(enabled(i));
  args.put(flags);
  web.evaluateJavascript("show.apply(null,"+args.toString()+")",null);
 }
 void close(){
  ready=false;web.removeJavascriptInterface("Brisa");
  if(web.getParent() instanceof android.view.ViewGroup)((android.view.ViewGroup)web.getParent()).removeView(web);
  web.destroy();
 }
 boolean writing;
 void result(boolean success,String message){
  if(host.panel!=this)return;
  writing=false;
  web.evaluateJavascript("sent("+success+","+org.json.JSONObject.quote(message)+")",null);
 }
 @JavascriptInterface public void write(String text){
  host.runOnUiThread(()->{
   if(host.panel!=this||writing)return;
   if(!host.foreground||!host.hasWindowFocus()||text==null||text.isEmpty()||text.length()>500){
    result(false,"Confira o texto antes de enviar.");return;
   }
   if(id.equals("demo")){result(true,"Simulação · Texto enviado");return;}
   Tv s=host.tv;
   if(!link.equals("Wi-Fi")||s==null||s.closed||!s.ready){result(false,"Sem conexão. Aguarde e tente novamente.");return;}
   if((s.w.features&Wire.IME)==0){result(false,"A TV não anunciou suporte ao teclado.");return;}
   writing=true;
   host.keys.execute(()->{
    try{s.writeText(text);host.runOnUiThread(()->result(true,"Texto enviado. Confira a TV."));}
    catch(Exception ex){s.failedWrite();host.runOnUiThread(()->result(false,"Conexão interrompida. Confira a TV antes de repetir."));}
   });
  });
 }
 @JavascriptInterface public void send(String s){
  host.runOnUiThread(()->{
   if(host.panel!=this||s==null||!host.foreground||!host.hasWindowFocus())return;
   if(s.matches("[0-8]")){host.press(id,Integer.parseInt(s));return;}
   if(s.matches("x[0-7]")){extraKey(Integer.parseInt(s.substring(1)));return;}
   switch(s){
    case "home":host.home();break;
    case "erase":
     if(id.equals("demo"))web.evaluateJavascript("document.getElementById('tip').textContent='Simulação · Apagar na TV'",null);
     else if(link.equals("Wi-Fi"))host.sendKey(67);
     break;
    case "touch":case "ring":host.prefs.edit().putBoolean("touch",s.equals("touch")).apply();break;
    case "net":host.openApp(id,"Netflix",Wire.NETFLIX);break;
    case "prime":host.openApp(id,"Prime Video",Wire.PRIME);break;
    case "yt":host.openApp(id,"YouTube",Wire.YOUTUBE);break;
    case "edit":host.editFavorite(id);break;
    case "fav":
     String[] f=Wire.favorite(host.prefs.getAll(),id);
     if(f==null)host.editFavorite(id);else host.openApp(id,f[0],f[1]);break;
    case "more":
     boolean demo=id.equals("demo"),ir=link.equals("IR");
     boolean wifi=Main.WIFI.equals(host.get(id,"/type"));
     String[] actions=demo?new String[]{"Editar favorito","Sair da demonstração"}:wifi?
      new String[]{"Editar favorito","Desconectar e voltar","Voltar ao perfil","Reconectar Wi-Fi"}:
      new String[]{"Editar favorito","Desconectar e voltar",ir?"Testar outros códigos":"Voltar ao perfil"};
     java.util.List<String> choices=new java.util.ArrayList<>(java.util.Arrays.asList(actions));
     java.util.List<Integer> extras=new java.util.ArrayList<>();
     for(int i=5;i<8;i++)if(enabled(i)){choices.add(ExtraKeys.names[i]);extras.add(i);}
     choices.add("Ajustes");
     new AlertDialog.Builder(host).setTitle("Controle").setItems(choices.toArray(new String[0]),(dialog,i)->{
      if(i==choices.size()-1){host.settings();return;}
      if(i>=actions.length){extraKey(extras.get(i-actions.length));return;}
      if(i==0)host.editFavorite(id);else if(i==1)host.home();else if(i==3)host.reconnect(id);else if(ir)host.brands();else host.select(id);
     }).setNegativeButton("Cancelar",null).show();break;
   }
  });
 }
}


