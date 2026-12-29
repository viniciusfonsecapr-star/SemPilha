package brisa.controle;
import com.google.protobuf.*;
import java.io.*;
import java.util.*;
import java.security.*;
import java.security.interfaces.RSAPublicKey;
import java.math.BigInteger;

class Wire { static boolean local(String ip){
  String[] a=ip.split("[.]",-1);if(a.length!=4)return false;
  for(String n:a)if(!n.matches("0|[1-9][0-9]{0,2}")||Integer.parseInt(n)>255)return false;
  int b=Integer.parseInt(a[1]);
  return a[0].equals("10")||a[0].equals("192")&&b==168||a[0].equals("172")&&b>=16&&b<=31;
 }
 static boolean validIR(String v){
  return v.matches("(?i)([a-f0-9]{8}|-)( +([a-f0-9]{8}|-)){8}")&&v.matches(".*[a-fA-F0-9].*");
 }
 static boolean matches(String saved,String actual){
  return saved==null||saved.equals(actual);
 }
 static byte[] msg(Object... fields)throws IOException {
  ByteArrayOutputStream b=new ByteArrayOutputStream();
  CodedOutputStream out=CodedOutputStream.newInstance(b);
  for(int i=0;i<fields.length;i+=2){
   int tag=(Integer)fields[i]; Object v=fields[i+1];
   if(v instanceof Integer)out.writeUInt32(tag,(Integer)v);
   else if(v instanceof String)out.writeString(tag,(String)v);
   else out.writeByteArray(tag,(byte[])v);
  }
  out.flush();return b.toByteArray();
 }
 static Map<Integer,Object> parse(byte[] b)throws IOException{
  Map<Integer,Object> m=new HashMap<>();
  CodedInputStream in=CodedInputStream.newInstance(b);
  for(int t;(t=in.readTag())!=0;){
   if((t&7)==0)m.put(t>>>3,in.readUInt32());
   else if((t&7)==2)m.put(t>>>3,in.readByteArray());
   else if(!in.skipField(t))throw new IOException();
  }return m;
 }
 static synchronized void send(OutputStream out,byte[] b)throws IOException{
  CodedOutputStream c=CodedOutputStream.newInstance(out);c.writeByteArrayNoTag(b);c.flush();out.flush();
 }
 static Map<Integer,Object> read(InputStream in)throws IOException{
  int first=in.read();if(first<0)throw new EOFException();int n=CodedInputStream.readRawVarint32(first,in);
  if(n<=0||n>262144)throw new IOException();
  byte[] b=new byte[n];new DataInputStream(in).readFully(b);return parse(b);
 }
 static byte[] key(int k)throws IOException{return msg(10,msg(1,k,2,3));}
 static byte[] pairing(int t,byte[] b)throws IOException{return msg(1,2,2,200,t,b);}
 static void expect(InputStream in,int t)throws IOException{
  Map<Integer,Object> m=read(in);
  if(!Integer.valueOf(200).equals(m.get(2))||!m.containsKey(t))throw new IOException();
 }
 static void begin(InputStream in,OutputStream out)throws IOException{
  begin(in,out,s->{});
 }
 static String error(String stage,Exception e){
  if(e instanceof java.net.SocketTimeoutException)return stage+" · Tempo esgotado. Tente novamente.";
  if(e instanceof java.net.ConnectException)return stage+" · Conexão recusada. Confira o IP e o serviço Android TV Remote.";
  if(stage.equals("Verificação do código"))return "Código não confere. Solicite outro e confira os seis caracteres.";
  if(stage.startsWith("TLS"))return stage+" · Falha na autenticação segura. Confira o serviço da TV.";
  if(stage.startsWith("Chave"))return stage+" · Android não conseguiu usar a chave deste perfil.";
  if(e instanceof EOFException)return stage+" · A TV encerrou a conexão.";
  return stage+" · Falha de comunicação. Volte e tente novamente.";
 }
 static void begin(InputStream in,OutputStream out,java.util.function.Consumer<String> step)throws IOException{
  step.accept("Pedido de pareamento");
  send(out,pairing(10,msg(1,"atvremote",2,"Brisa Controle")));expect(in,11);
  byte[] encoding=msg(1,3,2,6);
  step.accept("Opções de pareamento");
  send(out,pairing(20,msg(1,encoding,3,1)));expect(in,20);
  step.accept("Solicitação do código");
  send(out,pairing(30,msg(1,encoding,2,1)));expect(in,31);
 }
 static byte[] secret(String pin,RSAPublicKey client,RSAPublicKey tv)throws Exception{
  if(!pin.matches("[a-fA-F0-9]{6}"))throw new IOException();
  MessageDigest hash=MessageDigest.getInstance("SHA-256");
  for(RSAPublicKey k:new RSAPublicKey[]{client,tv})
   for(BigInteger v:new BigInteger[]{k.getModulus(),k.getPublicExponent()}){
    byte[] b=v.toByteArray();int start=b[0]==0?1:0;hash.update(b,start,b.length-start);
   }
  int code=Integer.parseInt(pin,16);
  hash.update((byte)(code>>8));hash.update((byte)code);
  byte[] s=hash.digest();if((s[0]&255)!=(code>>>16))throw new IOException();return s;
 }
 static final int APP_LINK=512;
 static final String NETFLIX="netflix://", PRIME="https://app.primevideo.com", YOUTUBE="https://www.youtube.com";
 static boolean validLink(String link){
  try{
   java.net.URI u=new java.net.URI(link);
   return link.length()<=1024&&"https".equalsIgnoreCase(u.getScheme())&&u.getHost()!=null&&u.getUserInfo()==null;
  }catch(Exception e){return false;}
 }
 static String favoriteKey(String profile){return profile+"/favorite";}
 static Set<String> profileFields(Map<String,?> values,Collection<String> ids){
  Set<String> fields=new HashSet<>();
  for(String k:values.keySet()){
   int slash=k.indexOf('/');
   if(slash>0&&ids.contains(k.substring(0,slash)))fields.add(k);
  }
  if(ids.contains(values.get("lastIR")))fields.add("lastIR");
  return fields;
 }
 static String encodeFavorite(String name,String link){
  if(name.trim().isEmpty()||name.length()>24||name.contains("\n")||!validLink(link))throw new IllegalArgumentException();
  return name+"\n"+link;
 }
 static String[] favorite(Map<String,?> data,String profile){
  Object value=data.get(favoriteKey(profile));
  if(!(value instanceof String))return null;
  String[] pair=((String)value).split("\n",2);
  return pair.length==2&&validLink(pair[1])?pair:null;
 }
 byte[] launch(String link)throws IOException{
  if((features&APP_LINK)==0||!(NETFLIX.equals(link)||validLink(link)))throw new IOException();
  return msg(90,msg(1,link));
 }
 static final int IME=4;
 static final int KEY_SEARCH=84;
 volatile int features;
 private int ime,field;
 private boolean hasIme,hasField;
 void type(OutputStream out,String value)throws IOException{
  send(out,text(value));
 }
 void search(OutputStream out,String value)throws IOException{
  send(out,text(value));
  send(out,key(KEY_SEARCH)); // Android KEYCODE_SEARCH (evita clicar em tecla focada do teclado virtual da TV)
 }
 synchronized byte[] text(String value)throws IOException{
  if((features&IME)==0||value.isEmpty()||value.length()>500)throw new IOException();
  int length=value.codePointCount(0,value.length());
  return msg(21,msg(1,ime,2,field,3,msg(1,1,2,msg(1,length,2,length,3,value))));
 }
 private synchronized void focus(int type,byte[] data)throws IOException{
  Map<Integer,Object> p=parse(data);
  if(type==21){
   if(!hasIme)ime=(int)p.getOrDefault(1,0);
   if(!hasField)field=(int)p.getOrDefault(2,0);
   return;
  }
  if(type==20){
   ime=(int)parse((byte[])p.getOrDefault(1,new byte[0])).getOrDefault(1,0);
   hasIme=ime!=0;
  }
  if(type==20||p.containsKey(2)){
   field=(int)parse((byte[])p.getOrDefault(2,new byte[0])).getOrDefault(1,0);
   hasField=type==22||field!=0;
  }
 }
 static int retryAttempt(int attempt,long readyAt,long now){
  return readyAt>=0&&now-readyAt>=30000?0:attempt;
 }
 static int retryDelay(int attempt,boolean pinned,boolean mismatch,Exception e){
  if(!pinned||mismatch||attempt<0||attempt>=4||!(e instanceof IOException)
     ||e instanceof javax.net.ssl.SSLHandshakeException)return -1;
  return 1000<<attempt;
 }
 boolean process(Map<Integer,Object> m,OutputStream out)throws IOException{
  if(m.containsKey(1)){
   features=(115|APP_LINK|IME) & (int)parse((byte[])m.get(1)).get(1);
   if((features&2)==0)throw new IOException();
   send(out,msg(1,msg(1,features,2,msg(3,1,4,"1",5,"atvremote",6,"1.0.0"))));
  }else if(m.containsKey(2)&&features!=0){
   send(out,msg(2,msg(1,features)));return true;
  }else if(m.containsKey(8))send(out,msg(9,msg(1,parse((byte[])m.get(8)).getOrDefault(1,0))));
  else if(m.containsKey(3))throw new IOException();
  else for(int type:new int[]{20,21,22})if(m.get(type) instanceof byte[])focus(type,(byte[])m.get(type));
  return false;
 }
 static int frequency(String protocol){return protocol.startsWith("SIRC")?40000:38000;}
 static int[] pulses(String protocol,long code){
  if(protocol.startsWith("SIRC")){
   int n=protocol.equals("SIRC")?12:Integer.parseInt(protocol.substring(4));
   int[] p=new int[3*(2*n+2)-1];
   int j=0;
   for(int frame=0;frame<3;frame++){
    p[j++]=2400;p[j++]=600;int duration=3000;
    for(int i=n-1;i>=0;i--){
     int mark=(code&(1L<<i))==0?600:1200;
     p[j++]=mark;duration+=mark;
     if(i>0){p[j++]=600;duration+=600;}
    }
    if(frame<2)p[j++]=45000-duration;
   }
   return p;
  }
  if(protocol.equals("RCA")){
   int[] p=new int[51];p[0]=p[1]=4000;
   for(int i=0;i<24;i++){p[2+i*2]=500;p[3+i*2]=(code&(1L<<(23-i)))==0?1000:2000;}
   p[50]=500;return p;
  }
  int[] p=nec(code);
  if(protocol.equals("Samsung32"))p[0]=4500;
  return p;
 }
 static int[] nec(long code){
  int[] p=new int[67];p[0]=9000;p[1]=4500;
  for(int i=0;i<32;i++){p[2+i*2]=560;p[3+i*2]=(code&(1L<<(31-i)))==0?560:1690;}
  p[66]=560;return p;
 }
}


