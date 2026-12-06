import {router} from 'expo-router';
import {Ionicons} from '@expo/vector-icons';
import {Pressable,StyleSheet,Text,View} from 'react-native';
import {useSession} from '../../src/api';
import {Button,SaveState,Screen,c,styles,useSave} from '../../src/ui';

function Setting({title,icon,onPress}:{title:string;icon:keyof typeof Ionicons.glyphMap;onPress:()=>void}) {
  return <Pressable accessibilityRole="button" onPress={onPress} style={({pressed})=>[layout.row,pressed && {backgroundColor:c.pale}]}>
    <Ionicons name={icon} size={21} color="#34564a"/>
    <Text style={[styles.text,{flex:1}]}>{title}</Text>
    <Ionicons name="chevron-forward" size={16} color={c.muted}/>
  </Pressable>;
}

export default function Settings() {
  const {signOut}=useSession();
  const logout=useSave();
  return <Screen title="Settings" back>
    <View><Text style={layout.heading}>Property</Text>
      <Setting title="Property details" icon="business-outline" onPress={()=>router.push('/property-preferences')}/>
      <Setting title="Rooms and rates" icon="bed-outline" onPress={()=>router.push('/rooms')}/>
    </View>
    <View><Text style={layout.heading}>Kitchen</Text>
      <Setting title="Meal service" icon="time-outline" onPress={()=>router.push({pathname:'/property-preferences',params:{section:'meals'}})}/>
      <Setting title="Food library" icon="restaurant-outline" onPress={()=>router.push('/foods')}/>
      <Setting title="Weekly menu" icon="calendar-outline" onPress={()=>router.push('/weekly')}/>
      <Setting title="Menu history" icon="archive-outline" onPress={()=>router.push('/menu')}/>
    </View>
    <View><Text style={layout.heading}>Account</Text>
      <Setting title="Owner profile" icon="person-outline" onPress={()=>router.push('/owner-profile')}/>
      <Setting title="Notifications" icon="notifications-outline" onPress={()=>router.push('/notifications')}/>
    </View>
    <SaveState {...logout}/>
    <Button title="Log out" icon="log-out-outline" kind="secondary" confirm="End this owner session?" disabled={logout.saving} onPress={()=>void logout.run(signOut,'')}/>
  </Screen>;
}
const layout=StyleSheet.create({
  heading:{...styles.label,color:c.muted,marginTop:5,marginBottom:3},
  row:{flexDirection:'row',gap:14,alignItems:'center',minHeight:53,paddingVertical:12,borderBottomColor:c.line,borderBottomWidth:StyleSheet.hairlineWidth},
});
