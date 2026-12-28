package brisa.controle;
import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.security.KeyFactory;
import java.security.PublicKey;
import java.security.Signature;
import java.security.spec.X509EncodedKeySpec;
import java.util.Base64;
import org.json.JSONObject;

/**
 * Motor puro Java (zero dependências Android, compatível com API 28 / Java 8)
 * para avaliação do período grátis de 7 dias sem anúncios, espaços de anúncio
 * pós-teste e verificação criptográfica ECDSA P-256 de licenças `SP1`.
 */
final class Monetization {
 static final int TRIAL_DAYS=7;
 static final long DAY_MS=24L*60*60*1000L;
 static final long TRIAL_MS=TRIAL_DAYS*DAY_MS;
 static final long REFRESH_WINDOW_MS=3L*DAY_MS;
 static final String PUBLIC_KEY_SPKI_B64=
  "MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAExQGHjY7/CREMzW3iWI4hT4D5L8bXLH15imFnkDCoVBEtS71UHOl5Tx2nZBIUiClNSag1yDDjbgfUREX5c0t34w==";
 /** Configure com sua URL HTTPS de checkout (Stripe Payment Link). */
 static String CHECKOUT_URL="https://buy.stripe.com/test_aFa6oGa2PfBO6ih8AycV204";
 static final String VERIFY_BASE_URL="https://grfolmnvxacyjvnuywzs.supabase.co/functions/v1/sempilha-billing";
 static final String PRICE_LABEL="R$ 7,99/mês";

 static final class Plan {
  final String id,title,priceLabel,monthlyEquivLabel,savingsLabel,checkoutUrl,badge;
  final int months,priceCents,discountPercent;
  Plan(String id,String title,int months,int priceCents,String priceLabel,String monthlyEquivLabel,String savingsLabel,String checkoutUrl,String badge){
   this.id=id;this.title=title;this.months=months;this.priceCents=priceCents;
   this.priceLabel=priceLabel;this.monthlyEquivLabel=monthlyEquivLabel;this.savingsLabel=savingsLabel;
   this.discountPercent=discountPercent(priceCents,months,799);
   this.checkoutUrl=checkoutUrl;this.badge=badge;
  }
 }

 static int discountPercent(int priceCents,int months,int monthlyBaseCents){
  if(months<=0||monthlyBaseCents<=0)return 0;
  int baseTotal=monthlyBaseCents*months;
  int savings=Math.max(0,baseTotal-priceCents);
  return savings>0?Math.round((savings*100f)/baseTotal):0;
 }

 static final Plan[] PLANS=new Plan[]{
  new Plan("monthly","Mensal (1 mês)",1,799,"R$ 7,99","R$ 7,99/mês","Sem fidelidade","https://buy.stripe.com/test_aFa6oGa2PfBO6ih8AycV204","1 mês"),
  new Plan("quarterly","Trimestral (3 meses)",3,1990,"R$ 19,90","R$ 6,63/mês","Economize R$ 4,07","https://buy.stripe.com/test_eVq28q7UH9dqbCBdUScV205","-17%"),
  new Plan("semiannual","Semestral (6 meses)",6,3490,"R$ 34,90","R$ 5,82/mês","Economize R$ 13,04","https://buy.stripe.com/test_7sY3cu0sf75i7mldUScV206","-27%"),
  new Plan("annual","Anual (12 meses)",12,5990,"R$ 59,90","R$ 4,99/mês","Economize R$ 35,98","https://buy.stripe.com/test_9B600i8YLahufSR2cacV207","Melhor valor · -38%")
 };

 static final class Status {
  final String tier;
  final boolean showAds;
  final int daysRemaining;
  final boolean simulated;
  final String subject;
  Status(String tier,boolean showAds,int daysRemaining,boolean simulated,String subject){
   this.tier=tier;this.showAds=showAds;this.daysRemaining=daysRemaining;this.simulated=simulated;this.subject=subject;
  }
  JSONObject toJson(){
   try{
    JSONObject o=new JSONObject();
    o.put("tier",tier);
    o.put("showAds",showAds);
    o.put("daysRemaining",daysRemaining);
    o.put("simulated",simulated);
    o.put("subject",subject==null?"":subject);
    return o;
   }catch(Exception e){return new JSONObject();}
  }
 }

 static byte[] decodeBase64Url(String s){
  if(s==null||!s.matches("[A-Za-z0-9_-]+"))throw new IllegalArgumentException();
  return Base64.getUrlDecoder().decode(s);
 }

 private static byte[] trimUnsignedInt(byte[] src,int offset,int len){
  int start=offset,end=offset+len;
  while(start<end-1&&src[start]==0)start++;
  boolean needPad=(src[start]&0x80)!=0;
  byte[] out=new byte[(end-start)+(needPad?1:0)];
  System.arraycopy(src,start,out,needPad?1:0,end-start);
  return out;
 }

 /**
  * Converte assinatura IEEE P1363 de 64 bytes (r || s) para ASN.1 DER
  * aceito por `Signature.getInstance("SHA256withECDSA")` no Java 8 / Android 9+.
  */
 static byte[] p1363ToDer(byte[] p1363){
  if(p1363==null||p1363.length!=64)throw new IllegalArgumentException();
  byte[] r=trimUnsignedInt(p1363,0,32);
  byte[] s=trimUnsignedInt(p1363,32,32);
  int seqLen=2+r.length+2+s.length;
  ByteArrayOutputStream out=new ByteArrayOutputStream(2+seqLen);
  out.write(0x30);
  out.write(seqLen);
  out.write(0x02);
  out.write(r.length);
  out.write(r,0,r.length);
  out.write(0x02);
  out.write(s.length);
  out.write(s,0,s.length);
  return out.toByteArray();
 }

