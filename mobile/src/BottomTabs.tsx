import {Tabs} from 'expo-router';
import {Ionicons} from '@expo/vector-icons';
import {Pressable,StyleSheet,View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {c} from './ui';

type Tab = {name:string;label:string;icon:keyof typeof Ionicons.glyphMap};
export function BottomTabs({tabs}:{tabs:Tab[]}) {
  const insets = useSafeAreaInsets();
  return <Tabs initialRouteName={tabs[0].name} screenOptions={{headerShown:false}} tabBar={({state,navigation})=>(
    <View pointerEvents="box-none" style={[styles.footer,{paddingBottom:insets.bottom + 18}]}>
      <View pointerEvents="box-none" style={styles.frame}>
        <View pointerEvents="box-none" role="tablist" style={styles.dock}>
        {state.routes.map((route,index)=>{
          const tab = tabs.find(item=>item.name===route.name);
          if(!tab) return null;
          const selected = state.index === index;
          return <Pressable key={route.key} accessibilityRole="tab" accessibilityLabel={tab.label} accessibilityState={{selected}}
            style={({pressed})=>[styles.tab,selected && styles.selected,pressed && {opacity:0.78}]} onPress={()=>{
              const event = navigation.emit({type:'tabPress',target:route.key,canPreventDefault:true});
              if (!selected && !event.defaultPrevented) navigation.navigate(route.name);
            }}>
            <Ionicons name={tab.icon} color={selected ? '#fff' : c.muted} size={22}/>
          </Pressable>;
        })}
        </View>
      </View>
    </View>
  )}>
    {tabs.map(tab=><Tabs.Screen key={tab.name} name={tab.name}/>)}
  </Tabs>;
}

const styles = StyleSheet.create({
  footer:{position:'absolute',left:0,right:0,bottom:0,backgroundColor:'transparent'},
  frame:{width:'100%',maxWidth:500,alignSelf:'center',paddingHorizontal:24},
  dock:{alignSelf:'flex-start',maxWidth:'100%',flexDirection:'row',alignItems:'center',gap:8,padding:8,
    borderRadius:40,backgroundColor:'#f2f0ea',borderWidth:1,borderColor:c.line},
  tab:{width:60,height:60,borderRadius:30,
    backgroundColor:c.white,borderWidth:1,borderColor:c.line,justifyContent:'center',alignItems:'center'},
  selected:{backgroundColor:'#173d35',borderColor:'#173d35'},
});
