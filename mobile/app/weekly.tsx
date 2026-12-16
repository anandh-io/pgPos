import {useState} from 'react';
import {Text,View} from 'react-native';
import {FoodSelector,FoodPhoto} from '../src/FoodSelector';
import {useResource,useSession} from '../src/api';
import {dayNames,mealKeys,type WeeklyMenu} from '../src/types';
import {Button,Chip,DateField,Row,SaveState,Screen,Status,c,styles,today,useSave} from '../src/ui';

const mealNames = {breakfast:'Tiffin',lunch:'Lunch',dinner:'Dinner'};
type Meal = typeof mealKeys[number];

function Editor({source,day,onSaved}:{source:WeeklyMenu;day:string;onSaved:()=>void}) {
  const [week,setWeek] = useState(source.week);
  const [details,setDetails] = useState<NonNullable<WeeklyMenu['details']>>(()=>source.details ?? source.week.map(()=>({})));
  const [openDay,setOpenDay] = useState<number>();
  const [activeMeal,setActiveMeal] = useState<{day:number;meal:Meal}>();
  const [foodId,setFoodId] = useState('');
  const [foodText,setFoodText] = useState('');
  const [photoId,setPhotoId] = useState('');
  const [type,setType] = useState('');
  const {call} = useSession();
  const save = useSave();

  function openMeal(index:number,meal:Meal) {
    const info=details[index]?.[meal] ?? {};
    setOpenDay(index);
    setActiveMeal({day:index,meal});
    setFoodId(info.foodId ?? '');
    setFoodText(week[index]?.[meal] ?? '');
    setPhotoId(info.photoId ?? '');
    setType(info.type ?? '');
  }

  async function saveMeal() {
    if(!activeMeal || !foodId || !type) return;
    const {day:index,meal}=activeMeal;
    const nextWeek=week.map((row,i)=>i===index ? {...row,[meal]:foodText} : row);
    const nextDetails=details.map((row,i)=>i===index ? {...row,[meal]:{foodId,type,photoId}} : row);
    await call('/weekly/'+day,'PUT',{week:nextWeek,details:nextDetails});
    setWeek(nextWeek);
    setDetails(nextDetails);
    setActiveMeal(undefined);
    onSaved();
  }

  return <View style={{gap:10}}>
    <SaveState {...save}/>
    {dayNames.map((name,index)=>{
      const count=mealKeys.filter(meal=>week[index]?.[meal]).length;
      const expanded=openDay===index;
      return <View key={name} style={styles.card}>
        <Row title={name} sub={`${count} of 3 meals added`} right={<Text style={styles.muted}>{expanded?'Close':'Open'}</Text>}
          onPress={()=>{setOpenDay(expanded?undefined:index);setActiveMeal(undefined);}}/>
        {expanded && <View style={{gap:4}}>
          {mealKeys.map(meal=>{
            const selected=activeMeal?.day===index && activeMeal.meal===meal;
            const current=week[index]?.[meal];
            return <View key={meal}>
              <Row title={mealNames[meal]} sub={current || 'Food not added'}
                right={<Text style={[styles.label,{color:current?c.green:c.muted}]}>{selected?'Selected':current?'Edit':'Add'}</Text>}
                onPress={()=>openMeal(index,meal)}/>
              {selected && <View style={[styles.card,{padding:14,marginTop:4,backgroundColor:'#fff'}]}>
                <FoodSelector key={`${index}-${meal}`} value={foodText} onSelect={food=>{
                  setFoodId(food._id);setFoodText(food.text);setPhotoId(food.photoId);
                }}/>
                {!!photoId && <FoodPhoto id={photoId}/>}
                <Text style={styles.label}>Food type</Text>
                <View style={styles.wrap}>{['Veg','Non-veg','Both'].map(value=><Chip key={value} label={value} selected={type===value} onPress={()=>setType(value)}/>)}</View>
                <Button title={save.saving?'Saving…':current?'Update meal':'Add meal'} disabled={save.saving||!foodId||!type}
                  confirm={`${current?'Update':'Add'} ${mealNames[meal]} for ${name}?`}
                  onPress={()=>void save.run(saveMeal,`${mealNames[meal]} saved`)}/>
              </View>}
            </View>;
          })}
        </View>}
      </View>;
    })}
  </View>;
}

export default function Weekly() {
  const [day,setDay] = useState(today);
  const result = useResource<WeeklyMenu>('/weekly?date='+day);
  return <Screen title="Weekly menu" back>
    <DateField label="Effective date" value={day} onChange={setDay} min={today()}/>
    <Text style={styles.muted}>Add foods to the library first, then choose a day and set its Tiffin, Lunch and Dinner.</Text>
    {!!result.data?.scheduled.length && <View style={styles.wrap}>{result.data.scheduled.map(value=><Chip key={value} label={value} selected={value===day} onPress={()=>setDay(value)}/>)}</View>}
    <Status kind="weekly" count={7} {...result}/>
    {result.data && <Editor key={day} source={result.data} day={day} onSaved={result.reload}/>}
  </Screen>;
}