 private static JSONObject verifyPayload(String token,String publicKeySpkiB64){
  try{
   if(token==null)return null;
   String clean=token.trim();
   if(clean.isEmpty()||clean.length()>2048)return null;
   String[] parts=clean.split("\\.");
   if(parts.length!=3||!"SP1".equals(parts[0]))return null;
   byte[] sig64=decodeBase64Url(parts[2]);
   if(sig64.length!=64)return null;
   byte[] derSig=p1363ToDer(sig64);
   byte[] spki=Base64.getDecoder().decode(publicKeySpkiB64);
   PublicKey pub=KeyFactory.getInstance("EC").generatePublic(new X509EncodedKeySpec(spki));
   Signature verifier=Signature.getInstance("SHA256withECDSA");
   verifier.initVerify(pub);
   verifier.update(parts[1].getBytes(StandardCharsets.US_ASCII));
   if(!verifier.verify(derSig))return null;
   JSONObject payload=new JSONObject(new String(decodeBase64Url(parts[1]),StandardCharsets.UTF_8));
   if(payload.optInt("v",-1)!=1)return null;
   if(!"premium".equals(payload.optString("plan","")))return null;
   if(!payload.has("iat")||payload.isNull("iat"))return null;
   return payload;
  }catch(Exception e){
   return null;
  }
 }

 static String verifyAndExtractSubject(String token,long effectiveNow){
  return verifyAndExtractSubject(token,effectiveNow,PUBLIC_KEY_SPKI_B64);
 }

 static boolean verifyToken(String token,long effectiveNow){
  return verifyAndExtractSubject(token,effectiveNow,PUBLIC_KEY_SPKI_B64)!=null;
 }

 static boolean verifyToken(String token,long effectiveNow,String publicKeySpkiB64){
  return verifyAndExtractSubject(token,effectiveNow,publicKeySpkiB64)!=null;
 }

 static String verifyAndExtractSubject(String token,long effectiveNow,String publicKeySpkiB64){
  try{
   JSONObject payload=verifyPayload(token,publicKeySpkiB64);
   if(payload==null)return null;
   if(payload.has("exp")&&!payload.isNull("exp")){
    long exp=payload.getLong("exp");
    if(effectiveNow>exp)return null;
   }
   return payload.optString("sub","");
  }catch(Exception e){
   return null;
  }
 }

 static String extractRefreshId(String token,String publicKeySpkiB64){
  try{
   JSONObject payload=verifyPayload(token,publicKeySpkiB64);
   if(payload==null)return null;
   if(!payload.has("rid")||payload.isNull("rid"))return null;
   String rid=payload.optString("rid","").trim();
   return rid.isEmpty()?null:rid;
  }catch(Exception e){
   return null;
  }
 }

 static boolean shouldRefresh(String token,long effectiveNow,String publicKeySpkiB64){
  try{
   JSONObject payload=verifyPayload(token,publicKeySpkiB64);
   if(payload==null)return false;
   if(!payload.has("rid")||payload.isNull("rid"))return false;
   String rid=payload.optString("rid","").trim();
   if(rid.isEmpty())return false;
   if(!payload.has("exp")||payload.isNull("exp"))return false;
   long exp=payload.getLong("exp");
   return (exp-effectiveNow)<=REFRESH_WINDOW_MS;
  }catch(Exception e){
   return false;
  }
 }

 static Status evaluate(long firstSeenAt,long maxSeenAt,long now,String token,String qaOverride){
  return evaluate(firstSeenAt,maxSeenAt,now,token,qaOverride,PUBLIC_KEY_SPKI_B64);
 }

 static Status evaluate(long firstSeenAt,long maxSeenAt,long now,String token,String qaOverride,String publicKeySpkiB64){
  long effectiveNow=Math.max(now,Math.max(maxSeenAt,firstSeenAt));
  long elapsed=effectiveNow-firstSeenAt;
  long remainingMs=Math.max(0L,TRIAL_MS-elapsed);
  int daysRemaining=remainingMs>0L?Math.min(TRIAL_DAYS,(int)((remainingMs+DAY_MS-1L)/DAY_MS)):0;
  String qa=qaOverride==null?"auto":qaOverride;
  if("trial".equals(qa))return new Status("TRIAL_ACTIVE",false,Math.max(1,daysRemaining==0?TRIAL_DAYS:daysRemaining),true,"");
  if("ads".equals(qa))return new Status("FREE_WITH_ADS",true,0,true,"");
  if("premium".equals(qa))return new Status("PREMIUM_ACTIVE",false,0,true,"simulação@sempilha.app");
  String sub=verifyAndExtractSubject(token,effectiveNow,publicKeySpkiB64);
  if(sub!=null)return new Status("PREMIUM_ACTIVE",false,0,false,sub);
  if(elapsed<TRIAL_MS)return new Status("TRIAL_ACTIVE",false,daysRemaining,false,"");
  return new Status("FREE_WITH_ADS",true,0,false,"");
 }
}
