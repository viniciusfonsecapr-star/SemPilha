package brisa.controle;

import android.app.Activity;
import android.app.AlertDialog;
import android.util.DisplayMetrics;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.WebView;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;
import com.google.android.gms.ads.AdError;
import com.google.android.gms.ads.AdListener;
import com.google.android.gms.ads.AdRequest;
import com.google.android.gms.ads.AdSize;
import com.google.android.gms.ads.AdView;
import com.google.android.gms.ads.FullScreenContentCallback;
import com.google.android.gms.ads.LoadAdError;
import com.google.android.gms.ads.MobileAds;
import com.google.android.gms.ads.interstitial.InterstitialAd;
import com.google.android.gms.ads.interstitial.InterstitialAdLoadCallback;
import java.util.concurrent.atomic.AtomicBoolean;

/**
 * Controlador de anúncios nativos AdMob:
 * - Banner abaixo da WebView ajustado por perfil de tela:
 *   LARGE (320x100 dp no Hub/Ajustes), ADAPTIVE (~50-60 dp no Controle), COMPACT (320x50 dp no Teclado/Busca).
 * - Faixa direta de oferta Premium logo acima do banner.
 * - Intersticial em tela cheia nas transições naturais (cooldown de 30s), seguido de aviso visual Premium.
 */
final class AdController {
 enum BannerProfile { LARGE, ADAPTIVE, COMPACT }

 static final String TEST_BANNER_UNIT_ID="ca-app-pub-3940256099942544/6300978111";
 static final String TEST_INTERSTITIAL_UNIT_ID="ca-app-pub-3940256099942544/1033173712";
 static final String PROD_BANNER_UNIT_ID="ca-app-pub-3561706587122589/7923031398";
 static final String PROD_INTERSTITIAL_UNIT_ID="ca-app-pub-3561706587122589/3267123592";
 static final String BANNER_UNIT_ID=BuildConfig.DEBUG?TEST_BANNER_UNIT_ID:PROD_BANNER_UNIT_ID;
 static final String INTERSTITIAL_UNIT_ID=BuildConfig.DEBUG?TEST_INTERSTITIAL_UNIT_ID:PROD_INTERSTITIAL_UNIT_ID;
 static final long INTERSTITIAL_COOLDOWN_MS=30_000L;
 static final int INTERSTITIAL_EVERY_N_TRANSITIONS=3;

 private static final AtomicBoolean SDK_INITIALIZED=new AtomicBoolean(false);
 private static InterstitialAd cachedInterstitial;
 private static boolean interstitialLoading;
 private static long lastInterstitialShownAt;
 private static int transitionCount;

 final Main host;
 final WebView web;
 final LinearLayout container;
 final View adDivider;
 final TextView premiumStrip;
 final FrameLayout bannerFrame;
 private BannerProfile profile;
 private AdView adView;
 private boolean suppressed;
 private boolean loaded;
 private boolean closed;

 AdController(Main host,WebView web,boolean initialSuppressed){
  this(host,web,initialSuppressed,BannerProfile.ADAPTIVE);
 }

