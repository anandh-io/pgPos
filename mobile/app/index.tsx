import {useState} from 'react';
import {Text,View} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import {useSession} from '../src/api';
import {Button,Field,SaveState,Screen,c,styles,useSave} from '../src/ui';

export default function SignIn() {
  const [username,setUsername] = useState('');
  const [password,setPassword] = useState('');
  const {signIn} = useSession();
  const save = useSave();
  const canSubmit = Boolean(username.trim() && password) && !save.saving;
  function submit() {
    if (canSubmit) void save.run(() => signIn(username.trim(),password));
  }
  return <Screen title="PgPos" action={<View/>}>
    <View style={[styles.card,{marginTop:24,padding:24,gap:18}]}>
      <View style={[styles.icon,{backgroundColor:c.pale}]}><Ionicons name="key-outline" color={c.green} size={22}/></View>
      <Text style={styles.h2}>Sign in to PgPos</Text>
      <Field label="Username" autoCapitalize="none" autoComplete="username" value={username} onChangeText={setUsername}/>
      <Field label="Password" secureTextEntry autoComplete="current-password" returnKeyType="go" onSubmitEditing={submit} value={password} onChangeText={setPassword}/>
      {/(?:^|\/)ANP\d+$/i.test(username.trim()) && <Text style={styles.muted}>Enter your joining date as DDMMYYYY, for example 06122026.</Text>}
      <SaveState {...save}/>
      <Button title={save.saving ? 'Please wait…' : 'Sign in'} disabled={!canSubmit} onPress={submit}/>
    </View>
  </Screen>;
}
