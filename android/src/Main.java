package brisa.controle;
import android.app.*;
import android.os.*;
import android.widget.*;
import android.view.*;
import android.graphics.drawable.GradientDrawable;
import android.content.*;
import android.bluetooth.*;
import android.hardware.ConsumerIrManager;
import java.util.*;
import java.util.concurrent.*;

public class Main extends Activity{
 SharedPreferences prefs;
 LinearLayout page;
 TextView status;
 Tv tv; Hid hid;
 ExecutorService keys=Executors.newSingleThreadExecutor();
 String current;
 int volume=12;
 static final String WIFI="Android TV / Google TV", BT="Bluetooth HID", IR="Infravermelho NEC";
 static final int[] codes={19,21,23,22,20,4,3,25,24};
 static final String[] labels={"▲","◀","OK","▶","▼","Voltar","Início","Vol −","Vol +"};
 int dp(int n){return Math.round(n*getResources().getDisplayMetrics().density);}
 Search search;
 boolean projector;
 Vendor vendor;
 final Connections connections=new Connections(this);
 boolean projector(String id){return prefs.getBoolean(id+"/projector",false);}
 public void onCreate(Bundle b){
  super.onCreate(b);prefs=getSharedPreferences("tv",0);
  String last=prefs.getString("lastIR","");
  if(this instanceof SearchTest && getIntent().getBooleanExtra("localTLS",false)){
   screen("Diagnóstico TLS local");new Thread(SearchTest::localTest).start();
  }else if(this instanceof SearchTest)discover();
  else if(prefs.getBoolean("restoreIR",true)&&IR.equals(get(last,"/type")))remote(last);else home();
  if(!(this instanceof SearchTest))BillingSync.handleIntent(this,getIntent());
 }
 protected void onNewIntent(Intent intent){
  super.onNewIntent(intent);
  setIntent(intent);
  if(!(this instanceof SearchTest))BillingSync.handleIntent(this,intent);
 }
 void discover(){
  stop();current="search";
  if(!(this instanceof SearchTest)&&showHub(projector?"findProjector":"findTV")){
   search=new Search(this);search.start();return;
  }
  screen(projector?"Buscar projetores":"Buscar TVs");
  status=text("Procurando Android TV e Google TV por 15 segundos…",16);
  btn("Digitar IP manualmente",()->{stop();form(WIFI,"");});
  btn("Buscar novamente",this::discover);btn("Voltar",this::home);
  search=new Search(this);search.start();
 }
 void discovered(String name,String ip){
  if(!Wire.local(ip))return;
  List<String> known=new ArrayList<>(),same=new ArrayList<>();
  String pending=null;
  for(String field:prefs.getAll().keySet())if(field.endsWith("/name")){
   String id=field.split("/")[0];
   if(!WIFI.equals(get(id,"/type"))||projector(id)!=projector)continue;
   if(!get(id,"/pin").isEmpty()){
    known.add(id);
    if(ip.equals(get(id,"/data")))same.add(id);
   }else if(ip.equals(get(id,"/data")))pending=id;
  }
  if(same.size()==1){remote(same.get(0));return;}
  final String reuse=pending;
  Runnable fresh=()->{
   String id=reuse==null?UUID.randomUUID().toString():reuse;
   if(reuse==null)prefs.edit().putString(id+"/name",name+" · "+ip).putString(id+"/service",name)
      .putBoolean(id+"/projector",projector).putString(id+"/type",WIFI).putString(id+"/data",ip).apply();
   remote(id);
  };
  if(known.isEmpty()){fresh.run();return;}
  screen(name+" · "+ip);
  text("Já usou este aparelho? Escolha o perfil. O endereço só muda se a identidade for confirmada.",16);
  for(String id:known)btn(get(id,"/name")+" · "+get(id,"/data"),()->remote(id,ip));
  btn("Novo aparelho · Parear por código",fresh);btn("Voltar",this::home);
 }
 final Updates updates=new Updates(this);
 boolean foreground;
 Hub hub;
 boolean redraw;
 String pendingTab;
 String lastActiveProfile="demo";
 Monetization.Status monetization(){
  long now=System.currentTimeMillis();
  long first=prefs.getLong("monetization/firstSeen",0L);
  if(first<=0L){first=now;prefs.edit().putLong("monetization/firstSeen",first).apply();}
  long prevMax=prefs.getLong("monetization/maxSeen",first);
  long maxSeen=Math.max(prevMax,Math.max(now,first));
  if(maxSeen!=prevMax)prefs.edit().putLong("monetization/maxSeen",maxSeen).apply();
  return Monetization.evaluate(first,maxSeen,now,prefs.getString("monetization/token",""),BuildConfig.DEBUG?prefs.getString("monetization/qa","auto"):"auto");
 }
 void openTab(String mode){
  pendingTab=mode;
  String target=lastActiveProfile;
  if(target==null||target.isEmpty()||(!"demo".equals(target)&&get(target,"/name").isEmpty())){
   target="demo";
   for(String field:new TreeSet<>(prefs.getAll().keySet()))if(field.endsWith("/name")){
    String id=field.split("/")[0],t=get(id,"/type");
    if(IR.equals(t)||(WIFI.equals(t)&&!get(id,"/pin").isEmpty())){target=id;break;}
   }
  }
  remote(target);
 }
 void openPremiumDialog(){
  Monetization.Status st=monetization();
  boolean isPremium="PREMIUM_ACTIVE".equals(st.tier);
  String statusMsg=isPremium
   ?(st.simulated?"SemPilha Premium Ativo (Simulação)":"SemPilha Premium Ativo · Sem anúncios")
   :"TRIAL_ACTIVE".equals(st.tier)
    ?"Período grátis sem anúncios: "+st.daysRemaining+" dia(s) restante(s)."
    :"Período de 7 dias encerrado · Anúncios discretos ativos.";
  LinearLayout box=new LinearLayout(this);box.setOrientation(1);box.setPadding(dp(20),dp(8),dp(20),0);
  TextView info=new TextView(this);info.setText(statusMsg+"\n\n100% dos recursos continuam grátis. Remova todos os anúncios escolhendo seu plano abaixo:");
  info.setTextColor(Look.LOW);info.setTextSize(13);box.addView(info);
  final int[] selectedIndex={3};
  if(!isPremium){
   RadioGroup rg=new RadioGroup(this);
   rg.setOrientation(1);
   LinearLayout.LayoutParams rglp=new LinearLayout.LayoutParams(-1,-2);rglp.setMargins(0,dp(8),0,0);
   for(int i=0;i<Monetization.PLANS.length;i++){
    Monetization.Plan plan=Monetization.PLANS[i];
    RadioButton rb=new RadioButton(this);
    rb.setId(1000+i);
    rb.setTextColor(Look.WHITE);
    rb.setTextSize(13);
    rb.setPadding(dp(6),dp(6),dp(6),dp(6));
    String label=plan.title+" — "+plan.priceLabel+" ("+plan.monthlyEquivLabel+")"
     +(plan.discountPercent>0?"\n"+plan.badge+" · "+plan.savingsLabel:"\n"+plan.savingsLabel);
    rb.setText(label);
    rg.addView(rb);
   }
   rg.check(1000+selectedIndex[0]);
   rg.setOnCheckedChangeListener((group,checkedId)->{
    int idx=checkedId-1000;
    if(idx>=0&&idx<Monetization.PLANS.length)selectedIndex[0]=idx;
   });
   box.addView(rg,rglp);
  }
  EditText code=new EditText(this);code.setSingleLine();code.setHint("Já assinou? Cole o código SP1...");
  code.setImportantForAutofill(View.IMPORTANT_FOR_AUTOFILL_NO);
  LinearLayout.LayoutParams lp=new LinearLayout.LayoutParams(-1,-2);lp.setMargins(0,dp(10),0,0);box.addView(code,lp);
  ScrollView sc=new ScrollView(this);sc.addView(box);
  AlertDialog.Builder b=new AlertDialog.Builder(this).setTitle("SemPilha Controle de TV · Premium").setView(sc)
   .setPositiveButton("Ativar código",null).setNegativeButton("Fechar",null);
  if(!isPremium)b.setNeutralButton("Assinar plano",(d,w)->{
   Monetization.Plan chosen=Monetization.PLANS[selectedIndex[0]];
   if(chosen.checkoutUrl!=null&&chosen.checkoutUrl.startsWith("https://"))updates.open(chosen.checkoutUrl);
   else toast("Checkout Stripe em configuração. Tente novamente em instantes.");
  });
  else if(!prefs.getString("monetization/token","").isEmpty())b.setNeutralButton("Remover licença",(d,w)->{
   prefs.edit().remove("monetization/token").apply();
   if(hub!=null)showHub(hub.view);if(panel!=null)panel.refresh();toast("Licença removida.");
  });
  AlertDialog dialog=b.show();
  dialog.getButton(-1).setOnClickListener(v->{
   String tok=code.getText().toString().trim();
   long effectiveNow=Math.max(System.currentTimeMillis(),prefs.getLong("monetization/maxSeen",0L));
   if(!Monetization.verifyToken(tok,effectiveNow)){code.setError("Código SP1 inválido ou expirado.");return;}
   prefs.edit().putString("monetization/token",tok).putString("monetization/qa","auto").apply();
   dialog.dismiss();toast("SemPilha Premium ativado!");
   if(hub!=null)showHub(hub.view);if(panel!=null)panel.refresh();
  });
 }
 boolean showHub(String view){
  closeHub();
  try{hub=new Hub(this,view);return true;}catch(Exception e){return false;}
 }
 void closeHub(){if(hub!=null){Hub old=hub;hub=null;old.close();}}
 void screen(String title){closeHub();Look.screen(this,title);}
 void toggle(String title,String key,boolean initial){
  Switch v=new Switch(this);v.setText(title);v.setChecked(prefs.getBoolean(key,initial));v.setTextSize(16);
  v.setTextColor(Look.WHITE);v.setMinHeight(dp(58));v.setPadding(dp(8),0,dp(8),0);
  v.setOnCheckedChangeListener((b,on)->prefs.edit().putBoolean(key,on).apply());page.addView(v);
 }
 void settings(){
  stop();current="settings";if(showHub("settings"))return;screen("Ajustes");
  text("Controle",19);
  toggle("Abrir em modo Toque","touch",false);
  toggle("Repetir ao segurar","repeat",true);
  text("Segure uma seta, Voltar ou volume. Solte para parar.",15);
  toggle("Reabrir último controle IR","restoreIR",true);
  toggle("Modo gráfico simples","simple",false);
  toggle("Tema Fósforo Ciano","cyan",false);
  btn("Testar qualidade gráfica",this::graphicsTest);
  text("SemPilha Premium",19);
  Monetization.Status st=monetization();
  Look.card(this,"SemPilha 0.10","PREMIUM_ACTIVE".equals(st.tier)?"Premium ativo · Sem anúncios.":"TRIAL_ACTIVE".equals(st.tier)?"Teste grátis: "+st.daysRemaining+" dia(s) sem anúncios.":"Versão gratuita com anúncios discretos.");
  btn("Gerenciar SemPilha Premium",this::openPremiumDialog);
  text("Atualizações",19);
  toggle("Verificar ao abrir","updates",true);
  button(row(),"Verificar agora",true,()->updates.check(true));
  btn("Versões e notas",()->updates.open(Channel.SITE));
  btn("Compartilhar aplicativo",this::share);
 }
 void graphicsTest(){
  stop();current="graphics";screen("Teste gráfico");
  status=text("Simulação local",15);
  try{panel=new Panel(this,"demo","",true);}
  catch(Exception e){settings();toast("Teste indisponível. Confira o WebView do Android.");}
 }
 void share(){
  startActivity(Intent.createChooser(new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT,"SemPilha Controle de TV — Controle para TVs e projetores · "+Channel.SITE+"latest"),"Compartilhar"));
 }
 TextView text(String s,int size){
  TextView t=new TextView(this);t.setText(s);t.setTextSize(size);
  t.setTextColor(size>=18?Look.WHITE:Look.LOW);t.setPadding(dp(6),dp(9),dp(6),dp(10));page.addView(t);return t;
 }
 LinearLayout row(){LinearLayout l=new LinearLayout(this);page.addView(l);return l;}
 Button button(LinearLayout l,String s,boolean primary,Runnable action){
  Button b=new Button(this);b.setText(s);b.setAllCaps(false);b.setTextSize(16);b.setTextColor(primary?Look.INK:s.startsWith("Apagar")?0xffffaaa8:Look.WHITE);b.setMinHeight(dp(54));b.setMinimumHeight(dp(54));b.setPadding(dp(10),dp(10),dp(10),dp(10));
  GradientDrawable bg=primary?Look.fill(this,0xff5ceb95,0xff4ade80,0xff5ceb95,16):Look.fill(this,0xff232a2f,0xff1a2024,0xff2b343a,16);
  b.setBackground(new android.graphics.drawable.RippleDrawable(android.content.res.ColorStateList.valueOf(0x55ffffff),bg,null));
  LinearLayout.LayoutParams p=new LinearLayout.LayoutParams(0,-2,1);p.setMargins(dp(4),dp(4),dp(4),dp(4));
  l.addView(b,p);b.setOnClickListener(v->action.run());return b;
 }
 void btn(String s,Runnable action){button(row(),s,false,action);}
 void toast(String s){Toast.makeText(this,s,Toast.LENGTH_LONG).show();}
 String get(String id,String field){return prefs.getString(id+field,"");}
 void stop(){
  closeHub();
  retrying=false;
  if(keyboardDialog!=null){keyboardDialog.dismiss();keyboardDialog=null;}
  if(panel!=null){Panel previous=panel;panel=null;previous.close();}
  connections.close();
  if(vendor!=null){vendor.close();vendor=null;}
  if(codeDialog!=null){codeDialog.dismiss();codeDialog=null;}
  if(search!=null){search.close();search=null;}
  if(tv!=null){tv.close();tv=null;}
  if(hid!=null){hid.close();hid=null;}
 }
 boolean retrying;
 String resumeProfile;
 protected void onStop(){
  foreground=false;
  if(tv!=null&&tv.pin!=null&&!tv.mismatch&&(!tv.closed||retrying))resumeProfile=tv.id;
  stop();redraw=true;super.onStop();
 }
 protected void onStart(){
  super.onStart();foreground=true;
  if(!(this instanceof SearchTest)){updates.check(false);BillingSync.refreshIfNeeded(this);}
  String id=resumeProfile;resumeProfile=null;
  if(id!=null&&WIFI.equals(get(id,"/type"))&&!get(id,"/pin").isEmpty())remote(id);
  else if(redraw)home();
  redraw=false;
 }
 protected void onDestroy(){keys.shutdownNow();super.onDestroy();}
 public void onBackPressed(){
  if(panel!=null&&panel.menuOpen){panel.web.evaluateJavascript("closeOptions()",null);return;}
  if("graphics".equals(current)){settings();return;}
  if("search".equals(current)){connections.choose(projector);return;}
  if(current!=null)home();else super.onBackPressed();
 }
 void home(){
  stop();current=null;if(showHub("home"))return;
  listProfiles();
 }
 void listProfiles(){
  boolean managing=hub!=null;
  stop();current=managing?"manage":null;screen("Meus aparelhos");
  List<String> saved=new ArrayList<>();
  for(String field:new TreeSet<>(prefs.getAll().keySet()))if(field.endsWith("/name")){
   String id=field.split("/")[0];saved.add(id);
   String type=get(id,"/type");
   LinearLayout line=row();
   Button profile=button(line,get(id,"/name")+"\n"+(projector(id)?"Projetor":"TV")+" · "+(IR.equals(type)?protocol(id):WIFI.equals(type)?"Wi-Fi":type),false,()->select(id));profile.setGravity(android.view.Gravity.START|android.view.Gravity.CENTER_VERTICAL);
   Button remove=button(line,"Apagar",false,()->removeProfiles(Collections.singletonList(id),false));remove.setTextSize(14);remove.setLayoutParams(new LinearLayout.LayoutParams(dp(84),-2));
  }
  if(saved.isEmpty())Look.card(this,"Seu primeiro controle","Escolha uma TV ou um projetor. Para explorar os botões sem conectar, abra a demonstração.");
  text("Adicionar aparelho",18);
  LinearLayout add=row();
  button(add,"TV",true,()->connections.choose(false));
  button(add,"Projetor",true,()->connections.choose(true));
  btn("Testar demonstração",()->remote("demo"));
  if(!saved.isEmpty())btn("Apagar todos",()->removeProfiles(saved,true));
 }
 void removeProfiles(List<String> ids,boolean all){
  new AlertDialog.Builder(this).setTitle(all?"Apagar todos os aparelhos?":"Apagar "+get(ids.get(0),"/name")+"?")
   .setMessage("Os perfis selecionados, favoritos e chaves do SemPilha serão apagados apenas deste celular. Nenhum aparelho será alterado.")
   .setNegativeButton("Cancelar",null).setPositiveButton(all?"Apagar todos":"Apagar",(d,w)->{
    stop();
    Set<String> removed=new HashSet<>();
    for(String id:ids){
     try{
      String kind=get(id,"/type");
      if(WIFI.equals(kind))synchronized(Tv.class){Tv.store().deleteEntry(id);}
      if(Samsung.TYPE.equals(kind)||Lg.TYPE.equals(kind))synchronized(TokenStore.class){Tv.store().deleteEntry(id);}
      removed.add(id);
     }catch(Exception ex){toast("Falha ao apagar a chave. Perfil mantido.");}
    }
    SharedPreferences.Editor editor=prefs.edit();
    for(String field:Wire.profileFields(prefs.getAll(),removed))editor.remove(field);
    editor.apply();home();
   }).show();
 }
 boolean permitted(){return Build.VERSION.SDK_INT<31||checkSelfPermission("android.permission.BLUETOOTH_CONNECT")==0;}
 void bluetooth(){
  if(!permitted()){requestPermissions(new String[]{"android.permission.BLUETOOTH_CONNECT"},7);return;}
  BluetoothAdapter a=BluetoothAdapter.getDefaultAdapter();
  if(a==null){toast("Bluetooth indisponível.");return;}
  current="list";screen("Teclados Bluetooth");
  text("Escolha uma TV já vinculada. O Android e a TV precisam permitir o uso do celular como teclado.",16);
  btn("Abrir ajustes Bluetooth",()->startActivity(new Intent(android.provider.Settings.ACTION_BLUETOOTH_SETTINGS)));
  for(BluetoothDevice d:a.getBondedDevices())btn(d.getName()+" · "+d.getAddress(),()->form(BT,d.getAddress()));
  btn("Voltar",this::home);
 }
 public void onRequestPermissionsResult(int r,String[] p,int[] g){if(r==7&&permitted())bluetooth();else toast("Permissão necessária para Bluetooth.");}
 EditText field(String hint){EditText e=new EditText(this);e.setHint(hint);e.setSingleLine();LinearLayout.LayoutParams params=new LinearLayout.LayoutParams(-1,-2);params.setMargins(dp(4),dp(6),dp(4),dp(6));page.addView(e,params);return e;}
 final Map<String,List<String[]>> catalog=new LinkedHashMap<>();
 static String model(String[] item){return item[3].substring(item[3].lastIndexOf('/')+1).replace(".ir","").replace('_',' ');}
 void brands(){
  stop();current="brands";screen(projector?"Projetores · IR":"TVs · IR");
  catalog.clear();
  ConsumerIrManager emitter=getSystemService(ConsumerIrManager.class);
  if(emitter==null||!emitter.hasIrEmitter())text("Este celular não informa emissor IR. Você pode consultar os modelos.",15);
  try(java.io.BufferedReader reader=new java.io.BufferedReader(new java.io.InputStreamReader(getAssets().open(projector?"projectors-models.tsv":"tvs-models.tsv"),"UTF-8"))){
   String line;
   while((line=reader.readLine())!=null){
    String[] item=line.split("\t");
    catalog.computeIfAbsent(item[0],key->new ArrayList<>()).add(item);
   }
  }catch(Exception e){toast("Catálogo indisponível.");}
  btn("Voltar",()->connections.choose(projector));
  btn("Códigos NEC manuais",()->form(IR,""));
  List<String> first=projector?Arrays.asList("Magcubic","BrandUnknown","PVO","Artlii","Vamvo","Gaimoo","AuKing","Wanbo","Yoton","WiMiUS","Yaber","TOPTRO","Apeman","Anker"):Arrays.asList("TCL","LG","Samsung","Sony","Philips","Hisense");
  List<String> order=new ArrayList<>(first);
  for(String brand:catalog.keySet())if(!order.contains(brand))order.add(brand);
  List<String[]> all=new ArrayList<>();Set<String> seen=new HashSet<>();
  for(String brand:order)if(catalog.containsKey(brand))for(String[] it:catalog.get(brand))
   if(seen.add(it[1].replace("NECext","NEC")+it[2]))all.add(it);
  if(!all.isEmpty()){
   catalog.put("Sem marca",all);
   button(row(),"Sem marca · Testar famílias",true,()->trial("Sem marca",0));
  }
  EditText filter=field("Pesquisar marca ou modelo");
  List<Button> options=new ArrayList<>();
  for(String brand:order)if(catalog.containsKey(brand)){
   List<String[]> items=catalog.get(brand);
   Button b=button(row(),(brand.equals("BrandUnknown")?"Genéricos":brand)+" · "+items.size(),false,()->{
    if(items.size()==1){trial(brand,0);return;}
    String[] names=new String[items.size()];
    for(int j=0;j<names.length;j++)names[j]=model(items.get(j))+" · "+items.get(j)[1];
    new AlertDialog.Builder(this).setTitle(brand).setItems(names,(d,i)->trial(brand,i)).setNegativeButton("Cancelar",null).show();
   });
   StringBuilder terms=new StringBuilder(b.getText());
   for(String[] it:items)terms.append(" ").append(model(it));
   b.setTag(terms.toString().toLowerCase(Locale.ROOT));options.add(b);
  }
  filter.addTextChangedListener(new android.text.TextWatcher(){
   public void beforeTextChanged(CharSequence s,int start,int count,int after){}
   public void afterTextChanged(android.text.Editable e){}
   public void onTextChanged(CharSequence s,int start,int before,int count){
    String q=s.toString().trim().toLowerCase(Locale.ROOT);
    for(Button b:options)b.setVisibility(b.getTag().toString().contains(q)?View.VISIBLE:View.GONE);
   }
  });
 }
 String protocol(String id){return prefs.getString(id+"/protocol","NEC");}
 String carrier(String p){return p+"  ·  "+(Wire.frequency(p)/1000)+" kHz";}
 boolean transmit(String p,String data,int i){
  return transmit(p,data,i,labels[i]);
 }
 boolean transmit(String p,String data,int i,String label){
  try{
   ConsumerIrManager ir=getSystemService(ConsumerIrManager.class);
   if(ir==null||!ir.hasIrEmitter()){toast("Emissor IR indisponível.");return false;}
   String v=data.split(" +")[i];
   if(v.equals("-")){toast("Tecla sem código.");return false;}
   int hz=Wire.frequency(p);
   ConsumerIrManager.CarrierFrequencyRange[] ranges=ir.getCarrierFrequencies();
   if(ranges!=null&&ranges.length>0){
    boolean supported=false;
    for(ConsumerIrManager.CarrierFrequencyRange r:ranges)if(hz>=r.getMinFrequency()&&hz<=r.getMaxFrequency())supported=true;
    if(!supported){toast("Frequência não suportada pelo emissor.");return false;}
   }
   ir.transmit(hz,Wire.pulses(p,Long.parseLong(v,16)));
   status.setText("IR enviado  ·  "+label+"  ·  Confira o aparelho");return true;
  }catch(Exception e){toast("Falha ao transmitir infravermelho.");return false;}
 }
 void trial(String brand,int pos){
  List<String[]> list=catalog.get(brand);String[] item=list.get(pos);
  screen(brand+"  ·  "+(pos+1)+" de "+list.size());
  text(carrier(item[1])+"  ·  "+item[3].substring(item[3].lastIndexOf('/')+1).replace(".ir",""),16);
  status=text("Aponte para o aparelho ligado. Teste uma tecla e confira a resposta.",16);
  LinearLayout l=row();
  EditText name=new EditText(this);name.setSingleLine();name.setText(model(item));page.addView(name);
  Button save=button(row(),"Funcionou · salvar",true,()->{
   String n=name.getText().toString().trim();if(n.isEmpty()){name.setError("Dê um nome ao aparelho");return;}
   String id=UUID.randomUUID().toString();
   prefs.edit().putString(id+"/name",n).putBoolean(id+"/projector",projector).putString(id+"/type",IR).putString(id+"/protocol",item[1]).putString(id+"/data",item[2]).putString(id+"/origin",item[3]).apply();
   remote(id);
  });
  save.setEnabled(false);save.setAlpha(.45f);
  for(int i:new int[]{7,8,0,4})if(!item[2].split(" ")[i].equals("-"))button(l,labels[i],false,()->{
   if(transmit(item[1],item[2],i)){save.setEnabled(true);save.setAlpha(1);}
  });
  if(list.size()>1){btn("Próximo código",()->trial(brand,(pos+1)%list.size()));btn("Código anterior",()->trial(brand,(pos+list.size()-1)%list.size()));}
  btn("Trocar marca",this::brands);btn("Meus aparelhos",this::home);
 }
 void form(String type,String mac){
  current="form";screen(type);EditText name=field("Nome e local do aparelho");
  if(type.equals(WIFI))text("Use a mesma rede do aparelho. Consulte o IP no roteador. O código será solicitado ao parear.",16);
  if(type.equals(IR))text("Códigos NEC de 32 bits em hexadecimal, na ordem de transmissão. Separe por espaços, use - para omitir. Ordem: cima, esquerda, OK, direita, baixo, voltar, início, vol−, vol+.",16);
  EditText input=type.equals(BT)?null:field(type.equals(IR)?"9 códigos NEC":"IPv4 privado");
  if(type.equals(WIFI)&&!mac.isEmpty()){input.setText(mac);name.setText("Android TV "+mac);}
  if(type.equals(IR)&&!projector){
   btn("Preencher TCL · família 57E3",()->input.setText("57E39867 57E37887 57E354AB 57E3B44B 57E3CC33 57E36699 57E3C03F 57E308F7 57E3F00F"));
   btn("Preencher LG · família 20DF",()->input.setText("20DF02FD 20DFE01F 20DF22DD 20DF609F 20DF827D 20DF14EB 20DFC23D 20DFC03F 20DF40BF"));
  }
  button(row(),"Salvar perfil",true,()->{
   String n=name.getText().toString().trim(),v=input==null?mac:input.getText().toString().trim();
   if(n.isEmpty()||type.equals(WIFI)&&!Wire.local(v)||type.equals(IR)&&!Wire.validIR(v)){
    toast("Confira o nome e os dados do aparelho.");return;
   }
   String id=UUID.randomUUID().toString();
   prefs.edit().putString(id+"/name",n).putBoolean(id+"/projector",projector).putString(id+"/type",type).putString(id+"/data",v).apply();select(id);
  });btn("Cancelar",this::home);
 }
 void select(String id){
  stop();projector=projector(id);current=id;screen(get(id,"/name"));String t=get(id,"/type");
  text(t.equals(IR)?carrier(protocol(id)):t+"  ·  "+get(id,"/data"),16);
  text(t.equals(PjLink.TYPE)?"Estado e áudio por PJLink.":t.equals(IR)?"Aponte para o aparelho. Sem confirmação de entrega.":t.equals(BT)?"Setas e Enter. Voltar, Início e volume variam conforme a TV.":"Setas, OK, Voltar e Início. Volume depende da saída de áudio.",16);
  if(t.equals(IR)){
   status=text("Teste opcional por toque.",15);
   LinearLayout tests=row();
   String data=get(id,"/data");
   for(int i:new int[]{7,8,0,4})if(!data.split(" +")[i].equals("-"))button(tests,labels[i],false,()->transmit(protocol(id),data,i));
  }
  if(t.equals(Samsung.TYPE)||t.equals(Lg.TYPE))text("Experimental · Autorize na TV. Sem atalhos de aplicativos.",15);
  if(t.equals(WIFI)){
   EditText ip=field("IPv4");ip.setText(get(id,"/data"));
   btn(get(id,"/pin").isEmpty()?"Atualizar IP":"Verificar e usar IP",()->{
    String v=ip.getText().toString().trim();if(!Wire.local(v)){toast("IPv4 privado inválido.");return;}
    if(!get(id,"/pin").isEmpty()){remote(id,v);return;}
    prefs.edit().putString(id+"/data",v).apply();select(id);
   });
  }
  button(row(),t.equals(WIFI)&&get(id,"/pin").isEmpty()?"Parear por código":"Usar controle",true,()->remote(id));
  btn("Apagar perfil",()->removeProfiles(Collections.singletonList(id),false));
  btn("Meus aparelhos",this::home);
 }
 Panel panel;
 Button favoriteButton;
 void refreshFavorite(String id){
  if(panel!=null){panel.refresh();return;}
  String[] f=Wire.favorite(prefs.getAll(),id);
  favoriteButton.setText(f==null?"+ Favorito":f[0]);
 }
 void editFavorite(String id){
  String[] f=Wire.favorite(prefs.getAll(),id);
  LinearLayout box=new LinearLayout(this);box.setOrientation(1);box.setPadding(dp(20),0,dp(20),0);
  EditText name=new EditText(this),link=new EditText(this);
  name.setSingleLine();name.setHint("Nome do aplicativo");
  link.setSingleLine();link.setHint("Link HTTPS do aplicativo");
  link.setInputType(17);
  if(f!=null){name.setText(f[0]);link.setText(f[1]);}
  box.addView(name);box.addView(link);
  button(box,"Preencher Disney+",false,()->{name.setText("Disney+");link.setText("https://www.disneyplus.com");});
  AlertDialog.Builder builder=new AlertDialog.Builder(this).setTitle("Aplicativo favorito")
    .setMessage("Use um link que a TV reconheça. Para editar depois, segure o favorito.")
    .setView(box).setPositiveButton("Salvar",null).setNegativeButton("Cancelar",null);
  if(f!=null)builder.setNeutralButton("Limpar",(d,i)->{
   prefs.edit().remove(Wire.favoriteKey(id)).apply();refreshFavorite(id);
  });
  AlertDialog dialog=builder.show();
  dialog.getButton(-1).setOnClickListener(v->{
   String n=name.getText().toString().trim(),url=link.getText().toString().trim();
   if(n.isEmpty()||n.length()>24){name.setError("Use de 1 a 24 caracteres.");return;}
   if(!Wire.validLink(url)){link.setError("Informe um link HTTPS válido.");return;}
   prefs.edit().putString(Wire.favoriteKey(id),Wire.encodeFavorite(n,url)).apply();
   refreshFavorite(id);dialog.dismiss();
  });
 }
 void openApp(String id,String name,String link){
  if(id.equals("demo")){status.setText("Simulação  ·  "+name);return;}
  if(!WIFI.equals(get(id,"/type"))){toast("Atalhos exigem Android TV Remote compatível.");return;}
  Tv s=tv;
  if(s==null||!s.ready||s.closed){toast("Sem conexão ativa.");return;}
  if((s.w.features&Wire.APP_LINK)==0){toast("Esta TV não anunciou suporte a atalhos.");return;}
  keys.execute(()->{
   try{
    s.launch(link);
    runOnUiThread(()->{if(tv==s)toast("Pedido enviado. Confira a TV.");});
   }catch(Exception ex){s.failedWrite();runOnUiThread(()->{if(tv==s)toast("Não foi possível enviar o atalho.");});}
  });
 }
 void shortcuts(String id){
  LinearLayout first=row(),second=row();
  button(first,"Netflix",true,()->openApp(id,"Netflix",Wire.NETFLIX));
  button(first,"Prime Video",true,()->openApp(id,"Prime Video",Wire.PRIME));
  button(second,"YouTube",false,()->openApp(id,"YouTube",Wire.YOUTUBE));
  favoriteButton=button(second,"+ Favorito",false,()->{
   String[] f=Wire.favorite(prefs.getAll(),id);
   if(f==null)editFavorite(id);else openApp(id,f[0],f[1]);
  });
  favoriteButton.setSingleLine();favoriteButton.setEllipsize(android.text.TextUtils.TruncateAt.END);
  favoriteButton.setPadding(dp(6),0,dp(6),0);
  favoriteButton.setOnLongClickListener(v->{editFavorite(id);return true;});
  refreshFavorite(id);
 }
 void remote(String id){remote(id,get(id,"/data"));}
 void remote(String id,String data){
  stop();projector=projector(id);current=id;lastActiveProfile=id;boolean demo=id.equals("demo");String type=get(id,"/type");
  screen(demo?"Demonstração":get(id,"/name"));
  if(PjLink.TYPE.equals(type)){connections.pj(id);return;}
  status=text(demo?"Simulação local  ·  Toque nas teclas":"Conectando…",16);
  try{panel=new Panel(this,id,type);}catch(Exception unavailable){
  shortcuts(id);
  if(demo||WIFI.equals(type))btn("Teclado",()->keyboard(id));
  for(int[] group:new int[][]{{0},{1,2,3},{4},{5,6},{7,8}}){
   LinearLayout l=row();for(int i:group){Button k=button(l,labels[i],i==2,()->press(id,i));if(i!=2&&i!=6)repeating(k);}
  }
  btn(type.equals(IR)?"Trocar TV":"Desconectar e voltar",this::home);
  }
  if(demo)return;
  if(Samsung.TYPE.equals(type)||Lg.TYPE.equals(type)){vendor=new Vendor(this,id,data,Samsung.TYPE.equals(type));vendor.start();return;}
  if(type.equals(IR)){
   prefs.edit().putString("lastIR",id).apply();
   status.setText(carrier(protocol(id)));if(panel==null)btn("Testar outros códigos",this::brands);return;
  }
  if(type.equals(BT)){
   if(!permitted()){toast("Autorize Bluetooth em Adicionar aparelho.");home();return;}
   try{hid=new Hid(this,data,status::setText);}catch(Exception e){status.setText("Verifique o Bluetooth e o vínculo.");}return;
  }
  connectWifi(id,data,0);
 }
 void connectWifi(String id,String data,int attempt){
  try{
   retrying=false;
   String pin=prefs.getString(id+"/pin",null);
   if(attempt>0&&pin==null)return;
   Tv session=new Tv(id,data,pin);tv=session;
   new Thread(()->{
    try{
     if(session.pin==null){
      session.pair(()->runOnUiThread(()->ask(session)));
       runOnUiThread(()->{if(tv==session){prefs.edit().putString(id+"/pin",session.pin).apply();status.setText("Pareado · Ativando controle…");}});
     }
      session.control(()->runOnUiThread(()->{if(tv==session){
       if(!get(id,"/data").equals(data)){
        SharedPreferences.Editor edit=prefs.edit().putString(id+"/data",data);
        if(!get(id,"/service").isEmpty())edit.putString(id+"/name",get(id,"/service")+" · "+data);
        edit.apply();
       }
       status.setText("Conectado  ·  Wi-Fi");
      }}));
    }catch(Exception e){
      if(session.closed)return;
      int next=Wire.retryAttempt(attempt,session.readyAt,android.os.SystemClock.elapsedRealtime());
      int delay=Wire.retryDelay(next,session.pin!=null,session.mismatch,e);
      String reason=session.failure(e);
      session.close();runOnUiThread(()->{if(tv==session){
       if(codeDialog!=null)codeDialog.dismiss();
       if(delay>=0){
        retrying=true;
        status.setText("Wi-Fi interrompido · Reconectando "+(next+1)+"/4…");
        new Handler(Looper.getMainLooper()).postDelayed(()->{
         if(tv==session&&id.equals(current))connectWifi(id,data,next+1);
        },delay);
        return;
       }
       status.setText(reason);if(panel==null)btn("Voltar ao perfil",()->select(id));
      }});
    }
   }).start();
  }catch(Exception e){status.setText("Não foi possível abrir o armazenamento de chaves.");}
 }
 AlertDialog codeDialog,keyboardDialog;
 void reconnect(String id){
  if(!WIFI.equals(get(id,"/type"))||get(id,"/pin").isEmpty()){toast("Conclua o pareamento primeiro.");return;}
  if(tv!=null&&tv.mismatch){toast("Confira a identidade da TV no perfil.");return;}
  remote(id);
 }
 void keyboard(String id){
  if(keyboardDialog!=null)return;
  boolean demo="demo".equals(id);
  if(!demo&&!WIFI.equals(get(id,"/type"))){toast("Teclado disponível no Android TV por Wi-Fi.");return;}
  EditText input=new EditText(this);
  input.setSingleLine();input.setHint("Digite ou cole o texto");
  input.setImportantForAutofill(View.IMPORTANT_FOR_AUTOFILL_NO);
  input.setSaveEnabled(false);
  input.setImeOptions(android.view.inputmethod.EditorInfo.IME_ACTION_SEND|android.view.inputmethod.EditorInfo.IME_FLAG_NO_PERSONALIZED_LEARNING);
  AlertDialog dialog=new AlertDialog.Builder(this).setTitle("Teclado")
   .setMessage(demo?"Simulação local. Nenhum texto sai do celular.":"Selecione o campo de busca na TV antes de enviar. Evite senhas. Alguns apps não aceitam texto remoto.")
   .setView(input).setPositiveButton("Enviar",null).setNegativeButton("Fechar",null)
   .setNeutralButton("Apagar na TV",null).create();
  keyboardDialog=dialog;
  dialog.setOnDismissListener(d->{input.setText("");if(keyboardDialog==dialog)keyboardDialog=null;});
  dialog.getWindow().setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_STATE_ALWAYS_VISIBLE);
  dialog.show();input.requestFocus();
  repeating(dialog.getButton(-3));
  dialog.getButton(-3).setOnClickListener(v->{
   if(demo){status.setText("Simulação · Apagar");return;}
   sendKey(67);
  });
  dialog.getButton(-1).setOnClickListener(v->{
   String value=input.getText().toString();
   if(value.isEmpty()||value.length()>500){input.setError("Use de 1 a 500 caracteres.");return;}
   if(demo){status.setText("Simulação · Texto enviado");dialog.dismiss();return;}
   Tv s=tv;
   if(s==null||s.closed||!s.ready){input.setError("Sem conexão. Aguarde e envie novamente.");return;}
   if((s.w.features&Wire.IME)==0){input.setError("A TV não anunciou suporte a texto.");return;}
   dialog.getButton(-1).setEnabled(false);
   keys.execute(()->{
    try{
     s.typeText(value);
     runOnUiThread(()->{if(keyboardDialog==dialog){dialog.dismiss();toast("Texto enviado. Confira a TV.");}});
    }catch(Exception ex){
     s.failedWrite();
     runOnUiThread(()->{if(keyboardDialog==dialog){dialog.getButton(-1).setEnabled(true);input.setError("Confira a TV antes de repetir.");}});
    }
   });
  });
  input.setOnEditorActionListener((v,action,event)->{
   if(action!=android.view.inputmethod.EditorInfo.IME_ACTION_SEND)return false;
   if(dialog.getButton(-1).isEnabled())dialog.getButton(-1).performClick();return true;
  });
 }
 void repeating(Button key){
  final Runnable pulse=new Runnable(){
   public void run(){
    if(foreground&&key.isPressed()&&key.isAttachedToWindow()){
     key.performClick();key.postDelayed(this,190);
    }
   }
  };
  key.setOnLongClickListener(v->{
   if(!prefs.getBoolean("repeat",true))return false;
   key.removeCallbacks(pulse);pulse.run();return true;
  });
  key.setOnTouchListener((v,event)->{
   if(event.getActionMasked()!=MotionEvent.ACTION_MOVE)key.removeCallbacks(pulse);
   return false;
  });
 }
 void sendKey(int k){
  Tv s=tv;
  if(s==null||!s.ready||s.closed){toast("Sem conexão ativa.");return;}
  keys.execute(()->{try{s.press(k);}catch(Exception ex){s.failedWrite();}});
 }
 void ask(Tv session){
  if(tv!=session||session.closed)return;
  EditText e=new EditText(this);e.setHint("6 caracteres · 0–9 e A–F");e.setSingleLine();
  e.setInputType(android.text.InputType.TYPE_CLASS_TEXT|android.text.InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS);
  e.setImportantForAutofill(View.IMPORTANT_FOR_AUTOFILL_NO);
  codeDialog=new AlertDialog.Builder(this).setTitle("Código exibido na tela").setView(e)
   .setPositiveButton("Confirmar",null)
   .setNegativeButton("Cancelar",(d,w)->home()).setOnCancelListener(d->home()).show();
  codeDialog.getButton(-1).setOnClickListener(v->{
   String code=e.getText().toString().trim();
   if(!code.matches("[a-fA-F0-9]{6}")){e.setError("Digite seis caracteres de 0 a 9 ou A a F.");return;}
   session.codes.offer(code);e.setText("");codeDialog.dismiss();codeDialog=null;
  });
 }
 void press(String id,int i){
  int k=codes[i];
  if(id.equals("demo")){
   volume=Math.max(0,Math.min(100,volume+(k==24?1:k==25?-1:0)));
   status.setText("Simulação  ·  "+labels[i]+"  ·  Volume "+volume);return;
  }
  try{
   if(get(id,"/type").equals(IR)){
    transmit(protocol(id),get(id,"/data"),i);
   }else if(vendor!=null)vendor.press(i);
   else if(hid!=null)hid.press(k);
   else sendKey(k);
  }catch(Exception ex){toast("Não foi possível enviar a tecla.");}
 }
}













