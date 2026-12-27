package brisa.controle;
import android.graphics.*;
import android.graphics.drawable.GradientDrawable;
import android.view.*;
import android.widget.*;

final class Look {
 static final int MINT=0xff67f5ce,INK=0xff04212d,WHITE=0xfff3fbff,LOW=0xffb1ccd6;
 static GradientDrawable fill(Main a,int from,int to,int border,int radius){
  GradientDrawable d=new GradientDrawable(GradientDrawable.Orientation.TL_BR,new int[]{from,to});
  d.setCornerRadius(a.dp(radius));if(border!=0)d.setStroke(a.dp(1),border);return d;
 }
 static class Sky extends View {
  final Paint brush=new Paint(Paint.ANTI_ALIAS_FLAG);
  Sky(Main a){super(a);}
  protected void onDraw(Canvas c){
   float w=getWidth(),h=getHeight();
   brush.setShader(new LinearGradient(0,0,w*.4f,h,new int[]{0xff041d2a,0xff031520,0xff02141e},null,Shader.TileMode.CLAMP));
   c.drawPaint(brush);
   brush.setShader(new RadialGradient(w,0,w*.94f,0x4a16839b,0x0016839b,Shader.TileMode.CLAMP));c.drawPaint(brush);
   for(int i=0;i<2;i++){
    Path path=new Path();path.moveTo(0,h-w*(i==0?.21f:.02f));path.cubicTo(w*.4f,h+w*.03f,w*.66f,h-w*(i==0?.09f:.22f),w,h-w*(i==0?.04f:.12f));path.lineTo(w,h);path.lineTo(0,h);path.close();
    brush.setShader(new LinearGradient(0,h-w*.17f,w*.8f,h,i==0?0x712cddc5:0x0a1db7ba,i==0?0x07129292:0x9935f4c4,Shader.TileMode.CLAMP));c.drawPath(path,brush);
   }
  }
 }
 static void screen(Main a,String title){
  FrameLayout root=new FrameLayout(a);root.addView(new Sky(a));
  ScrollView scroll=new ScrollView(a);root.addView(scroll);
  a.page=new LinearLayout(a);a.page.setOrientation(1);a.page.setPadding(a.dp(16),a.dp(16),a.dp(16),a.dp(84));
  scroll.addView(a.page);a.setContentView(root);
  LinearLayout header=a.row();header.setGravity(Gravity.CENTER_VERTICAL);
  TextView logo=new TextView(a);logo.setText("///");logo.setTextSize(27);logo.setTextColor(MINT);logo.setTypeface(Typeface.DEFAULT_BOLD,Typeface.ITALIC);logo.setPadding(a.dp(6),0,a.dp(7),0);header.addView(logo);
  TextView brand=new TextView(a);brand.setText("Brisa");brand.setTextSize(22);brand.setTypeface(Typeface.DEFAULT_BOLD);brand.setTextColor(WHITE);header.addView(brand,new LinearLayout.LayoutParams(0,-2,1));
  boolean home=a.current==null;
  Button link=a.button(header,home?"Ajustes":"‹  Início",false,home?a::settings:a::home);
  link.setLayoutParams(new LinearLayout.LayoutParams(a.dp(106),a.dp(48)));link.setTextSize(14);link.setTextColor(MINT);
  TextView heading=a.text(title,27);heading.setTypeface(Typeface.DEFAULT_BOLD);heading.setPadding(a.dp(6),a.dp(26),a.dp(6),a.dp(12));
 }
 static void card(Main a,String heading,String detail){
  LinearLayout box=new LinearLayout(a);box.setOrientation(1);
  box.setBackground(fill(a,0xff113b48,0xff092331,0xff245161,22));
  box.setPadding(a.dp(16),a.dp(16),a.dp(16),a.dp(16));
  LinearLayout.LayoutParams lp=new LinearLayout.LayoutParams(-1,-2);lp.setMargins(a.dp(4),a.dp(6),a.dp(4),a.dp(12));a.page.addView(box,lp);
  TextView h=new TextView(a);h.setText(heading);h.setTextSize(19);h.setTextColor(MINT);h.setTypeface(Typeface.DEFAULT_BOLD);box.addView(h);
  TextView t=new TextView(a);t.setText(detail);t.setTextColor(LOW);t.setTextSize(15);t.setPadding(0,a.dp(7),0,0);t.setLineSpacing(0,1.15f);box.addView(t);
 }
}
