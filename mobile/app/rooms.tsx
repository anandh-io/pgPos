import {useState} from 'react';
import {Ionicons} from '@expo/vector-icons';
import {KeyboardAvoidingView,Modal,Platform,Pressable,ScrollView,Text,View} from 'react-native';
import {useResource,useSession} from '../src/api';
import {type PropertySettings} from '../src/types';
import {Button,Chip,Field,IconButton,SaveState,Screen,Status,rupees,styles,toPaise,useSave} from '../src/ui';

type Room = {floor:string;room:string;defaultRent:number;ac?:boolean};
function Rooms({floors}:{floors:number}) {
  const catalog = useResource<Room[]>('/rooms');
  const [editor,setEditor]=useState<{room?:Room}|null>(null);
  const [notice,setNotice]=useState('');
  return <><View style={styles.card}>
    <View style={styles.wrapSpread}><Text style={styles.h2}>Room directory</Text>
      <Button title="Add room" icon="add" onPress={()=>{setNotice('');setEditor({});}}/></View>
    <SaveState error="" saved={notice}/>
    <Status kind="rent" count={3} {...catalog}/>
    <View style={styles.row}>{['Floor','Room','Rent','AC'].map((label,i)=><Text key={label} style={[styles.label,{flex:i===2 ? 1.7 : 1}]}>{label}</Text>)}<View style={{width:18}}/></View>
    {catalog.data?.map(r=><Pressable key={JSON.stringify([r.floor,r.room])} accessibilityRole="button" accessibilityLabel={'Edit room '+r.room+' on floor '+r.floor}
      style={[styles.row,{minHeight:48,paddingVertical:8,borderBottomWidth:1,borderBottomColor:'#eee'}]} onPress={()=>{setNotice('');setEditor({room:r});}}>{[r.floor,r.room,rupees(r.defaultRent),r.ac===undefined ? '—' : r.ac ? 'Yes' : 'No'].map((value,i)=><Text key={i} style={[styles.text,{flex:i===2 ? 1.7 : 1}]}>{value}</Text>)}<Ionicons name="create-outline" size={18} color="#315549"/></Pressable>)}
    </View>
    {editor && <RoomEditor initial={editor.room} floors={floors} onClose={()=>setEditor(null)} onSaved={message=>{
      setEditor(null);catalog.reload();setNotice(message);
    }}/>}
  </>;
}
function RoomEditor({initial,floors,onClose,onSaved}:{initial?:Room;floors:number;onClose:()=>void;onSaved:(message:string)=>void}) {
  const {call}=useSession();
  const save=useSave();
  const editing=Boolean(initial);
  const [floor,setFloor]=useState(initial?.floor ?? '1');
  const [room,setRoom]=useState(initial?.room ?? '');
  const [rate,setRate]=useState(initial ? String(initial.defaultRent/100) : '');
  const [ac,setAc]=useState(Boolean(initial?.ac));
  const [prompt,setPrompt]=useState<'duplicate'|'delete'|null>(null);
  async function persist(update:boolean) {
    if (!(floor==='0' && editing) && (!/^[1-9]\d*$/.test(floor) || Number(floor)>floors)) throw new Error('Enter a configured floor.');
    if (!room.trim()) throw new Error('Enter a room number.');
    try {
      await call('/rooms',update ? 'PUT' : 'POST',{floor,room:room.trim(),defaultRent:toPaise(rate),ac});
    } catch(error) {
      if (!update && (error as {status?:number}).status===409) {setPrompt('duplicate');return;}
      throw error;
    }
    onSaved(update ? 'Room updated.' : 'Room added.');
  }
  return <Modal transparent animationType="fade" onRequestClose={()=>{if(!save.saving)onClose();}}>
    <KeyboardAvoidingView behavior={Platform.OS==='ios' ? 'padding' : undefined}
      style={{flex:1,justifyContent:'center',alignItems:'center',padding:20,backgroundColor:'rgba(21,34,29,0.4)'}}>
      <View accessibilityViewIsModal style={[styles.card,{width:'100%',maxWidth:420,maxHeight:'90%',padding:0}]}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{padding:20,gap:14}}>
          <View style={styles.spread}>
            <Text style={styles.h2}>{editing ? 'Edit room' : 'Add room'}</Text>
            <IconButton icon="close" label="Close room form" disabled={save.saving} onPress={onClose}/>
          </View>
    <View style={styles.row}>
      <View style={styles.fill}><Field editable={!editing && !prompt && !save.saving} label={'Floor (1–'+floors+')'} keyboardType="number-pad" value={floor} onChangeText={setFloor}/></View>
      <View style={styles.fill}><Field editable={!editing && !prompt && !save.saving} label="Room number" value={room} onChangeText={setRoom}/></View>
    </View>
    <Field editable={!prompt && !save.saving} label="Monthly rent (₹)" keyboardType="decimal-pad" value={rate} onChangeText={setRate}/>
    <View style={styles.wrap}><Chip label="Non-AC" selected={!ac} onPress={()=>{if(!prompt && !save.saving)setAc(false);}}/><Chip label="AC" selected={ac} onPress={()=>{if(!prompt && !save.saving)setAc(true);}}/></View>
    <SaveState error={save.error} saved=""/>
    {prompt ? <>
      <Text accessibilityRole="alert" style={styles.text}>{prompt==='duplicate'
        ? 'Room '+room.trim()+' already exists on floor '+floor+'. Update its rent and AC details?'
        : 'Delete room '+room.trim()+' from floor '+floor+'? Existing resident profiles and bills keep their room details.'}</Text>
      {prompt==='delete' ? <Button title="Confirm delete" kind="danger" disabled={save.saving} onPress={()=>void save.run(async()=>{
        await call('/rooms','DELETE',{floor,room:room.trim()});onSaved('Room deleted.');
      },'')}/> : <>
        <Button title="Update existing room" disabled={save.saving} onPress={()=>void save.run(()=>persist(true),'')}/>
        <Button title="Delete room" kind="danger" disabled={save.saving} onPress={()=>setPrompt('delete')}/>
      </>}
      <Button title="Cancel" kind="secondary" disabled={save.saving} onPress={()=>setPrompt(null)}/>
    </> : <>
      <Button confirm={editing ? 'Update the rent and AC details for room '+room+'?' : undefined} title={editing ? 'Update room' : 'Add room'} disabled={save.saving} onPress={()=>void save.run(()=>persist(editing),'')}/>
      {editing && <View style={styles.wrap}>
        <Button title="Cancel edit" kind="secondary" disabled={save.saving} onPress={onClose}/>
        <Button title="Delete room" kind="danger" disabled={save.saving} onPress={()=>setPrompt('delete')}/>
      </View>}
    </>}
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
  </Modal>;
}
export default function RoomsScreen() {
  const property = useResource<PropertySettings>('/property');
  return <Screen title="Rooms and rates" back><Status kind="rent" count={3} {...property}/>{property.data && <Rooms floors={property.data.floors}/>}</Screen>;
}
