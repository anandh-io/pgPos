import {useState} from 'react';
import {FoodSelector,FoodPhoto} from '../src/FoodSelector';
import {Image,ScrollView,Text,View} from 'react-native';
import {useResource,useSession} from '../src/api';
import {dayNames,mealKeys,type WeeklyMenu} from '../src/types';
import {Button,Chip,DateField,Field,SaveState,Screen,Status,dateLabel,styles,today,useSave} from '../src/ui';

const names = {breakfast:'Tiffin',lunch:'Lunch',dinner:'Dinner'};
function Editor({source,day,onSaved}:{source:WeeklyMenu;day:string;onSaved:()=>void}) {
  const [week,setWeek] = useState(source.week);
  const [details,setDetails] = useState<NonNullable<WeeklyMenu['details']>>(()=>source.details ?? source.week.map(()=>({})));
  const [index,setIndex] = useState((new Date(day+'T00:00:00Z').getUTCDay()+6)%7);
  const [meal,setMeal] = useState<typeof mealKeys[number]>('breakfast');
  const {call} = useSession();
  const save = useSave();
  const info = details[index][meal] ?? {};
  function update(change:{foodId?:string;type?:string;photoId?:string}) {
    setDetails(previous=>previous.map((row,i)=>i===index ? {...row,[meal]:{...row[meal],...change}} : row));
  }
  return <>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:6}}>
      {dayNames.map((name,i)=><Chip key={name} label={name.slice(0,3)} selected={index===i} onPress={()=>setIndex(i)}/>)}
    </ScrollView>
    <View style={styles.card}>
      <Text style={styles.h2}>{dayNames[index]}</Text>
      <View style={styles.wrap}>{mealKeys.map(key=><Chip key={key} label={names[key]} selected={key===meal} onPress={()=>setMeal(key)}/>)}</View>
      <FoodSelector key={index+meal} value={week[index][meal] ?? ''} onSelect={food=>{
        setWeek(previous=>previous.map((row,i)=>i===index ? {...row,[meal]:food.text} : row));
        update({foodId:food._id,photoId:food.photoId});
      }}/>
      {info.photoId && <FoodPhoto id={info.photoId}/>}
      {!!week[index][meal] && <Button title="Mark unavailable" kind="secondary" onPress={()=>{
        setWeek(previous=>previous.map((row,i)=>i===index ? {...row,[meal]:null} : row));
        update({foodId:undefined,photoId:undefined,type:undefined});
      }}/>}
      <Text style={styles.label}>Food type</Text>
      <View style={styles.wrap}>{['Veg','Non-veg','Both'].map(type=><Chip key={type} label={type} selected={info.type===type} onPress={()=>update({type})}/>)}</View>
    </View>
    <SaveState {...save}/>
    <Button confirm={'Apply this weekly menu from '+dateLabel(day)+'?'} title={save.saving ? 'Saving…' : 'Save weekly menu'} disabled={save.saving} onPress={()=>void save.run(async()=>{
      const cleaned = week.map(row=>({breakfast:row.breakfast?.trim() || null,lunch:row.lunch?.trim() || null,dinner:row.dinner?.trim() || null}));
      await call('/weekly/'+day,'PUT',{week:cleaned,details});onSaved();
    },'Weekly menu saved')}/>
  </>;
}
export default function Weekly() {
  const [day,setDay] = useState(today);
  const result = useResource<WeeklyMenu>('/weekly?date='+day);
  return <Screen title="Weekly menu" back>
    <DateField label="Effective date" value={day} onChange={setDay} min={today()}/>
    <Text style={styles.muted}>Choose a day and meal to set its items from the food library.</Text>
    {!!result.data?.scheduled.length && <View style={styles.wrap}>{result.data.scheduled.map(value=><Chip key={value} label={dateLabel(value)} selected={value===day} onPress={()=>setDay(value)}/>)}</View>}
    <Status kind="form" {...result}/>
    {result.data && <Editor key={day} source={result.data} day={day} onSaved={result.reload}/>}
  </Screen>;
}
