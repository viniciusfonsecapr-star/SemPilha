package brisa.controle;
import java.util.*;
import java.io.*;
final class ExtraKeys {
 static final String[] names={"Mudo","Energia","Reproduzir ou pausar","Retroceder","Avançar","Entradas / HDMI","Canal anterior","Próximo canal"};
 static final int[] android={164,26,85,89,90,178,167,166};
 static final String NONE="- - - - - - - -";
 static String common(String a,String b){
  if(a==null)return b;
  String[] left=a.split(" "),right=b.split(" ");
  for(int i=0;i<8;i++)if(!left[i].equals(right[i]))left[i]="-";
  return String.join(" ",left);
 }
 static String lookup(Main a,String id){
  if(!a.get(id,"/type").equals(Main.IR))return NONE;
  String p=a.protocol(id),data=a.get(id,"/data"),origin=a.get(id,"/origin");
  Map<String,String> extra=new HashMap<>();
  try{
   try(BufferedReader r=reader(a,"extra.tsv")){
    for(String line;(line=r.readLine())!=null;){
     String[] row=line.split("\t");if(row[1].equals(p))extra.put(row[0],row[2]);
    }
   }
   if(!origin.isEmpty())return extra.getOrDefault(origin,NONE);
   String result=null;
   try(BufferedReader r=reader(a,a.projector(id)?"projectors-models.tsv":"tvs-models.tsv")){
    for(String line;(line=r.readLine())!=null;){
     String[] row=line.split("\t");
     if(row[1].equals(p)&&row[2].equals(data))result=common(result,extra.getOrDefault(row[3],NONE));
    }
   }
   return result==null?NONE:result;
  }catch(Exception e){return NONE;}
 }
 static BufferedReader reader(Main a,String name)throws IOException{
  return new BufferedReader(new InputStreamReader(a.getAssets().open(name),"UTF-8"));
 }
}
