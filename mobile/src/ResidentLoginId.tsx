import {Text,View} from 'react-native';
import {styles} from './ui';

export function ResidentLoginId({value}:{value?:string}) {
  if (!value) return null;
  return <View style={styles.phonePanel}>
    <Text style={styles.muted}>Sign-in phone number</Text>
    <Text selectable style={[styles.emphasis,{color:'#205344'}]}>{value}</Text>
  </View>;
}
