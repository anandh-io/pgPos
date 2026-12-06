import {useState} from 'react';
import {Text,View} from 'react-native';
import {useResource,useSession} from '../src/api';
import {mealKeys} from '../src/types';
import {ActionDialog,Button,Chip,SaveState,Screen,Status,dateLabel,styles,today,useSave} from '../src/ui';

export default function MealAbsence() {
  const first = today();
  const days = [0,1,2].map(offset=>new Date(Date.parse(first+'T00:00:00Z')+offset*86400000).toISOString().slice(0,10));
  const [day,setDay] = useState(first);



  const [receipt,setReceipt]=useState('');
  const [meals,setMeals] = useState<string[]>([]);
  const history = useResource<{day:string;meals:string[]}[]>('/meal-absences');
  const submitted=history.data?.find(row=>row.day===day)?.meals ?? [];
  const available=mealKeys.filter(meal=>!submitted.includes(meal));
  const pending=available.filter(meal=>meals.includes(meal));
  const names={breakfast:'Tiffin',lunch:'Lunch',dinner:'Dinner'};
  const {call} = useSession();
  const save = useSave();
  return <Screen title="Meal absence request" back>
    <View style={styles.card}>
      <Text style={styles.h2}>Which day?</Text>
      <View style={styles.wrap}>{days.map(d=><Chip key={d} label={dateLabel(d)} selected={day===d} onPress={()=>{if(!save.saving){setDay(d);setMeals([]);}}}/>)}</View>
      <Text style={styles.h2}>Meals to skip</Text>
      <Status kind="inline" {...history}/>
      {history.data && <>
        {submitted.length>0 && <Text style={styles.label}>Submitted · {mealKeys.filter(m=>submitted.includes(m)).map(m=>names[m]).join(', ')}</Text>}
        {available.length>0 ? <View style={styles.wrap}>{available.map(meal=><Chip key={meal} label={names[meal]} selected={pending.includes(meal)}
          onPress={()=>{if(!save.saving)setMeals(current=>current.includes(meal) ? current.filter(m=>m!==meal) : [...current,meal]);}}/>)}
          {available.length>1 && <Chip label={submitted.length ? 'All remaining' : 'All meals'} selected={pending.length===available.length}
            onPress={()=>{if(!save.saving)setMeals(pending.length===available.length ? [] : available);}}/>}
        </View> : <Text style={styles.muted}>All three meals have been submitted for this day.</Text>}
      </>}
    </View>
    <SaveState {...save}/>
    <Button confirm={dateLabel(day)+' · '+pending.map(m=>names[m]).join(', ')+'. Submitted meals cannot be removed.'} title={save.saving ? 'Submitting…' : 'Submit request'} disabled={save.saving || history.busy || !history.data || !pending.length || !days.includes(day)}
      onPress={()=>void save.run(async()=>{await call('/meal-absences','POST',{day,meals:pending});setReceipt(dateLabel(day)+' · '+pending.map(m=>names[m]).join(', '));setMeals([]);history.reload();},'' )}/>
    {!!receipt && <ActionDialog title="Meal skip submitted" message={receipt} action="Done" onDone={()=>setReceipt('')}/>}
    <View style={styles.card}><Text style={styles.h2}>My requests</Text>
      {history.data?.length===0 && <Text style={styles.muted}>You haven’t submitted any requests yet.</Text>}
      {history.data?.map(row=><Text key={row.day} style={styles.text}>{dateLabel(row.day)} · {mealKeys.filter(m=>row.meals.includes(m)).map(m=>({breakfast:'Tiffin',lunch:'Lunch',dinner:'Dinner'})[m]).join(', ')}</Text>)}
    </View>
  </Screen>;
}
