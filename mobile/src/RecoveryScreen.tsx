import {ScrollView,StyleSheet,Text,View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {Ionicons} from '@expo/vector-icons';
import {BrandIcon,Button,c,styles} from './ui';

type Props = {missing?:boolean;action:string;onAction:()=>void};
export function RecoveryScreen({missing=false,action,onAction}:Props) {
  const insets = useSafeAreaInsets();
  return <ScrollView style={design.page} contentContainerStyle={[design.content,{
    paddingTop:insets.top+24,paddingBottom:insets.bottom+32,
  }]}>
    <View style={styles.row}><BrandIcon/><Text style={styles.h2}>PgPos</Text></View>
    <View style={design.center}>
      <View style={[styles.card,design.card]}>
        <View style={design.banner}>
          <Ionicons accessible={false} name={missing ? 'compass-outline' : 'refresh-circle-outline'} color="#245548" size={44}/>
          {missing && <Text style={design.code}>404</Text>}
        </View>
        <View style={design.body}>
          <Text accessibilityRole="header" style={design.title}>{missing ? 'Page not found' : 'This screen couldn’t open'}</Text>
          <Text style={styles.text}>{missing ? 'This link may be incomplete or out of date.' : 'Try opening this screen again.'}</Text>
          <View style={{marginTop:8}}><Button title={action} onPress={onAction} icon={missing ? 'arrow-forward' : 'refresh-outline'}/></View>
        </View>
      </View>
    </View>
  </ScrollView>;
}
const design = StyleSheet.create({
  page:{flex:1,backgroundColor:c.paper},
  content:{flexGrow:1,width:'100%',maxWidth:500,alignSelf:'center',paddingHorizontal:22},
  center:{flexGrow:1,justifyContent:'center',paddingVertical:28},
  card:{padding:0,gap:0,overflow:'hidden'},
  banner:{backgroundColor:'#edf3ee',padding:24,flexDirection:'row',alignItems:'center',justifyContent:'space-between'},
  code:{...styles.navigationTitle,color:'#426657',letterSpacing:1},
  body:{padding:24,gap:10},
  title:{...styles.navigationTitle},
});
