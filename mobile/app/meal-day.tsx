import {Image,Text,View} from 'react-native';
import {useLocalSearchParams} from 'expo-router';
import {useResource} from '../src/api';
import {mealKeys,type DayMenu,type PropertySettings} from '../src/types';
import {Screen,Status,dateLabel,styles,today} from '../src/ui';

const names={breakfast:'Tiffin',lunch:'Lunch',dinner:'Dinner'};
export default function MealDay() {
  const params=useLocalSearchParams<{day?:string}>();
  const day=params.day && /^\d{4}-\d{2}-\d{2}$/.test(params.day) && Number.isFinite(Date.parse(params.day)) ? params.day : today();
  const menu=useResource<DayMenu>('/menu/'+day);
  const property=useResource<PropertySettings>('/property');
  return <Screen title={dateLabel(day)} back>
    <Status kind="meal" count={3} busy={(!menu.data && menu.busy) || (!property.data && property.busy)}
      error={menu.error || property.error} reload={()=>{menu.reload();property.reload();}}/>
    {menu.data && property.data && mealKeys.map(key=>{
      const item=menu.data!.meals[key], image=menu.data!.photos?.[key], time=property.data!.times[key];
      return <View key={key} style={[styles.card,{padding:0,overflow:'hidden',gap:0}]}>
        {item && <Image source={image ? {uri:image} : require('../assets/meal.jpg')} accessibilityLabel={names[key]+' meal'} resizeMode="cover" style={{width:'100%',height:145}}/>}
        <View style={{padding:16,gap:7}}>
          <View style={[styles.spread,{flexWrap:'wrap'}]}><Text style={styles.h2}>{names[key]}</Text><Text style={styles.label}>{time.start} – {time.end}</Text></View>
          <Text style={styles.text}>{item ?? 'Unavailable'}</Text>
          {!!item && <Text style={styles.muted}>{menu.data!.types?.[key] ?? 'Type unspecified'}</Text>}
        </View>
      </View>;
    })}
  </Screen>;
}
