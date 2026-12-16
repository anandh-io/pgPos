import {useState} from 'react';
import {Text,View} from 'react-native';
import {router,useLocalSearchParams} from 'expo-router';
import {useResource,useSession} from '../src/api';
import {mealKeys,type PropertySettings} from '../src/types';
import {Button,Field,SaveState,Screen,Status,styles,toPaise,useSave} from '../src/ui';

function Editor({initial,meals}:{initial:PropertySettings;meals:boolean}) {
  const {call} = useSession();
  const save = useSave();
  const [draft,setDraft] = useState(initial);
  const [count,setCount] = useState(String(initial.floors));
  const [savedCount,setSavedCount] = useState(initial.floors);
  const [advance,setAdvance] = useState(String(initial.advance/100));
  return <>
    {!meals && <View style={{gap:16}}>
      <Field label="Number of floors" keyboardType="number-pad" value={count} onChangeText={setCount}/>
      {count!==String(savedCount) && <Text style={styles.muted}>Save settings to use the new floor count.</Text>}
      <Field label="Property name" value={draft.name} onChangeText={name=>setDraft({...draft,name})}/>
      <Field label="Standard advance (₹)" keyboardType="decimal-pad" value={advance} onChangeText={setAdvance}/>
      <Button title="Edit owner contact number" kind="secondary" onPress={()=>router.push('/owner-profile')}/>
    </View>}
    {meals && <View style={{gap:16}}>
      <Text style={styles.muted}>Enter 24-hour times, such as 14:30.</Text>
      {mealKeys.map(meal=><View key={meal} style={{gap:5}}>
        <Text style={styles.label}>{{breakfast:'Tiffin',lunch:'Lunch',dinner:'Dinner'}[meal]}</Text>
        <View style={styles.row}>{(['start','end'] as const).map(key=><View key={key} style={styles.fill}>
          <Field label={key==='start' ? 'From' : 'Until'} value={draft.times[meal][key]} maxLength={5}
            onChangeText={v=>setDraft({...draft,times:{...draft.times,[meal]:{...draft.times[meal],[key]:v}}})}/>
        </View>)}</View>
      </View>)}
      <Field label="Meal instructions" multiline value={draft.instructions} onChangeText={instructions=>setDraft({...draft,instructions})}/>
    </View>}
    <SaveState {...save}/>
    <Button confirm={meals ? "Apply these food timings and meal instructions?" : "Apply these property details?"} title="Save settings" disabled={save.saving} onPress={()=>void save.run(async()=>{
      if (!/^[1-9]\d*$/.test(count)) throw new Error('Enter a whole number of floors starting at 1.');
      await call('/property','PUT',{...draft,contact:undefined,floors:Number(count),advance:toPaise(advance)});
      setSavedCount(Number(count));
    },'Settings saved')}/>
  </>;
}
export default function PropertyPreferences() {
  const {section}=useLocalSearchParams<{section?:string}>();
  const meals=section==='meals';
  const property=useResource<PropertySettings>('/property');
  return <Screen title={meals ? 'Meal service' : 'Property details'} back>
    <Status kind={meals?'service':'property'} {...property}/>{property.data && <Editor key={section} initial={property.data} meals={meals}/>}
  </Screen>;
}
