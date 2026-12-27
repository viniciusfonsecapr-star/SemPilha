package brisa.controle;
import java.net.URLEncoder;
import org.json.*;
final class Samsung {
 static final String TYPE="Samsung Tizen";
 static final String ST="urn:samsung.com:service:MultiScreenService:1";
 static String path(String token)throws Exception{
  return "/api/v2/channels/samsung.remote.control?name=QnJpc2EgQ29udHJvbGU%3D"+
   (token.isEmpty()?"":"&token="+URLEncoder.encode(token,"UTF-8"));
 }
 static String key(int i)throws Exception{
  String[] codes={"UP","LEFT","ENTER","RIGHT","DOWN","RETURN","HOME","VOLDOWN","VOLUP"};
  JSONObject params=new JSONObject().put("Cmd","Click").put("DataOfCmd","KEY_"+codes[i])
    .put("Option","false").put("TypeOfRemote","SendRemoteKey");
  return new JSONObject().put("method","ms.remote.control").put("params",params).toString();
 }
 static String authorized(JSONObject msg)throws Exception{
  String event=msg.optString("event");
  if(event.equals("ms.channel.unauthorized")||event.equals("ms.channel.timeOut")||event.equals("ms.error"))throw new SecurityException();
  if(!event.equals("ms.channel.connect"))return null;
  JSONObject data=msg.getJSONObject("data");
  return data.isNull("token")?"":data.getString("token");
 }
}
