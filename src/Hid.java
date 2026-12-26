package brisa.controle;
import android.bluetooth.*;
import android.content.Context;
import java.util.function.Consumer;

class Hid implements BluetoothProfile.ServiceListener{
 final Context context;
 final BluetoothAdapter adapter=BluetoothAdapter.getDefaultAdapter();
 final BluetoothDevice device;
 final Consumer<String> status;
 BluetoothHidDevice proxy;
 boolean closed,ready;
 Hid(Context c,String address,Consumer<String> status){
  context=c;device=adapter.getRemoteDevice(address);this.status=status;
  if(!adapter.getBondedDevices().contains(device)||!adapter.getProfileProxy(c,this,19))throw new IllegalStateException();
 }
 public void onServiceConnected(int profile,BluetoothProfile service){
  proxy=(BluetoothHidDevice)service;
  if(closed){close();return;}
  // Keyboard array with one usage and a separate consumer control report.
  String hex="05010906a10185010507150026650019002965750895018100c0050c0901a1018502150026ff0319002aff03751095018100c0";
  byte[] report=new byte[hex.length()/2];
  for(int i=0;i<report.length;i++)report[i]=(byte)Integer.parseInt(hex.substring(i*2,i*2+2),16);
  try{
   if(!proxy.registerApp(new BluetoothHidDeviceAppSdpSettings("Brisa Controle","Teclado","Brisa",(byte)64,report),null,null,context.getMainExecutor(),new BluetoothHidDevice.Callback(){
    public void onAppStatusChanged(BluetoothDevice d,boolean registered){
     if(closed)return;
     try{if(!registered||!proxy.connect(device))status.accept("HID indisponível. Verifique o vínculo.");}
     catch(Exception e){status.accept("Falha de permissão Bluetooth.");}
    }
    public void onConnectionStateChanged(BluetoothDevice d,int state){
     if(closed||!device.equals(d))return;
     ready=state==2;status.accept(ready?"Teclado conectado":state==1?"Conectando…":"Bluetooth desconectado");
    }
   }))status.accept("HID indisponível.");
  }catch(Exception e){status.accept("Teclado Bluetooth indisponível.");}
 }
 public void onServiceDisconnected(int p){ready=false;if(!closed)status.accept("Serviço desconectado");}
 void press(int k){
  if(!ready){status.accept("Aguarde a conexão Bluetooth.");return;}
  int u=k==19?82:k==20?81:k==21?80:k==22?79:k==23?40:k==4?41:k==3?547:k==24?233:234;
  byte[] data=u<100?new byte[]{(byte)u}:new byte[]{(byte)u,(byte)(u>>8)};
  int r=data.length;
  if(!proxy.sendReport(device,r,data)||!proxy.sendReport(device,r,new byte[r]))status.accept("Falha ao enviar tecla.");
 }
 void close(){
  closed=true;
  try{if(proxy!=null){if(ready)proxy.disconnect(device);proxy.unregisterApp();adapter.closeProfileProxy(19,proxy);}}catch(Exception ignored){}
 }
}
