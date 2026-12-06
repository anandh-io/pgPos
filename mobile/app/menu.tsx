import {useState} from 'react';
import {View} from 'react-native';
import {useLocalSearchParams} from 'expo-router';
import {useResource,useSession} from '../src/api';
import {FoodSelector} from '../src/FoodSelector';
import {mealKeys,type DayMenu} from '../src/types';
import {Button,Chip,DateField,Field,Row,SaveState,Screen,Status,styles,today,useSave} from '../src/ui';

function MealEditor({menu,onSaved,initial}:{initial:typeof mealKeys[number];menu:DayMenu;onSaved:()=>void}) {
  const [meal,setMeal] = useState<typeof mealKeys[number]>(initial);
  const [value,setValue] = useState(menu.meals[initial] ?? '');
  const [foodId,setFoodId]=useState(menu.foodIds?.[initial]);
  const [type,setType] = useState(menu.types?.[initial] ?? '');
  const [unavailable,setUnavailable] = useState(false);
  const {call} = useSession();
  const save = useSave();
  return <View style={styles.card}>
    <View style={styles.wrap}>{mealKeys.map(item=><Chip key={item} label={item==='breakfast' ? 'Tiffin' : item[0].toUpperCase()+item.slice(1)} selected={item===meal} onPress={()=>{setMeal(item);setFoodId(menu.foodIds?.[item]);setType(menu.types?.[item] ?? '');setValue(menu.meals[item] ?? '');setUnavailable(false);}}/>)}</View>
    <Chip label="Mark unavailable" selected={unavailable} onPress={()=>setUnavailable(v=>!v)}/>
    {!unavailable && <FoodSelector key={meal} value={value} onSelect={food=>{setFoodId(food._id);setValue(food.text);}}/>}
    {!unavailable && <View style={styles.wrap}>{['Veg','Non-veg','Both'].map(t=><Chip key={t} label={t} selected={type===t} onPress={()=>setType(t)}/>)}</View>}
    <SaveState {...save}/>
    <Button confirm={'Update '+meal+' for '+menu.date+'?'} title={save.saving ? 'Saving…' : 'Save meal'} disabled={save.saving || (!unavailable && (!foodId || !type))} onPress={()=>void save.run(async()=>{await call('/menu/'+menu.date,'PATCH',{foodIds:{[meal]:unavailable ? null : foodId},types:type ? {[meal]:type} : undefined});onSaved();},'Meal saved')}/>
  </View>;
}
export default function MenuScreen() {
  const {mode,meal,date} = useLocalSearchParams<{mode?:string;meal?:string;date?:string}>();
  const editing = mode === 'edit';
  const [day,setDay] = useState(()=>editing && date && /^\d{4}-\d{2}-\d{2}$/.test(date) && date>=today() && Number.isFinite(Date.parse(date)) ? date : today());
  const result = useResource<DayMenu>('/menu/' + day);
  return <Screen title={editing ? 'Change a meal' : 'Menu history'} back>
    <DateField label="Menu date" value={day} onChange={setDay} min={editing ? today() : undefined} max={editing ? undefined : today()}/>
    <Status kind="summary" {...result}/>
    {result.data && <View style={styles.card}>{mealKeys.map(meal=><Row key={meal} title={meal[0].toUpperCase()+meal.slice(1)} sub={result.data?.meals[meal] ?? 'Unavailable'}/>)}</View>}
    {editing && result.data && <MealEditor initial={mealKeys.find(key=>key===meal) ?? 'breakfast'} key={day} menu={result.data} onSaved={result.reload}/>}
  </Screen>;
}
