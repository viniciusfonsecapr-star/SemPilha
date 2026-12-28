package brisa.controle;

import android.app.Activity;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.WebView;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import com.google.android.gms.ads.AdListener;
import com.google.android.gms.ads.AdRequest;
import com.google.android.gms.ads.AdSize;
import com.google.android.gms.ads.AdView;
import com.google.android.gms.ads.LoadAdError;
import com.google.android.gms.ads.MobileAds;
import java.util.concurrent.atomic.AtomicBoolean;

/**
 * Controlador de banner nativo AdMob abaixo da WebView.
 * Mantém a WebView intacta quando o banner não está carregado (fallback HTML/UI)
 * e desativa o banner HTML assim que o banner nativo carrega para evitar duplicidade.
 */
final class AdController {
 static final String BANNER_UNIT_ID="ca-app-pub-3940256099942544/6300978111";
 private static final AtomicBoolean SDK_INITIALIZED=new AtomicBoolean(false);

 final Main host;
 final WebView web;
 final LinearLayout container;
 final FrameLayout bannerFrame;
 private AdView adView;
 private boolean suppressed;
 private boolean loaded;
 private boolean closed;

 AdController(Main host,WebView web,boolean initialSuppressed){
  this.host=host;
  this.web=web;
  this.suppressed=initialSuppressed;
  container=new LinearLayout(host);
  container.setOrientation(LinearLayout.VERTICAL);
  container.setBackgroundColor(0xff121619);
  container.addView(web,new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT,0,1f));
  bannerFrame=new FrameLayout(host);
  bannerFrame.setBackgroundColor(0xff121619);
  bannerFrame.setVisibility(View.GONE);
  container.addView(bannerFrame,new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT,ViewGroup.LayoutParams.WRAP_CONTENT));
  ensureInitialized(host);
  update();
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
   bannerFrame.setVisibility(View.GONE);
   if(adView!=null){
    try{adView.pause();}catch(Throwable ignored){}
   }
   notifyWeb(false);
   return;
  }
  if(adView==null){
   try{
    AdView view=new AdView(host);
    view.setAdUnitId(BANNER_UNIT_ID);
    view.setAdSize(AdSize.BANNER);
    view.setAdListener(new AdListener(){
     @Override public void onAdLoaded(){
      if(closed)return;
      loaded=true;
      if(!suppressed&&host.monetization().showAds){
       bannerFrame.setVisibility(View.VISIBLE);
       notifyWeb(true);
      }
     }
     @Override public void onAdFailedToLoad(LoadAdError error){
      if(closed)return;
      loaded=false;
      bannerFrame.setVisibility(View.GONE);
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
    bannerFrame.setVisibility(View.GONE);
    notifyWeb(false);
   }
   return;
  }
  try{adView.resume();}catch(Throwable ignored){}
  if(loaded){
   bannerFrame.setVisibility(View.VISIBLE);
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
