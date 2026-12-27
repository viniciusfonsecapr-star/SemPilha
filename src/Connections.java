package brisa.controle;
import android.widget.*;
import android.view.View;
import java.util.UUID;

final class Connections {
 final Main a;
 Ssdp scan; PjLink session;
 Connections(Main a){this.a=a;}
 void close(){if(scan!=null)scan.close();if(session!=null)session.close();session=null;scan=null;}
 void choose(boolean projector){
  a.stop();a.current="add";a.projector=projector;
  if(a.showHub(projector?"projector":"tv"))return;
  a.screen(projector?"Adicionar projetor":"Adicionar TV");
  Look.card(a,"Sem Wi-Fi","Use o emissor infravermelho do celular e escolha um modelo ou teste uma família de códigos.");
  a.button(a.row(),"Infravermelho · Offline",true,a::brands);
  a.text("Android TV / Google TV",18);
  a.btn("Wi-Fi · Buscar aparelhos",a::discover);
  a.btn("Wi-Fi · IP manual",()->a.form(Main.WIFI,""));
  a.text("Espelhamento de tela ou Android comum não garantem controle remoto.",15);
  a.text("Outras conexões",18);
  if(projector)a.btn("PJLink · IP e senha",()->manual(PjLink.TYPE));
  else{
   a.btn(Samsung.TYPE,()->manual(Samsung.TYPE));
   a.btn(Lg.TYPE,()->manual(Lg.TYPE));
   a.btn("Roku · Opções",()->new android.app.AlertDialog.Builder(a).setTitle("Roku").setMessage(Roku.HELP)
    .setPositiveButton("Ver infravermelho",(d,w)->a.brands()).setNegativeButton("Voltar",null).show());
  }
  a.btn("Bluetooth · Teclado",a::bluetooth);a.btn("Voltar",a::home);
 }
 void manual(String type){
  a.stop();a.current="manual";a.screen(type);
  boolean pj=type.equals(PjLink.TYPE);
  a.text(pj?"Use o IP de um projetor com autenticação PJLink clássica habilitada.":"Experimental · Confirme o endereço na TV antes de autorizar. Use apenas em rede confiável.",15);
  EditText name=a.field("Nome do aparelho"),ip=a.field("IPv4 privado");
  a.button(a.row(),"Salvar perfil",true,()->{
   String address=ip.getText().toString().trim(),label=name.getText().toString().trim();
   if(!Wire.local(address)){ip.setError("Confira o IPv4 privado.");return;}
   String id=UUID.randomUUID().toString();
   a.prefs.edit().putString(id+"/name",label.isEmpty()?type+" · "+address:label).putString(id+"/data",address)
    .putString(id+"/type",type).putBoolean(id+"/projector",pj).apply();
   a.select(id);
  });
  a.btn("Voltar",()->choose(pj));
  if(pj)return;
  TextView notice=a.text("Selecione um resultado para preencher o IP.",15);
  a.btn("Procurar por SSDP",()->{
   if(scan!=null)scan.close();
   Ssdp s=new Ssdp();scan=s;notice.setText("Buscando por 5 segundos…");
   new Thread(()->{
    try{
     s.find(type.equals(Samsung.TYPE)?Samsung.ST:Lg.ST,address->a.runOnUiThread(()->{
      if(scan==s)a.btn(type+" · "+address,()->ip.setText(address));
     }));
     a.runOnUiThread(()->{if(scan==s)notice.setText("Busca concluída. Se necessário, digite o IP.");});
    }catch(Exception ex){a.runOnUiThread(()->{if(scan==s)notice.setText("Busca indisponível. Digite o IP.");});}
   }).start();
  });
 }
 void pj(String id){
  PjLink target=new PjLink();session=target;
  a.text("PJLink · Use uma rede privada confiável. A senha não será salva. Volume exige Classe 2.",15);
  EditText pass=a.field("Senha PJLink");pass.setInputType(129);pass.setImportantForAutofill(View.IMPORTANT_FOR_AUTOFILL_NO);
  a.status=a.text("Escolha uma ação.",16);
  boolean[] busy={false};
  for(int j=0;j<PjLink.labels.length;j++){
   int i=j;
   a.btn(PjLink.labels[i],()->{
    if(busy[0])return;
    String secret=pass.getText().toString();
    if(!secret.matches("[ -~]{1,32}")){pass.setError("Informe a senha PJLink.");return;}
    busy[0]=true;a.status.setText("Aguardando resposta…");
    a.keys.execute(()->{
     String result;
     try{result=target.request(a.get(id,"/data"),secret,i);}
     catch(Exception ex){result="Sem resposta válida na porta 4352.";}
     String finalResult=result;
     a.runOnUiThread(()->{if(session==target){busy[0]=false;a.status.setText(finalResult);}});
    });
   });
  }
  a.btn("Voltar",a::home);
 }
}

