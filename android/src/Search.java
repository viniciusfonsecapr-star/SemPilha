package brisa.controle;
import android.net.nsd.*;
import android.os.Handler;
import java.util.*;

final class Search implements NsdManager.DiscoveryListener {
 final Main host;
 final NsdManager nsd;
 final Handler main=new Handler();
 final Queue<NsdServiceInfo> pending=new ArrayDeque<>();
 final Set<String> found=new HashSet<>();
 final Map<String,String> devices=new LinkedHashMap<>();
 String state="running";
 boolean running=true,resolving;
 Search(Main host){this.host=host;nsd=host.getSystemService(NsdManager.class);}
 void start(){
  try{
   nsd.discoverServices("_androidtvremote2._tcp.",NsdManager.PROTOCOL_DNS_SD,this);
   main.postDelayed(()->finish(false),15000);
  }catch(RuntimeException ex){finish(true);}
 }
 void close(){
  if(!running)return;
  running=false;main.removeCallbacksAndMessages(null);
  try{nsd.stopServiceDiscovery(this);}catch(RuntimeException ignored){}
 }
 void finish(boolean error){
  if(!running)return;
  close();
  state=error?"error":"done";
  if(host.hub!=null){host.hub.results();return;}
  host.status.setText(error?"Falha na busca. Tente novamente ou digite o IP.":found.isEmpty()?
    "Nenhum aparelho encontrado. Confira a rede ou digite o IP.":"Busca concluída. Escolha um aparelho.");
  android.util.Log.i("BrisaBusca","total="+found.size()+" erro="+error);
 }
 public void onDiscoveryStarted(String type){}
 public void onDiscoveryStopped(String type){main.post(()->finish(false));}
 public void onStartDiscoveryFailed(String type,int code){main.post(()->finish(true));}
 public void onStopDiscoveryFailed(String type,int code){}
 public void onServiceLost(NsdServiceInfo info){}
 public void onServiceFound(NsdServiceInfo info){
  main.post(()->{if(running){pending.add(info);next();}});
 }
 void next(){
  if(!running||resolving||pending.isEmpty())return;
  resolving=true;
  try{
   nsd.resolveService(pending.remove(),new NsdManager.ResolveListener(){
    public void onResolveFailed(NsdServiceInfo info,int code){main.post(()->{resolving=false;next();});}
    public void onServiceResolved(NsdServiceInfo info){
     main.post(()->{
      if(!running)return;
      resolving=false;
      String ip=info.getHost()==null?"":info.getHost().getHostAddress();
      if(Wire.local(ip)&&found.add(ip)){
       String raw=info.getServiceName();
       String clean=raw==null?"":raw.replaceAll("[\\p{Cntrl}\\p{Cf}]"," ").trim();
       String name=clean.isEmpty()?"Android TV":clean;
       devices.put(ip,name);
       if(host.hub!=null){host.hub.results();next();return;}
       host.btn(name+" · "+ip,()->{close();host.discovered(name,ip);});
       host.status.setText("Escolha o aparelho para conferir o IP.");

      }
      next();
     });
    }
   });
  }catch(RuntimeException ex){resolving=false;main.post(this::next);}
 }
}

