package brisa.controle;
import java.io.*;
import java.security.*;
import java.security.interfaces.*;
import java.util.*;
import static brisa.controle.Wire.*;

public class Test {
 static int count;
 static void ok(boolean value){if(!value)throw new AssertionError(count);count++;}
 interface Trial{void run()throws Exception;}
 static void reject(Trial t)throws Exception{
  try{t.run();throw new AssertionError(count);}catch(IOException expected){count++;}
 }
 static ByteArrayInputStream input(byte... b){return new ByteArrayInputStream(b);}
 public static void main(String[] args)throws Exception{
  ByteArrayOutputStream tv=new ByteArrayOutputStream(),app=new ByteArrayOutputStream();
  for(int t:new int[]{11,20,31})send(tv,pairing(t,new byte[0]));
  begin(input(tv.toByteArray()),app);
  InputStream packets=input(app.toByteArray());
  for(int t:new int[]{10,20,30})expect(packets,t);
  reject(()->begin(input(),app));
  reject(()->read(input((byte)3,(byte)1)));
  reject(()->read(input((byte)128,(byte)128,(byte)32)));
  reject(()->read(new InputStream(){public int read()throws IOException{throw new java.net.SocketTimeoutException();}}));
  tv.reset();send(tv,msg(1,2,2,402,41,msg()));
  reject(()->expect(input(tv.toByteArray()),41));
  KeyPairGenerator g=KeyPairGenerator.getInstance("RSA");g.initialize(2048);
  RSAPublicKey a=(RSAPublicKey)g.generateKeyPair().getPublic(),b=(RSAPublicKey)g.generateKeyPair().getPublic();
  MessageDigest h=MessageDigest.getInstance("SHA-256");
  for(RSAPublicKey k:new RSAPublicKey[]{a,b}){
   h.update(k.getModulus().toByteArray(),1,256);h.update(new byte[]{1,0,1});
  }
  byte[] proof=h.digest(new byte[]{0x12,0x34});
  ok(Arrays.equals(proof,secret(String.format("%02x1234",proof[0]),a,b)));
  reject(()->secret(String.format("%02x1234",(byte)~proof[0]),a,b));
  reject(()->secret("00000Z",a,b));
  Wire w=new Wire();app.reset();
  ok(!w.process(parse(msg(1,msg(1,115))),app));
  ok(w.process(parse(msg(2,msg(1,115))),app));
  app.reset();w.process(parse(msg(8,msg(1,123))),app);
  ok(Arrays.equals(app.toByteArray(),new byte[]{4,74,2,8,123}));
  ok(Arrays.equals(key(23),new byte[]{82,4,8,23,16,3}));
  reject(()->w.process(parse(msg(3,msg())),app));
  ok(matches("TV-A","TV-A")&&!matches("TV-B","TV-A"));
  ok(local("192.168.1.10")&&!local("192.168.1.999")&&!local("example.org")&&!local("192.0.2.1"));
  ok(!validIR("- - - - - - - - -")&&!validIR("XXXX")&&validIR("57E39867 - - - - - - - -"));
  int[] p=nec(0x57E39867L);ok(p.length==67&&p[0]==9000&&p[1]==4500&&p[66]==560);
  long bits=0;for(int i=3;i<67;i+=2)bits=bits*2+(p[i]==1690?1:0);
  ok(bits==0x57E39867L);
  reject(()->w.launch(NETFLIX));
  app.reset();
  w.process(parse(msg(1,msg(1,1023))),app);
  ok(w.features==631);
  Wire imeTest=new Wire();
  reject(()->imeTest.text("a"));
  imeTest.process(parse(msg(1,msg(1,7))),app);
  reject(()->imeTest.text(""));
  imeTest.process(parse(msg(21,msg(1,7,2,8))),app);
  byte[] expected={(byte)170,1,21,8,7,16,8,26,15,8,1,18,11,8,3,16,3,26,5,97,(byte)195,(byte)167,(byte)195,(byte)163};
  ok(Arrays.equals(imeTest.text("açã"),expected));
  ByteArrayOutputStream typed=new ByteArrayOutputStream();
  reject(()->imeTest.type(typed,""));
  ok(typed.size()==0);
  imeTest.type(typed,"açã");
  ByteArrayInputStream typedSent=new ByteArrayInputStream(typed.toByteArray());
  ok(Arrays.equals((byte[])read(typedSent).get(21),(byte[])parse(expected).get(21)));
  ok(typedSent.available()==0);
  ByteArrayOutputStream search=new ByteArrayOutputStream();
  reject(()->imeTest.search(search,""));
  ok(search.size()==0);
  imeTest.search(search,"açã");
  ByteArrayInputStream sent=new ByteArrayInputStream(search.toByteArray());
  ok(Arrays.equals((byte[])read(sent).get(21),(byte[])parse(expected).get(21)));
  ok(Arrays.equals((byte[])read(sent).get(10),msg(1,KEY_SEARCH,2,3)));
  ok(sent.available()==0);
  imeTest.process(parse(msg(20,msg(1,msg(1,9),2,msg(1,10)))),app);
  imeTest.process(parse(msg(22,msg(2,msg(1,11)))),app);
  imeTest.process(parse(msg(21,msg(1,1,2,2))),app);
  Map<Integer,Object> counters=parse((byte[])parse(imeTest.text("oi")).get(21));
  ok(counters.get(1).equals(9)&&counters.get(2).equals(11));
  ok(retryDelay(0,true,false,new EOFException())==1000);
  ok(retryAttempt(4,-1,70000)==4);
  ok(retryAttempt(4,60000,70000)==4);
  ok(retryAttempt(4,40000,70000)==0);
  ok(retryDelay(3,true,false,new java.net.SocketTimeoutException())==8000);
  ok(retryDelay(4,true,false,new IOException())<0);
  ok(retryDelay(0,false,false,new IOException())<0);
  ok(retryDelay(0,true,true,new IOException())<0);
  ok(retryDelay(0,true,false,new javax.net.ssl.SSLHandshakeException("test"))<0);
  ok(Arrays.equals(w.launch(NETFLIX),new byte[]{(byte)210,5,12,10,10,110,101,116,102,108,105,120,58,47,47}));
  for(String link:new String[]{PRIME,YOUTUBE,"https://www.disneyplus.com"}){
   byte[] inner=(byte[])parse(w.launch(link)).get(90);
   ok(link.equals(new String((byte[])parse(inner).get(1),"UTF-8")));
  }
  reject(()->w.launch("intent://bad"));
  ok(!validLink("http://example.com")&&!validLink("https://a@b.com")&&!validLink("https://"));
  Map<String,String> prefs=new HashMap<>();
  ok(favorite(prefs,"a")==null);
  prefs.put(favoriteKey("a"),encodeFavorite("Disney+","https://www.disneyplus.com"));
  ok(favorite(new HashMap<>(prefs),"a")[0].equals("Disney+")&&favorite(prefs,"b")==null);
  prefs.put(favoriteKey("b"),encodeFavorite("Outro",PRIME));
  prefs.put(favoriteKey("a"),encodeFavorite("Novo",YOUTUBE));
  ok(favorite(prefs,"a")[1].equals(YOUTUBE));
  prefs.remove(favoriteKey("a"));
  ok(favorite(prefs,"a")==null&&favorite(prefs,"b")[1].equals(PRIME));
  int profiles=0;
  for(String line:java.nio.file.Files.readAllLines(java.nio.file.Paths.get("assets/tvs.tsv"))){
   String[] item=line.split("\t");
   if(!validIR(item[2]))throw new AssertionError(line);
   for(String v:item[2].split(" "))if(!v.equals("-")){
    int[] pattern=pulses(item[1],Long.parseLong(v,16));
    if(pattern.length%2==0||Arrays.stream(pattern).min().getAsInt()<1||Arrays.stream(pattern).sum()>2000000)throw new AssertionError(line);
   }
   profiles++;
  }
  ok(profiles==120);
  int[] rca=pulses("RCA",0xf2f0d0);
  ok(rca.length==51&&rca[0]==4000&&rca[1]==4000&&rca[3]==2000&&rca[11]==1000);
  ok(pulses("Samsung32",0xe0e0e01fL)[0]==4500);
  ok(frequency("SIRC")==40000&&frequency("RCA")==38000);
  ok(pulses("SIRC",0x490).length==77);
  ok(Arrays.equals(pulses("NECext",0x57e3f00f),nec(0x57e3f00f)));
  Map<String,String> saved=new HashMap<>();
  for(String id:new String[]{"one","two"})for(String field:new String[]{"name","pin","data","protocol","favorite","service"})saved.put(id+"/"+field,"x");
  saved.put("lastIR","two");saved.put("demo/favorite","demo");
  ok(profileFields(saved,Collections.emptyList()).isEmpty());
  Set<String> one=profileFields(saved,Collections.singletonList("one"));
  ok(one.size()==6&&one.contains("one/pin")&&one.contains("one/favorite")&&!one.contains("lastIR"));
  ok(profileFields(saved,Collections.singletonList("two")).contains("lastIR"));
  saved.keySet().removeAll(profileFields(saved,Arrays.asList("one","two")));
  ok(saved.size()==1&&saved.containsKey("demo/favorite"));
  ok(error("TLS · porta 6467",new javax.net.ssl.SSLException("secret")).contains("6467"));
  ok(!error("Verificação do código",new IOException("secret")).contains("secret"));
  ok(error("Rede",new java.net.SocketTimeoutException()).contains("Tempo esgotado"));
  // Monetization & Channel checks
  long t0=1764590400000L;
  Monetization.Status s0=Monetization.evaluate(t0,t0,t0,"","auto");
  ok("TRIAL_ACTIVE".equals(s0.tier)&&!s0.showAds&&s0.daysRemaining==7&&!s0.simulated);
  Monetization.Status s65=Monetization.evaluate(t0,t0,t0+(long)(6.5*Monetization.DAY_MS),"","auto");
  ok("TRIAL_ACTIVE".equals(s65.tier)&&!s65.showAds&&s65.daysRemaining==1);
  Monetization.Status s7=Monetization.evaluate(t0,t0,t0+Monetization.TRIAL_MS,"","auto");
  ok("FREE_WITH_ADS".equals(s7.tier)&&s7.showAds&&s7.daysRemaining==0);
  Monetization.Status sRoll=Monetization.evaluate(t0,t0+8*Monetization.DAY_MS,t0+Monetization.DAY_MS,"","auto");
  ok("FREE_WITH_ADS".equals(sRoll.tier)&&sRoll.showAds&&sRoll.daysRemaining==0);
  ok("PREMIUM_ACTIVE".equals(Monetization.evaluate(t0,t0+9*Monetization.DAY_MS,t0+9*Monetization.DAY_MS,"","premium").tier));
  ok(Monetization.evaluate(t0,t0,t0,"","ads").showAds);
  ok(!Monetization.evaluate(t0,t0+9*Monetization.DAY_MS,t0+9*Monetization.DAY_MS,"","trial").showAds);
  // Real ECDSA P-256 SP1 verification using IEEE P1363 64-byte signature converted to DER
  KeyPairGenerator ecg=KeyPairGenerator.getInstance("EC");ecg.initialize(new java.security.spec.ECGenParameterSpec("secp256r1"));
  KeyPair ecp=ecg.generateKeyPair(),otherEc=ecg.generateKeyPair();
  String ecPub=Base64.getEncoder().encodeToString(ecp.getPublic().getEncoded());
  String lifeJson="{\"v\":1,\"plan\":\"premium\",\"sub\":\"vip@sempilha.app\",\"iat\":"+t0+",\"exp\":null}";
  String expJson="{\"v\":1,\"plan\":\"premium\",\"sub\":\"exp@sempilha.app\",\"iat\":"+t0+",\"exp\":"+(t0+5*Monetization.DAY_MS)+"}";
  String lifeTok=signP1363(ecp.getPrivate(),lifeJson);
  String expTok=signP1363(ecp.getPrivate(),expJson);
  ok(Monetization.verifyToken(lifeTok,t0+100*Monetization.DAY_MS,ecPub));
  ok("PREMIUM_ACTIVE".equals(Monetization.evaluate(t0,t0+100*Monetization.DAY_MS,t0+100*Monetization.DAY_MS,lifeTok,"auto",ecPub).tier));
  ok(Monetization.verifyToken(expTok,t0+Monetization.DAY_MS,ecPub));
  ok(!Monetization.verifyToken(expTok,t0+6*Monetization.DAY_MS,ecPub));
  ok(!Monetization.verifyToken(lifeTok,t0,Base64.getEncoder().encodeToString(otherEc.getPublic().getEncoded())));
  String[] tp=lifeTok.split("\\.");
  ok(!Monetization.verifyToken(tp[0]+"."+(tp[1].startsWith("A")?"B":"A")+tp[1].substring(1)+"."+tp[2],t0,ecPub));
  ok(!Monetization.verifyToken(tp[0]+"."+tp[1]+"."+(tp[2].startsWith("A")?"B":"A")+tp[2].substring(1),t0,ecPub));
  ok(!Monetization.verifyToken("SP1.bad",t0,ecPub)&&!Monetization.verifyToken("",t0,ecPub));
  // Refresh ID & shouldRefresh checks
  String subJson="{\"v\":1,\"plan\":\"premium\",\"sub\":\"ass@sempilha.app\",\"rid\":\"sub_12345\",\"iat\":"+t0+",\"exp\":"+(t0+5*Monetization.DAY_MS)+"}";
  String subTok=signP1363(ecp.getPrivate(),subJson);
  ok("sub_12345".equals(Monetization.extractRefreshId(subTok,ecPub)));
  ok("sub_12345".equals(Monetization.extractRefreshId(subTok,ecPub))&&!Monetization.verifyToken(subTok,t0+10*Monetization.DAY_MS,ecPub));
  ok(Monetization.extractRefreshId(lifeTok,ecPub)==null);
  ok(Monetization.extractRefreshId(subTok,Base64.getEncoder().encodeToString(otherEc.getPublic().getEncoded()))==null);
  ok(!Monetization.shouldRefresh(subTok,t0+Monetization.DAY_MS,ecPub));
  ok(Monetization.shouldRefresh(subTok,t0+2*Monetization.DAY_MS,ecPub));
  ok(Monetization.shouldRefresh(subTok,t0+6*Monetization.DAY_MS,ecPub));
  ok(!Monetization.shouldRefresh(lifeTok,t0+100*Monetization.DAY_MS,ecPub));
  ok(!Monetization.shouldRefresh(expTok,t0+4*Monetization.DAY_MS,ecPub));
  ok(!Monetization.shouldRefresh(subTok,t0+6*Monetization.DAY_MS,Base64.getEncoder().encodeToString(otherEc.getPublic().getEncoded())));
  ok("R$ 4,99/mês".equals(Monetization.PRICE_LABEL));
  ok(Monetization.CHECKOUT_URL.startsWith("https://buy.stripe.com/"));
  ok(Monetization.VERIFY_BASE_URL.contains("sempilha-billing"));
  ok(Monetization.PLANS.length==4);
  ok(Monetization.PLANS[0].discountPercent==0&&Monetization.PLANS[1].discountPercent==14&&Monetization.PLANS[2].discountPercent==24&&Monetization.PLANS[3].discountPercent==33);
  for(Monetization.Plan pl:Monetization.PLANS)ok(pl.checkoutUrl.startsWith("https://buy.stripe.com/"));
  // Channel accepts both BrisaControle-N.apk and SemPilha-N.apk
  Channel cOld=Channel.parse("{\"draft\":false,\"prerelease\":false,\"tag_name\":\"v0.10\",\"assets\":[{\"name\":\"BrisaControle-10.apk\",\"state\":\"uploaded\",\"browser_download_url\":\"https://github.com/viniciusfonsecapr-star/SemPilha/releases/download/v0.10/BrisaControle-10.apk\"}]}");
  Channel cNew=Channel.parse("{\"draft\":false,\"prerelease\":false,\"tag_name\":\"v1.0\",\"assets\":[{\"name\":\"SemPilha-11.apk\",\"state\":\"uploaded\",\"browser_download_url\":\"https://github.com/viniciusfonsecapr-star/SemPilha/releases/download/v1.0/SemPilha-11.apk\"}]}");
  ok(cOld.code==10&&cNew.code==11);
  System.out.println(count+" checks OK + 3 pairing frames + "+profiles+" IR profiles");
 }
 static String signP1363(PrivateKey k,String json)throws Exception{
  String pay=Base64.getUrlEncoder().withoutPadding().encodeToString(json.getBytes(java.nio.charset.StandardCharsets.UTF_8));
  Signature s=Signature.getInstance("SHA256withECDSA");s.initSign(k);s.update(pay.getBytes(java.nio.charset.StandardCharsets.US_ASCII));
  byte[] der=s.sign();
  int rOff=4,rLen=der[3]&0xff;byte[] r=new byte[32];
  if(rLen>32)System.arraycopy(der,rOff+(rLen-32),r,0,32);else System.arraycopy(der,rOff,r,32-rLen,rLen);
  int sTag=rOff+rLen,sLen=der[sTag+1]&0xff,sOff=sTag+2;byte[] sv=new byte[32];
  if(sLen>32)System.arraycopy(der,sOff+(sLen-32),sv,0,32);else System.arraycopy(der,sOff,sv,32-sLen,sLen);
  byte[] raw=new byte[64];System.arraycopy(r,0,raw,0,32);System.arraycopy(sv,0,raw,32,32);
  return "SP1."+pay+"."+Base64.getUrlEncoder().withoutPadding().encodeToString(raw);
 }
}



