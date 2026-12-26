package brisa.controle;
import org.json.*;
import java.net.URI;
final class Lg {
 static final String TYPE="LG webOS";
 static final String ST="urn:lge-com:service:webos-second-screen:1";
 static String register(String key)throws Exception{
  JSONArray permissions=new JSONArray().put("CONTROL_AUDIO").put("CONTROL_MOUSE_AND_KEYBOARD").put("CONTROL_INPUT_TEXT");
  JSONObject manifest=new JSONObject().put("manifestVersion",1).put("permissions",permissions);
  JSONObject payload=new JSONObject().put("pairingType","PROMPT").put("forcePairing",false).put("manifest",manifest);
  if(!key.isEmpty())payload.put("client-key",key);
  return new JSONObject().put("type","register").put("id","auth").put("payload",payload).toString();
 }
 static String request(String id,int index)throws Exception{
  String uri=index==7?"audio/volumeDown":index==8?"audio/volumeUp":"com.webos.service.networkinput/getPointerInputSocket";
  return new JSONObject().put("type","request").put("id",id).put("uri","ssap://"+uri).toString();
 }
 static String button(int i){
  return "type:button\nname:"+new String[]{"UP","LEFT","ENTER","RIGHT","DOWN","BACK","HOME"}[i]+"\n\n";
 }
 static String pointer(String ip,String address)throws Exception{
  URI u=new URI(address);
  if(!"wss".equals(u.getScheme())||!ip.equals(u.getHost())||u.getPort()!=3001||u.getUserInfo()!=null||
    u.getRawPath()==null||!u.getRawPath().startsWith("/")||u.getRawPath().startsWith("//")||u.getFragment()!=null)throw new SecurityException();
  return u.getRawPath()+(u.getRawQuery()==null?"":"?"+u.getRawQuery());
 }
}
