import {Image,Pressable,Text,View} from 'react-native';
import {router} from 'expo-router';
import {Ionicons} from '@expo/vector-icons';
import {useResource} from '../../src/api';
import {mealKeys,type DayMenu,type Menu} from '../../src/types';
import {Screen,Status,c,dateLabel,styles,today} from '../../src/ui';

type MenuDay=Pick<DayMenu,'meals'|'types'|'override'> & {day:string;photoIds:Partial<Record<keyof Menu,string>>};
const weekday=new Intl.DateTimeFormat('en-IN',{weekday:'long',timeZone:'UTC'});
const names={breakfast:'Tiffin',lunch:'Lunch',dinner:'Dinner'};
export default function ResidentWeek() {
  const report=useResource<{days:MenuDay[];photos:Record<string,string>}>('/me/weekly-menu?includePhotos=1');
  return <Screen back title="Weekly menu">
    <Status kind="summary" count={3} {...report}/>
    {report.data?.days.map(({day,meals,photoIds})=><Pressable key={day} accessibilityRole="button"
      accessibilityLabel={[dateLabel(day),...mealKeys.map(key=>names[key]+', '+(meals[key] ?? 'Unavailable'))].join('. ')}
      style={({pressed})=>[styles.card,{backgroundColor:pressed ? c.pale : c.white}]}
      onPress={()=>router.push({pathname:'/meal-day',params:{day}})}>
      <View style={styles.spread}>
        <View><Text style={styles.h2}>{day===today() ? 'Today' : weekday.format(new Date(day+'T00:00:00Z'))}</Text>
          <Text style={styles.muted}>{dateLabel(day)}</Text></View>
        <Ionicons name="chevron-forward" size={19} color={c.muted}/>
      </View>
      <View>
        {mealKeys.map(key=>{
          const image=report.data?.photos[photoIds[key] ?? ''];
          return <View key={key} style={[styles.row,{gap:14,paddingVertical:10,borderTopWidth:1,borderTopColor:c.line}]}>
            <View style={{width:56,height:56,borderRadius:12,overflow:'hidden',backgroundColor:'#edf1ea',alignItems:'center',justifyContent:'center'}}>
              {meals[key] && image ? <Image source={{uri:image}} style={{width:'100%',height:'100%'}}/> :
                <Ionicons name="restaurant-outline" size={20} color={c.muted}/>}
            </View>
            <View style={{flex:1,gap:2}}>
              <Text style={styles.muted}>{names[key]}</Text>
              <Text style={styles.value}>{meals[key] ?? 'Unavailable'}</Text>
            </View>
          </View>;
        })}
      </View>
    </Pressable>)}
  </Screen>;
}
