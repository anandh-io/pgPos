import {useState} from 'react';
import {Text,View} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import {useSession} from '../src/api';
import {Button,Field,SaveState,Screen,c,styles,useSave} from '../src/ui';

export default function SignIn() {
  const [phoneNumber,setPhoneNumber] = useState('');
  const [password,setPassword] = useState('');
  const {signIn} = useSession();
  const save = useSave();
  const canSubmit = Boolean(phoneNumber.trim() && /^\d{4}$/.test(password)) && !save.saving;
  function submit() {
    if (canSubmit) void save.run(() => signIn(phoneNumber.trim(),password));
  }
  return <Screen title="PgPos" action={<View/>}>
    <View style={[styles.card,{marginTop:24,padding:24,gap:18}]}>
      <View style={[styles.icon,{backgroundColor:c.pale}]}><Ionicons name="key-outline" color={c.green} size={22}/></View>
      <Text style={styles.h2}>Sign in to PgPos</Text>
      <Field label="Phone number" keyboardType="phone-pad" autoComplete="tel" value={phoneNumber} onChangeText={setPhoneNumber}/>
      <Field label="4-digit PIN" keyboardType="number-pad" maxLength={4} secureTextEntry autoComplete="current-password" returnKeyType="go" onSubmitEditing={submit} value={password} onChangeText={text=>setPassword(text.replace(/\D/g,''))}/>
      <Text style={styles.muted}>Owners use their custom PIN. Residents use the last four digits of their Aadhaar number.</Text>
      <SaveState {...save}/>
      <Button title={save.saving ? 'Please wait…' : 'Sign in'} disabled={!canSubmit} onPress={submit}/>
    </View>
  </Screen>;
}
