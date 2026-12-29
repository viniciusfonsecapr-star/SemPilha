package brisa.controle;
import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.*;

final class PjLink {
 static final String TYPE="PJLink";
 static final String[] commands={"%1POWR ?","%2SVOL 0","%2SVOL 1","%1AVMT 21","%1AVMT 20"};
 static final String[] labels={"Consultar estado","Vol −","Vol +","Silenciar áudio","Restaurar áudio"};
 volatile boolean closed;
 volatile Socket socket;
 void close(){closed=true;try{if(socket!=null)socket.close();}catch(IOException ignored){}}
 static String line(InputStream in)throws IOException{
  StringBuilder s=new StringBuilder();
  for(int i=0;i<128;i++){
   int b=in.read();if(b==13)return s.toString();
   if(b<32||b>126)throw new IOException();
   s.append((char)b);
  }
  throw new IOException();
 }
 static String exchange(InputStream in,OutputStream out,String password,int index)throws Exception{
  String greeting=line(in);
  if(!greeting.matches("PJLINK 1 [0-9A-Fa-f]{8}"))return "Requer PJLink com autenticação clássica ativa.";
  if(!password.matches("[ -~]{1,32}"))return "Confira a senha PJLink.";
  MessageDigest hash=MessageDigest.getInstance("MD5");
  StringBuilder response=new StringBuilder();
  for(byte b:hash.digest((greeting.substring(9)+password).getBytes(StandardCharsets.US_ASCII)))
   response.append(String.format(Locale.ROOT,"%02x",b&255));
  String cmd=commands[index];
  out.write((response.toString()+cmd+"\r").getBytes(StandardCharsets.US_ASCII));out.flush();
  String answer=line(in);
  if(answer.equals("PJLINK ERRA"))return "Senha recusada. Confira no projetor.";
  if(!answer.startsWith(cmd.substring(0,6)+"="))throw new IOException();
  String value=answer.substring(7);
  if(value.equals("ERR1"))return "Comando não suportado por este modelo.";
  if(index==0&&value.matches("[0-3]"))return new String[]{"Em espera","Ligado","Resfriando","Aquecendo"}[Integer.parseInt(value)];
  return value.equals("OK")?"Comando aceito pelo projetor.":"Projetor indisponível ou comando recusado.";
 }
 String request(String ip,String password,int index)throws Exception{
  if(closed||!Wire.local(ip))throw new IOException();
  try(Socket s=new Socket()){
   socket=s;if(closed)throw new IOException();
   s.connect(new InetSocketAddress(ip,4352),4500);s.setSoTimeout(5000);
   return exchange(s.getInputStream(),s.getOutputStream(),password,index);
  }
 }
}