 AdController(Main host,WebView web,boolean initialSuppressed,BannerProfile profile){
  this.host=host;
  this.web=web;
  this.suppressed=initialSuppressed;
  this.profile=profile==null?BannerProfile.ADAPTIVE:profile;
  container=new LinearLayout(host);
  container.setOrientation(LinearLayout.VERTICAL);
  container.setBackgroundColor(0xff121619);
  container.addView(web,new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT,0,1f));
  adDivider=new View(host);
  adDivider.setBackgroundColor(0xff262e35);
  adDivider.setVisibility(View.GONE);
  container.addView(adDivider,new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT,dp(1)));
  premiumStrip=new TextView(host);
  premiumStrip.setText("Não quer anúncios? Premium a partir de R$ 4,99/mês · Ver planos ›");
  premiumStrip.setClickable(true);
  premiumStrip.setFocusable(true);
  premiumStrip.setVisibility(View.GONE);
  premiumStrip.setOnClickListener(v->host.openPremiumDialog());
  applyStripStyle();
  container.addView(premiumStrip,new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT,ViewGroup.LayoutParams.WRAP_CONTENT));
  bannerFrame=new FrameLayout(host);
  bannerFrame.setBackgroundColor(0xff121619);
  bannerFrame.setPadding(0,dp(4),0,dp(2));
  bannerFrame.setVisibility(View.GONE);
  container.addView(bannerFrame,new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT,ViewGroup.LayoutParams.WRAP_CONTENT));
  ensureInitialized(host);
  update();
 }

 private int dp(int value){
  return Math.round(TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP,value,host.getResources().getDisplayMetrics()));
 }

 private void applyStripStyle(){
  boolean compact=profile==BannerProfile.COMPACT;
  premiumStrip.setGravity(Gravity.CENTER);
  premiumStrip.setTextSize(TypedValue.COMPLEX_UNIT_SP,compact?10:11);
  premiumStrip.setTextColor(compact?0xff86efac:0xff4ade80);
  premiumStrip.setBackgroundColor(compact?0xff14191d:0xff161c20);
  premiumStrip.setPadding(dp(10),dp(compact?2:4),dp(10),dp(compact?2:4));
 }

 private AdSize resolveBannerSize(){
  if(profile==BannerProfile.LARGE)return AdSize.LARGE_BANNER;
  try{
   DisplayMetrics dm=host.getResources().getDisplayMetrics();
   float density=dm.density>0?dm.density:1f;
   int widthDp=Math.round(dm.widthPixels/density);
   if(widthDp<320)widthDp=320;
   if(widthDp>468)widthDp=468;
   if(profile==BannerProfile.COMPACT)return AdSize.getInlineAdaptiveBannerAdSize(widthDp,50);
   return AdSize.getCurrentOrientationAnchoredAdaptiveBannerAdSize(host,widthDp);
  }catch(Throwable ignored){
   return AdSize.BANNER;
  }
 }

 void setProfile(BannerProfile next){
  if(next==null||next==profile)return;
  profile=next;
  applyStripStyle();
  loaded=false;
  if(adView!=null){
   AdView old=adView;
   adView=null;
   try{
    if(old.getParent() instanceof ViewGroup)((ViewGroup)old.getParent()).removeView(old);
    old.destroy();
   }catch(Throwable ignored){}
  }
  update();
 }

 private static void showPostInterstitialUpsell(Main host){
  if(host==null||host.isFinishing())return;
  host.runOnUiThread(()->{
   if(host.isFinishing())return;
   boolean show=false;
   try{show=host.monetization().showAds;}catch(Throwable ignored){}
   if(!show)return;
   try{
    new AlertDialog.Builder(host)
     .setTitle("Não quer mais anúncios?")
     .setMessage("Adquira o SemPilha Premium e use o controle 100% sem anúncios.\n\n• Mensal: R$ 7,99/mês\n• Anual: R$ 59,90 (R$ 4,99/mês · -38%)")
     .setPositiveButton("Adquirir Premium",(d,w)->host.openPremiumDialog())
     .setNegativeButton("Agora não",null)
     .show();
   }catch(Throwable ignored){}
  });
 }

 static void preloadInterstitial(Activity activity){
  if(activity==null||activity.isFinishing()||interstitialLoading||cachedInterstitial!=null)return;
  ensureInitialized(activity);
  interstitialLoading=true;
  try{
   InterstitialAd.load(activity,INTERSTITIAL_UNIT_ID,new AdRequest.Builder().build(),new InterstitialAdLoadCallback(){
    @Override public void onAdLoaded(InterstitialAd ad){
     interstitialLoading=false;
     cachedInterstitial=ad;
    }
    @Override public void onAdFailedToLoad(LoadAdError error){
     interstitialLoading=false;
     cachedInterstitial=null;
    }
   });
  }catch(Throwable ignored){
   interstitialLoading=false;
   cachedInterstitial=null;
  }
 }

 static void maybeShowInterstitial(Main host,Runnable onContinue){
  if(host==null||host.isFinishing()){
   onContinue.run();
   return;
  }
  boolean shouldShow=false;
  try{
   shouldShow=host.monetization().showAds;
  }catch(Throwable ignored){}
  if(!shouldShow){
   onContinue.run();
   return;
  }
  transitionCount++;
  long now=System.currentTimeMillis();
  InterstitialAd ad=cachedInterstitial;
  if(ad!=null&&transitionCount>=INTERSTITIAL_EVERY_N_TRANSITIONS&&(now-lastInterstitialShownAt)>=INTERSTITIAL_COOLDOWN_MS){
   cachedInterstitial=null;
   transitionCount=0;
   lastInterstitialShownAt=now;
   AtomicBoolean continued=new AtomicBoolean(false);
   Runnable finishOnce=()->{
    if(continued.compareAndSet(false,true)){
     preloadInterstitial(host);
     onContinue.run();
    }
   };
   try{
    ad.setFullScreenContentCallback(new FullScreenContentCallback(){
     @Override public void onAdDismissedFullScreenContent(){
      finishOnce.run();
      showPostInterstitialUpsell(host);
     }
     @Override public void onAdFailedToShowFullScreenContent(AdError error){finishOnce.run();}
    });
    ad.show(host);
    return;
   }catch(Throwable ignored){
    finishOnce.run();
    return;
   }
  }
  preloadInterstitial(host);
  onContinue.run();
 }

 private void setBannerVisible(boolean visible){
  int state=visible?View.VISIBLE:View.GONE;
  adDivider.setVisibility(state);
  premiumStrip.setVisibility(state);
  bannerFrame.setVisibility(state);
 }

 private static void ensureInitialized(Activity activity){
  if(!SDK_INITIALIZED.compareAndSet(false,true))return;
  try{
   MobileAds.initialize(activity);
  }catch(Throwable ignored){
   SDK_INITIALIZED.set(false);
  }
 }

 void setSuppressed(boolean value){
  if(suppressed==value)return;
  suppressed=value;
  update();
 }

 void refresh(){
  update();
 }

 private void notifyWeb(boolean active){
  if(closed)return;
  try{
   web.evaluateJavascript("if(typeof setNativeAdActive==='function')setNativeAdActive("+(active?"true":"false")+")",null);
  }catch(Throwable ignored){}
 }

 private void update(){
  if(closed)return;
  boolean shouldShow=false;
  try{
   shouldShow=!suppressed&&host.monetization().showAds;
  }catch(Throwable ignored){}
  if(!shouldShow){
   setBannerVisible(false);
   if(adView!=null){
    try{adView.pause();}catch(Throwable ignored){}
   }
   notifyWeb(false);
   return;
  }
  preloadInterstitial(host);
  if(adView==null){
   try{
    AdView view=new AdView(host);
    view.setAdUnitId(BANNER_UNIT_ID);
    view.setAdSize(resolveBannerSize());
    view.setAdListener(new AdListener(){
     @Override public void onAdLoaded(){
      if(closed)return;
      loaded=true;
      if(!suppressed&&host.monetization().showAds){
       setBannerVisible(true);
       notifyWeb(true);
      }
     }
     @Override public void onAdFailedToLoad(LoadAdError error){
      if(closed)return;
      loaded=false;
      setBannerVisible(false);
      notifyWeb(false);
     }
    });
    FrameLayout.LayoutParams lp=new FrameLayout.LayoutParams(
     ViewGroup.LayoutParams.WRAP_CONTENT,
     ViewGroup.LayoutParams.WRAP_CONTENT,
     Gravity.CENTER_HORIZONTAL
    );
    bannerFrame.addView(view,lp);
    adView=view;
    view.loadAd(new AdRequest.Builder().build());
   }catch(Throwable ignored){
    setBannerVisible(false);
    notifyWeb(false);
   }
   return;
  }
  try{adView.resume();}catch(Throwable ignored){}
  if(loaded){
   setBannerVisible(true);
   notifyWeb(true);
  }
 }

 void close(){
  closed=true;
  loaded=false;
  if(adView!=null){
   AdView old=adView;
   adView=null;
   try{
    if(old.getParent() instanceof ViewGroup)((ViewGroup)old.getParent()).removeView(old);
    old.destroy();
   }catch(Throwable ignored){}
  }
  try{
   if(container.getParent() instanceof ViewGroup)((ViewGroup)container.getParent()).removeView(container);
  }catch(Throwable ignored){}
 }
}
