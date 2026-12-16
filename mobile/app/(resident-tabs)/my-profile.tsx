import {Image,Text,View} from 'react-native';
import {useResource,useSession} from '../../src/api';
import {ResidentLoginId} from '../../src/ResidentLoginId';
import type {Person} from '../../src/types';
import {Row,Screen,Status,dateLabel,rupees,styles} from '../../src/ui';

export default function MyProfile() {
  const {startTour}=useSession();
  const result=useResource<Person & {photo?:string}>('/me/profile');
  const person=result.data;
  return <Screen back title="My profile"><Status kind="myProfile" {...result}/>
    {person && <View style={styles.card}>
      <View style={styles.row}>
        {person.photo && <Image source={{uri:person.photo}} accessibilityLabel="My profile photo" style={{width:64,height:64,borderRadius:16}}/>}
        <View style={styles.fill}><Text style={styles.h2}>{person.name}</Text><Text style={styles.text}>Room {person.room} · Floor {person.floor}</Text></View>
      </View>
      <ResidentLoginId value={person.phone}/>
      {[
        ['Mobile number',person.phone],['Bed',person.bed],['Date of joining',dateLabel(person.moveIn)],
        ['Monthly rent',rupees(person.defaultRent)],['Address',person.address],['Emergency number',person.emergencyPhone],['Occupation',person.occupation],
      ].map(([label,value])=>value ? <View key={label} style={styles.detailRow}>
        <Text style={styles.muted}>{label}</Text>
        <Text selectable style={styles.value}>{value}</Text>
      </View> : null)}
    </View>}
    <Row title="Replay tour" icon="play-circle-outline" onPress={startTour}/>
  </Screen>;
}
