package brisa.controle;
import java.net.*;
import java.util.*;
import java.nio.charset.StandardCharsets;
import java.util.function.Consumer;
final class Ssdp {
 volatile DatagramSocket active;
 volatile boolean closed;
 void close(){closed=true;if(active!=null)active.close();}
 static boolean matches(String target,String packet){
  String[] lines=packet.split("\r?\n");
  if(!lines[0].startsWith("HTTP/1.1 200 "))return false;
  for(String line:lines)if(line.regionMatches(true,0,"ST:",0,3)&&line.substring(3).trim().equalsIgnoreCase(target))return true;
  return false;
 }
 void find(String target,Consumer<String> notify)throws Exception{
  if(!Samsung.ST.equals(target)&&!Lg.ST.equals(target))throw new IllegalArgumentException();
  byte[] message=("M-SEARCH * HTTP/1.1\r\nHOST: 239.255.255.250:1900\r\nMAN: \"ssdp:discover\"\r\nMX: 2\r\nST: "+target+"\r\n\r\n").getBytes(StandardCharsets.US_ASCII);
  try(DatagramSocket s=new DatagramSocket()){
   active=s;if(closed)return;
   s.setSoTimeout(600);
   s.send(new DatagramPacket(message,message.length,InetAddress.getByName("239.255.255.250"),1900));
   Set<String> seen=new HashSet<>();
   long end=System.nanoTime()+5000000000L;
   while(!closed&&System.nanoTime()<end&&seen.size()<32){
    DatagramPacket reply=new DatagramPacket(new byte[4096],4096);
    try{s.receive(reply);}catch(SocketTimeoutException ex){continue;}
    String ip=reply.getAddress().getHostAddress();
    if(Wire.local(ip)&&matches(target,new String(reply.getData(),0,reply.getLength(),StandardCharsets.US_ASCII))&&seen.add(ip))notify.accept(ip);
   }
  }
 }
}
