package brisa.controle;
import android.security.keystore.*;
import android.util.Base64;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import javax.crypto.*;
import javax.crypto.spec.GCMParameterSpec;

final class TokenStore {
 static synchronized String save(String id,String secret)throws Exception{
  if(secret.isEmpty())return "";
  KeyStore store=Tv.store();
  if(!store.containsAlias(id)){
   KeyGenerator g=KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES,"AndroidKeyStore");
   g.init(new KeyGenParameterSpec.Builder(id,KeyProperties.PURPOSE_ENCRYPT|KeyProperties.PURPOSE_DECRYPT)
    .setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).build());
   g.generateKey();
  }
  Cipher c=Cipher.getInstance("AES/GCM/NoPadding");
  c.init(Cipher.ENCRYPT_MODE,store.getKey(id,null));
  return Base64.encodeToString(c.getIV(),2)+"."+Base64.encodeToString(c.doFinal(secret.getBytes(StandardCharsets.UTF_8)),2);
 }
 static String read(String id,String value)throws Exception{
  if(value.isEmpty())return "";
  int sep=value.indexOf('.');
  Cipher c=Cipher.getInstance("AES/GCM/NoPadding");
  c.init(Cipher.DECRYPT_MODE,Tv.store().getKey(id,null),new GCMParameterSpec(128,Base64.decode(value.substring(0,sep),2)));
  return new String(c.doFinal(Base64.decode(value.substring(sep+1),2)),StandardCharsets.UTF_8);
 }
}
