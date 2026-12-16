import {useEffect,useState} from 'react';
import {Text,View} from 'react-native';
import {useResource,useSession} from '../src/api';
import {NextMealCard,type MealAbsenceRecord} from '../src/NextMealCard';
import {mealKeys,type DayMenu,type PropertySettings} from '../src/types';
import {mealWindow,skipWindow} from '../src/mealWindow';
import {ActionDialog,Button,Chip,Field,Screen,Status,dateLabel,styles,today,useSave} from '../src/ui';

type Meal=typeof mealKeys[number];
const names={breakfast:'Tiffin',lunch:'Lunch',dinner:'Dinner'};

const phaseColors={
  Open:'#f0f8f1',
  'Requests closed':'#d3ecd9',
  'In progress':'#fff1c4',
  Completed:'#eeefee',
};

export default function MealAbsence() {
  const [now,setNow]=useState(Date.now);
  useEffect(()=>{const timer=setInterval(()=>setNow(Date.now()),1000);return ()=>clearInterval(timer);},[]);
  const [selected,setSelected]=useState('');
  const [choice,setChoice]=useState<{day:string;meal:Meal;skip:boolean}>();
  const [reason,setReason]=useState('');
  const history=useResource<MealAbsenceRecord[]>('/meal-absences');
  const settings=useResource<PropertySettings>('/property');
  const {call}=useSession();
  const save=useSave();
  const times=settings.data?.times;
  const schedule=times && mealWindow(times,new Date(now));
  const next=schedule?.slots[0];
  const days=next ? [0,1,2].map(offset=>new Date(Date.parse(next.day+'T00:00:00Z')+offset*86400000).toISOString().slice(0,10)) : [];
  const day=days.includes(selected) ? selected : days[0];
  const submitted=history.data?.find(row=>row.day===day)?.meals ?? [];
  const menu=useResource<DayMenu>('/menu/'+(day ?? today()));
  const editable=choice && times && days.includes(choice.day) && skipWindow(choice.day,times[choice.meal],now).status==='Open';
  const close=()=>{if(!save.saving)setChoice(undefined);};
  return <Screen title="Skip my meal" back>
    <Text style={styles.text}>You can change your meal choice until four hours before service.</Text>
    <Status kind="absence" busy={(!times && settings.busy) || (!history.data && history.busy)}
      error={settings.error || history.error} reload={()=>{settings.reload();history.reload();}}/>
    {next && times && history.data && <>
    <NextMealCard slot={next} times={times} absences={history.data}/>
    <View style={styles.wrap}>{days.map(d=><Chip key={d} label={d===schedule?.day ? 'Today' : d===schedule?.tomorrow ? 'Tomorrow' : dateLabel(d)} selected={day===d} onPress={()=>{if(!save.saving){setSelected(d);}}}/>)}</View>
    {day && <Text style={styles.h2}>{dateLabel(day)}</Text>}
    <Status error={menu.error} reload={menu.reload}/>
    </>}
    {times && history.data && mealKeys.map(m=>{
      const {status,deadline}=skipWindow(day,times[m],now);
      const open=status==='Open';
      const skipped=submitted.includes(m);
      const attendance=status==='Completed' ? (skipped ? 'Skipped' : 'Attended') : (skipped ? 'Skipping' : 'Attending');
      const phase=open ? 'Edit until '+deadline : status==='In progress' ? 'Serving now' : status==='Requests closed' ? 'Starting soon · Requests closed' : 'Completed';
      return <View key={m} style={[styles.card,{gap:12,backgroundColor:phaseColors[status]}]}>
        <View style={styles.wrapSpread}><Text style={styles.h2}>{names[m]}</Text><Text style={[styles.label,styles.attendanceBadge,skipped && styles.skippedBadge]}>{attendance}</Text></View>
        {menu.busy && !menu.data && <Status kind="mealItems" busy/>}
        {menu.data && <View style={styles.fieldGroup}>
          <Text style={styles.muted}>Items served</Text>
          <Text style={styles.value}>{menu.data.meals[m] || 'Menu not available'}</Text>
        </View>}
        <View style={styles.detailRow}>
          <Text style={styles.muted}>Serving time</Text>
          <Text style={styles.value}>{times[m].start} – {times[m].end}</Text>
          <Text style={styles.text}>{phase}</Text>
        </View>
        {open && <Button title={skipped ? 'Attend meal' : 'Skip meal'} kind={skipped ? 'activate' : 'danger'} icon={skipped ? 'checkmark-circle-outline' : 'remove-circle-outline'} disabled={history.busy || save.saving}
          onPress={()=>{setReason('');setChoice({day,meal:m,skip:!skipped});}}/>}
      </View>;
    })}
    {choice && <ActionDialog title={choice.skip ? 'Skip this meal?' : 'Attend this meal?'}
      message={names[choice.meal]+' · '+dateLabel(choice.day)}
      action={save.saving ? 'Saving…' : choice.skip ? 'Confirm skip' : 'Confirm attendance'}
      disabled={!editable || save.saving} onCancel={close} onDone={()=>void save.run(async()=>{
        if(!editable)return;
        await call('/meal-absences','POST',{day:choice.day,meals:choice.skip ? [choice.meal] : [],attending:choice.skip ? [] : [choice.meal],...(choice.skip && {reason:reason.trim()})});
        history.reload();setChoice(undefined);
      },'')}>
      {choice.skip && <Field label="Reason (optional)" value={reason} onChangeText={setReason} editable={!save.saving} multiline maxLength={300}/>}
      {!editable && <Text style={styles.muted}>The deadline for this meal has passed.</Text>}
      {!!save.error && <Text accessibilityRole="alert" style={styles.text}>{save.error}</Text>}
    </ActionDialog>}
  </Screen>;
}
