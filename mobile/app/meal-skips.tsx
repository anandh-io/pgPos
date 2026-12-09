import {useEffect,useState} from 'react';
import {Modal,Pressable,ScrollView,StyleSheet,Text,View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {useLocalSearchParams} from 'expo-router';
import {useResource} from '../src/api';
import {skipWindow} from '../src/mealWindow';
import {mealKeys,type PropertySettings} from '../src/types';
import {Ionicons} from '@expo/vector-icons';
import {MealDatePicker} from '../src/MealDatePicker';
import {Empty,IconButton,Screen,Status,c,styles,today} from '../src/ui';

type Meal = typeof mealKeys[number];
type Submission = {residentId:string;name?:string;code?:string;room?:string;floor?:string;meals:Meal[];reasons?:Partial<Record<Meal,string>>};
const names = {all:'All meals',breakfast:'Tiffin',lunch:'Lunch',dinner:'Dinner'};

export default function MealSkips() {
  const insets=useSafeAreaInsets();
  const params=useLocalSearchParams<{day?:string;meal?:string}>();
  const [day,setDay]=useState(params.day && /^\d{4}-\d{2}-\d{2}$/.test(params.day) ? params.day : today());
  const [meal,setMeal]=useState<Meal|'all'>(mealKeys.find(key=>key===params.meal) ?? 'all');
  const [mealOpen,setMealOpen]=useState(false);
  const report=useResource<Submission[]>('/meal-absence-report?day='+day);
  const settings=useResource<PropertySettings>('/property');
  const [now,setNow]=useState(Date.now);
  useEffect(()=>{
    const timer=setInterval(()=>{setNow(Date.now());report.reload();},60000);
    return ()=>clearInterval(timer);
  },[report.reload]);
  const period=meal==='all' ? undefined : settings.data?.times[meal];
  const window=period && skipWindow(day,period,now);
  const rows=report.data ?? [];
  const visible=meal==='all' ? rows : rows.filter(row=>row.meals.includes(meal));
  return <Screen title="Meal skip requests" back backLabel="Home">
    <MealDatePicker value={day} onChange={value=>{setDay(value);setMealOpen(false);}}/>
    <Status kind="person" count={3} {...report}/>
    {report.data && <>
      <View style={styles.fieldGroup}>
        <Text style={styles.label}>Meal</Text>
        <Pressable accessibilityRole="button" accessibilityLabel={'Meal, '+names[meal]+', '+visible.length+' requests'}
          accessibilityState={{expanded:mealOpen}} style={[styles.input,styles.spread,mealOpen && styles.mealChoiceActive]} onPress={()=>setMealOpen(true)}>
          <Text style={styles.value}>{names[meal]}</Text>
          <Ionicons name={mealOpen ? 'chevron-up' : 'chevron-down'} size={17} color={c.muted}/>
        </Pressable>
        <Modal visible={mealOpen} transparent animationType="slide" onRequestClose={()=>setMealOpen(false)}>
          <View style={styles.mealSheetOverlay}>
            <Pressable accessible={false} style={StyleSheet.absoluteFill} onPress={()=>setMealOpen(false)}/>
            <View accessibilityViewIsModal style={[styles.mealSheet,{paddingBottom:Math.max(16,insets.bottom)}]}>
              <View style={styles.spread}>
                <Text accessibilityRole="header" style={styles.h2}>Select meal</Text>
                <IconButton icon="close" label="Close meal options" onPress={()=>setMealOpen(false)}/>
              </View>
              <ScrollView keyboardShouldPersistTaps="handled" bounces={false}>
                {(['all',...mealKeys] as const).map(key=>{
                  const selected=meal===key;
                  const count=key==='all' ? rows.length : rows.filter(row=>row.meals.includes(key)).length;
                  return <Pressable key={key} accessibilityRole="button" accessibilityState={{selected}}
                    accessibilityLabel={names[key]+', '+count+' requests'} onPress={()=>{setMeal(key);setMealOpen(false);}}
                    style={({pressed})=>[styles.mealChoiceRow,selected && styles.mealChoiceActive,pressed && {backgroundColor:c.pale}]}>
                    <View style={styles.mealChoiceMark}>
                      {selected && <Ionicons name="checkmark-circle" size={20} color="#205344"/>}
                    </View>
                    <Text style={[styles.fill,selected ? styles.emphasis : styles.value]}>{names[key]}</Text>
                    <Text style={[styles.muted,styles.mealChoiceCount]}>{count} {count===1 ? 'request' : 'requests'}</Text>
                  </Pressable>;
                })}
              </ScrollView>
            </View>
          </View>
        </Modal>
      </View>
      {window && period && <View style={{gap:4}}>
        <Text style={styles.h2}>{visible.length} skipping · {meal==='all' ? 'All meals' : names[meal]}</Text>
        <Text style={styles.muted}>{period.start} – {period.end} · {window.status==='Open' ? 'Editable until '+window.deadline : window.status}</Text>
      </View>}
      {visible.length ? <View style={styles.card}>
        {visible.map((row,index)=><View key={row.residentId} style={{gap:4}}>
          {index>0 && <View style={[styles.divider,{marginBottom:9}]}/>}
          <Text style={styles.h2}>{row.name ?? 'Former resident'}</Text>
          <Text style={styles.muted}>{[row.code ?? (!row.name ? row.residentId : ''),row.floor && 'Floor '+row.floor,row.room && 'Room '+row.room].filter(Boolean).join(' · ')}</Text>
          {row.meals.filter(key=>meal==='all' || key===meal).map(key=><Text key={key} style={styles.text}>{names[key]}{row.reasons?.[key] ? ' · '+row.reasons[key] : ''}</Text>)}
        </View>)}
      </View> : <Empty text={meal==='all' ? 'No requests for this day.' : 'No requests for '+names[meal].toLowerCase()+' on this day.'}/>}
    </>}
  </Screen>;
}
