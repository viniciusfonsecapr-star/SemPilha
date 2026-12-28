package brisa.controle;
import org.json.*;
final class Channel {
 static final String REPO="viniciusfonsecapr-star/BrisaControle-APK";
 static final String API="https://api.github.com/repos/"+REPO+"/releases/latest";
 static final String SITE="https://github.com/"+REPO+"/releases/";
 final int code;
 final String tag,url;
 Channel(int code,String tag,String url){this.code=code;this.tag=tag;this.url=url;}
 static Channel parse(String data)throws Exception{
  JSONObject r=new JSONObject(data);
  if(r.getBoolean("draft")||r.getBoolean("prerelease"))throw new IllegalArgumentException();
  String tag=r.getString("tag_name");
  if(!tag.matches("v[0-9]+(\\.[0-9]+){1,3}"))throw new IllegalArgumentException();
  JSONArray assets=r.getJSONArray("assets");
  for(int i=0;i<assets.length();i++){
   JSONObject a=assets.getJSONObject(i);String name=a.getString("name");
   if(!name.matches("(SemPilha|BrisaControle)-[1-9][0-9]{0,8}\\.apk"))continue;
   String url=SITE+"download/"+tag+"/"+name;
   if(url.equals(a.getString("browser_download_url"))&&"uploaded".equals(a.getString("state")))
    return new Channel(Integer.parseInt(name.substring(name.indexOf('-')+1,name.indexOf('.'))),tag,url);
  }
  throw new IllegalArgumentException();
 }
}
