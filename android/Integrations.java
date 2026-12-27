package brisa.controle;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import java.util.*;
import org.json.*;

public class Integrations{
 static int n;
 static void ok(boolean b){if(!b)throw new AssertionError(n);n++;}
 static String pj(String input,ByteArrayOutputStream sent,int action)throws Exception{
  return PjLink.exchange(new ByteArrayInputStream(input.getBytes(StandardCharsets.US_ASCII)),sent,"test",action);
 }
 public static void main(String[] args)throws Exception{
  String asset=Channel.SITE+"download/v0.8/BrisaControle-8.apk";
  String release=new JSONObject().put("tag_name","v0.8").put("draft",false).put("prerelease",false)
   .put("assets",new JSONArray().put(new JSONObject().put("name","BrisaControle-8.apk")
   .put("state","uploaded").put("browser_download_url",asset))).toString();
  ok(Channel.parse(release).code==8&&Channel.parse(release).url.equals(asset));
  for(String bad:new String[]{release.replace("github.com","example.org"),release.replace("false","true"),release.replace("uploaded","new"),release.replace("v0.8","../other")}){
   try{Channel.parse(bad);throw new AssertionError();}catch(IllegalArgumentException expected){n++;}
  }
  ByteArrayOutputStream sent=new ByteArrayOutputStream();
  ok(pj("PJLINK 0\r",sent,0).contains("autenticação")&&sent.size()==0);
  ok(pj("PJLINK 1 01234567\r%1POWR=1\r",sent,0).equals("Ligado"));
  ok(sent.toString("US-ASCII").matches("[0-9a-f]{32}%1POWR \\?\r"));
  sent.reset();
  ok(pj("PJLINK 1 12345678\r%2SVOL=OK\r",sent,2).contains("aceito"));
  ok(sent.toString("US-ASCII").endsWith("%2SVOL 1\r"));
  ok(pj("PJLINK 1 12345678\rPJLINK ERRA\r",sent,0).contains("recusada"));
  ok(pj("PJLINK 1 12345678\r%2SVOL=ERR1\r",sent,1).contains("não suportado"));
  for(String st:new String[]{Samsung.ST,Lg.ST}){
   ok(Ssdp.matches(st,"HTTP/1.1 200 OK\r\nST: "+st+"\r\n"));
   ok(!Ssdp.matches(st,"HTTP/1.1 200 OK\r\nST: other\r\n"));
  }
  ok(Samsung.authorized(new JSONObject("{\"event\":\"ms.channel.connect\",\"data\":{\"token\":\"T\"}}")).equals("T"));
  try{Samsung.authorized(new JSONObject("{\"event\":\"ms.channel.unauthorized\"}"));throw new AssertionError();}catch(SecurityException expected){n++;}
  ok(Samsung.path("A&B").endsWith("&token=A%26B"));
  for(int i=0;i<9;i++)ok(new JSONObject(Samsung.key(i)).getJSONObject("params").getString("DataOfCmd").startsWith("KEY_"));
  ok(!new JSONObject(Lg.register("")).getJSONObject("payload").has("client-key"));
  ok(new JSONObject(Lg.register("X")).getJSONObject("payload").getString("client-key").equals("X"));
  ok(new JSONObject(Lg.request("1",8)).getString("uri").equals("ssap://audio/volumeUp"));
  ok(Lg.button(2).equals("type:button\nname:ENTER\n\n"));
  ok(Lg.pointer("192.168.1.10","wss://192.168.1.10:3001/path").equals("/path"));
  for(String url:new String[]{"ws://192.168.1.10:3001/path","wss://example.org:3001/path","wss://192.168.1.10:9001/path"}){
   try{Lg.pointer("192.168.1.10",url);throw new AssertionError();}catch(SecurityException expected){n++;}
  }
  ok(Roku.SOURCE.startsWith("https://developer.roku.com/"));
  for(String family:new String[]{"tvs","projectors"}){
   List<String> entries=Files.readAllLines(Paths.get("assets/"+family+"-models.tsv"));
   ok(entries.size()==(family.equals("tvs")?297:100));
   for(String entry:entries){
    String[] row=entry.split("\t");ok(Wire.validIR(row[2]));
    for(String v:row[2].split(" "))if(!v.equals("-")){
     int[] signal=Wire.pulses(row[1],Long.parseLong(v,16));
     ok(signal.length%2==1&&Arrays.stream(signal).min().getAsInt()>0&&Arrays.stream(signal).sum()<2000000);
    }
    if(row[3].equals("HY300.ir"))ok(row[2].equals("00FFC03F 00FF708F 00FFE01F 00FF58A7 00FF40BF 00FF3AC5 00FF12ED 00FF1AE5 00FFD02F"));
    if(row[3].startsWith("HY320"))ok(row[2].startsWith("- - - - - - - "));
   }
  }
  int extended=0;
  for(String line:Files.readAllLines(Paths.get("assets/extra.tsv"))){
   String[] item=line.split("\t"),row=item[2].split(" ");
   ok(row.length==8);
   if(item[0].endsWith("TCL_43S446.ir"))ok(row[0].equals("00F3F0C0")&&row[1].equals("00F2A0D5"));
   for(String value:row)if(!value.equals("-")){
    int[] pulse=Wire.pulses(item[1],Long.parseLong(value,16));
    ok(value.matches("[0-9A-F]{8}")&&pulse.length%2==1&&Arrays.stream(pulse).min().getAsInt()>0);
   }
   extended++;
  }
  ok(extended==386);
  System.out.println(n+" checks OK (PJLink, Samsung, LG, Roku policy, SSDP, IR)");
 }
}

