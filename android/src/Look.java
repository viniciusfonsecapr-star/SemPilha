package brisa.controle;
import android.graphics.*;
import android.graphics.drawable.GradientDrawable;
import android.view.*;
import android.widget.*;

final class Look {
 static final int MINT=0xff4ade80,INK=0xff09130d,WHITE=0xffffffff,LOW=0xff94a3b8;
 static GradientDrawable fill(Main a,int from,int to,int border,int radius){
  GradientDrawable d=new GradientDrawable(GradientDrawable.Orientation.TL_BR,new int[]{from,to});
  d.setCornerRadius(a.dp(radius));if(border!=0)d.setStroke(a.dp(1),border);return d;
 }
 static class Sky extends View {
  final Paint brush=new Paint(Paint.ANTI_ALIAS_FLAG);
  Sky(Main a){super(a);}
  protected void onDraw(Canvas c){
   float w=getWidth(),h=getHeight();
   brush.setShader(new LinearGradient(0,0,0,h,new int[]{0xff121619,0xff101417,0xff0d1114},null,Shader.TileMode.CLAMP));
   c.drawPaint(brush);
   brush.setShader(new RadialGradient(w*.5f,0,w*.88f,0x244ade80,0x004ade80,Shader.TileMode.CLAMP));
   c.drawPaint(brush);
  }
 }
 static void screen(Main a,String title){
  FrameLayout root=new FrameLayout(a);root.addView(new Sky(a));
  ScrollView scroll=new ScrollView(a);root.addView(scroll);
  a.page=new LinearLayout(a);a.page.setOrientation(1);a.page.setPadding(a.dp(16),a.dp(16),a.dp(16),a.dp(84));
  scroll.addView(a.page);a.setContentView(root);
  LinearLayout header=a.row();header.setGravity(Gravity.CENTER_VERTICAL);
  TextView brand=new TextView(a);brand.setText("SemPilha");brand.setTextSize(22);brand.setTypeface(Typeface.DEFAULT_BOLD);brand.setTextColor(WHITE);header.addView(brand,new LinearLayout.LayoutParams(0,-2,1));
  TextView dot=new TextView(a);dot.setText("●  ");dot.setTextSize(14);dot.setTextColor(MINT);header.addView(dot);
  boolean home=a.current==null;
  Button link=a.button(header,home?"Ajustes":"‹  Início",false,home?a::settings:a::home);
  link.setLayoutParams(new LinearLayout.LayoutParams(a.dp(106),a.dp(48)));link.setTextSize(14);link.setTextColor(MINT);
  TextView heading=a.text(title,27);heading.setTypeface(Typeface.DEFAULT_BOLD);heading.setPadding(a.dp(6),a.dp(22),a.dp(6),a.dp(12));
 }
 static void card(Main a,String heading,String detail){
  LinearLayout box=new LinearLayout(a);box.setOrientation(1);
  box.setBackground(fill(a,0xff21282d,0xff1a2024,0xff2b343a,20));
  box.setPadding(a.dp(16),a.dp(16),a.dp(16),a.dp(16));
  LinearLayout.LayoutParams lp=new LinearLayout.LayoutParams(-1,-2);lp.setMargins(a.dp(4),a.dp(6),a.dp(4),a.dp(12));a.page.addView(box,lp);
  TextView h=new TextView(a);h.setText(heading);h.setTextSize(19);h.setTextColor(MINT);h.setTypeface(Typeface.DEFAULT_BOLD);box.addView(h);
  TextView t=new TextView(a);t.setText(detail);t.setTextColor(LOW);t.setTextSize(15);t.setPadding(0,a.dp(7),0,0);t.setLineSpacing(0,1.15f);box.addView(t);
 }
}
