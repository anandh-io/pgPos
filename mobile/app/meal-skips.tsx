import {useState} from 'react';
import {Text,View} from 'react-native';
import {useLocalSearchParams} from 'expo-router';
import {useResource} from '../src/api';
import {mealKeys} from '../src/types';
import {Chip,DateField,Empty,Screen,Status,styles,today} from '../src/ui';

type Meal = typeof mealKeys[number];
type Submission = {residentId:string;name?:string;code?:string;room?:string;floor?:string;meals:Meal[]};
const names = {breakfast:'Tiffin',lunch:'Lunch',dinner:'Dinner'};

export default function MealSkips() {
  const params=useLocalSearchParams<{day?:string;meal?:string}>();
  const [day,setDay]=useState(params.day && /^\d{4}-\d{2}-\d{2}$/.test(params.day) ? params.day : today());
  const [meal,setMeal]=useState<Meal|'all'>(mealKeys.find(key=>key===params.meal) ?? 'all');
  const report=useResource<Submission[]>('/meal-absence-report?day='+day);
  const rows=report.data ?? [];
  const visible=meal==='all' ? rows : rows.filter(row=>row.meals.includes(meal));
  return <Screen title="Meal skip requests" back>
    <DateField label="Meal date" value={day} onChange={value=>{if(value)setDay(value);}}/>
    <Status kind="person" count={3} {...report}/>
    {report.data && <>
      <View style={styles.wrap}>
        <Chip label={'All · '+rows.length} selected={meal==='all'} onPress={()=>setMeal('all')}/>
        {mealKeys.map(key=><Chip key={key} label={names[key]+' · '+rows.filter(row=>row.meals.includes(key)).length}
          selected={meal===key} onPress={()=>setMeal(key)}/>)}
      </View>
      {visible.length ? <View style={styles.card}>
        {visible.map((row,index)=><View key={row.residentId} style={{gap:4}}>
          {index>0 && <View style={[styles.divider,{marginBottom:9}]}/>}
          <Text style={styles.h2}>{row.name ?? 'Former resident'}</Text>
          <Text style={styles.muted}>{[row.code ?? (!row.name ? row.residentId : ''),row.floor && 'Floor '+row.floor,row.room && 'Room '+row.room].filter(Boolean).join(' · ')}</Text>
          <Text style={styles.text}>{mealKeys.filter(key=>row.meals.includes(key)).map(key=>names[key]).join(', ')}</Text>
        </View>)}
      </View> : <Empty text={meal==='all' ? 'No requests for this day.' : 'No requests for '+names[meal].toLowerCase()+' on this day.'}/>}
    </>}
  </Screen>;
}
