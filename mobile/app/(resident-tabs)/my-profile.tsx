import {Image,Text,View} from 'react-native';
import {useResource} from '../../src/api';
import {ResidentLoginId} from '../../src/ResidentLoginId';
import type {Person} from '../../src/types';
import {Screen,Status,dateLabel,rupees,styles} from '../../src/ui';

export default function MyProfile() {
  const result=useResource<Person & {photo?:string;loginUsername:string}>('/me/profile');
  const person=result.data;
  return <Screen back title="My profile"><Status kind="profile" {...result}/>
    {person && <View style={styles.card}>
      <View style={styles.row}>
        {person.photo && <Image source={{uri:person.photo}} accessibilityLabel="My profile photo" style={{width:64,height:64,borderRadius:16}}/>}
        <View style={{flex:1}}><Text style={styles.h2}>{person.name}</Text><Text style={styles.text}>Room {person.room} · Floor {person.floor}</Text></View>
      </View>
      <ResidentLoginId value={person.loginUsername}/>
      {[
        ['Mobile number',person.phone],['Bed',person.bed],['Date of joining',dateLabel(person.moveIn)],
        ['Monthly rent',rupees(person.defaultRent)],['Address',person.address],['Emergency number',person.emergencyPhone],['Occupation',person.occupation],
      ].map(([label,value])=>value ? <View key={label} style={{gap:3,borderTopWidth:1,borderTopColor:'#eeeae3',paddingTop:10}}>
        <Text style={styles.muted}>{label}</Text>
        <Text selectable style={styles.value}>{value}</Text>
      </View> : null)}
    </View>}
  </Screen>;
}
