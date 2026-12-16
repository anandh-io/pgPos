import {useState} from 'react';
import {Text,View} from 'react-native';
import {useLocalSearchParams} from 'expo-router';
import {useResource,useSession} from '../src/api';
import {FoodSelector} from '../src/FoodSelector';
import {mealKeys,type DayMenu} from '../src/types';
import {Button,Chip,DateField,Field,Row,SaveState,Screen,Status,dateLabel,styles,today,useSave} from '../src/ui';

function MealEditor({menu,onSaved,initial}:{initial:typeof mealKeys[number];menu:DayMenu;onSaved:()=>void}) {
  const meal=initial;
  const [value,setValue] = useState(menu.meals[meal] ?? '');
  const [foodId,setFoodId]=useState(menu.foodIds?.[meal]);
  const [type,setType] = useState(menu.types?.[meal] ?? '');
  const {call} = useSession();
  const save = useSave();
  return <View style={styles.card}>
    <Text style={styles.label}>{dateLabel(menu.date)}</Text>
    <Text style={styles.h2}>{meal==='breakfast' ? 'Tiffin' : meal[0].toUpperCase()+meal.slice(1)}</Text>
    <FoodSelector value={value} onSelect={food=>{setFoodId(food._id);setValue(food.text);}}/>
    <View style={styles.wrap}>{['Veg','Non-veg','Both'].map(t=><Chip key={t} label={t} selected={type===t} onPress={()=>setType(t)}/>)}</View>
    <SaveState {...save}/>
    <Button confirm={'Update '+meal+' for '+menu.date+'?'} title={save.saving ? 'Saving…' : 'Save meal'} disabled={save.saving || !foodId || !type} onPress={()=>void save.run(async()=>{await call('/menu/'+menu.date,'PATCH',{foodIds:{[meal]:foodId},types:{[meal]:type}});onSaved();},'Meal saved')}/>
  </View>;
}
export default function MenuScreen() {
  const {mode,meal,date} = useLocalSearchParams<{mode?:string;meal?:string;date?:string}>();
  const editing = mode === 'edit';
  const initial=mealKeys.find(key=>key===meal) ?? 'breakfast';
  const [day,setDay] = useState(()=>editing && date && /^\d{4}-\d{2}-\d{2}$/.test(date) && date>=today() && Number.isFinite(Date.parse(date)) ? date : today());
  const result = useResource<DayMenu>('/menu/' + day);
  const mealTitle=initial==='breakfast' ? 'Tiffin' : initial[0].toUpperCase()+initial.slice(1);
  return <Screen title={editing ? 'Edit '+mealTitle : 'Menu history'} back>
    {editing ? <Text style={styles.muted}>Update only this meal. Choose a saved food from the search list.</Text> : <DateField label="Menu date" value={day} onChange={setDay} max={today()}/>}
    <Status kind={editing?'editMeal':'menuHistory'} {...result}/>
    {!editing && result.data && <View style={styles.card}>{mealKeys.map(item=><Row key={item} title={item==='breakfast' ? 'Tiffin' : item[0].toUpperCase()+item.slice(1)} sub={result.data?.meals[item] ?? 'Unavailable'}/>)}</View>}
    {editing && result.data && <MealEditor initial={initial} key={day+initial} menu={result.data} onSaved={result.reload}/>}
  </Screen>;
}
