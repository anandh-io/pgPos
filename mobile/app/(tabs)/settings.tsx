import {router} from 'expo-router';
import {Text,View} from 'react-native';
import {useSession} from '../../src/api';
import {Button,Row,SaveState,Screen,styles,useSave} from '../../src/ui';

export default function Settings() {
  const {signOut,startTour}=useSession();
  const logout=useSave();
  return <Screen title="Settings" back>
    <View style={styles.fieldGroup}><Text accessibilityRole="header" style={styles.h2}>Property</Text>
      <Row title="Property details" icon="business-outline" onPress={()=>router.push('/property-preferences')}/>
      <Row title="Rooms and rates" icon="bed-outline" onPress={()=>router.push('/rooms')}/>
    </View>
    <View style={styles.fieldGroup}><Text accessibilityRole="header" style={styles.h2}>Kitchen</Text>
      <Row title="Meal service" icon="time-outline" onPress={()=>router.push({pathname:'/property-preferences',params:{section:'meals'}})}/>
      <Row title="Food library" icon="restaurant-outline" onPress={()=>router.push('/foods')}/>
      <Row title="Weekly menu" icon="calendar-outline" onPress={()=>router.push('/weekly')}/>
      <Row title="Menu history" icon="archive-outline" onPress={()=>router.push('/menu')}/>
    </View>
    <View style={styles.fieldGroup}><Text accessibilityRole="header" style={styles.h2}>Account</Text>
      <Row title="Owner profile" icon="person-outline" onPress={()=>router.push('/owner-profile')}/>
      <Row title="Notifications" icon="notifications-outline" onPress={()=>router.push('/notifications')}/>
      <Row title="Replay tour" icon="play-circle-outline" onPress={startTour}/>
    </View>
    <SaveState {...logout}/>
    <Button title="Log out" icon="log-out-outline" kind="secondary" confirm="End this owner session?" disabled={logout.saving} onPress={()=>void logout.run(signOut,'')}/>
  </Screen>;
}
