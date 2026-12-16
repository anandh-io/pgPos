import {useCallback,useRef,useState} from 'react';
import {FlatList,Pressable,Text,View} from 'react-native';
import {router,useFocusEffect} from 'expo-router';
import {Ionicons} from '@expo/vector-icons';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {errorMessage,useResource,useSession} from '../../src/api';
import {ResidentPhoto} from '../../src/ResidentPhoto';
import type {Paged,Person,PropertySettings} from '../../src/types';
import {Button,Field,Screen,Status,c,dateLabel,layout,styles} from '../../src/ui';

import {FloorRoomFilters} from '../../src/FloorRoomFilters';

export default function People() {
  const [status,setStatus] = useState('active');
  const [floor,setFloor]=useState('');
  const [room,setRoom]=useState('');
  const [options,setOptions]=useState<{floors:string[];rooms:string[]}>({floors:[],rooms:[]});
  const property=useResource<PropertySettings>('/property');
  const configured=Array.from({length:property.data?.floors ?? 0},(_,i)=>String(i+1));
  const numeric=(a:string,b:string)=>a.localeCompare(b,'en',{numeric:true});
  const floors=[...new Set([...configured,...options.floors])].sort(numeric);
  const [query,setQuery] = useState('');
  const [people,setPeople] = useState<Person[]>([]);
  const [count,setCount] = useState(0);
  const [busy,setBusy] = useState(true);
  const [error,setError] = useState('');
  const {call} = useSession();
  const insets = useSafeAreaInsets();
  const list = useRef<FlatList<Person>>(null);
  const cursor = useRef({page:1,loading:false,more:true});
  const term = query.trim();
  const load = useCallback(async()=>{
    const state = cursor.current;
    if (state.loading || !state.more) return;
    state.loading=true;setBusy(true);setError('');
    try {
      const params=new URLSearchParams({status,page:String(state.page),q:term,...(floor ? {floor} : {}),...(room ? {room} : {})});
      const data=await call<Paged<Person> & {floors?:string[];rooms?:string[]}>('/residents?'+params);
      if (cursor.current!==state) return;
      if(data.floors && data.rooms)setOptions({floors:data.floors,rooms:data.rooms});
      setPeople(previous=>{
        const byId = new Map(previous.map(person=>[person._id,person]));
        for(const person of data.items) byId.set(person._id,person);
        return [...byId.values()];
      });
      setCount(data.count);state.page++;state.more=data.page<data.pages;
    } catch(e) {if(cursor.current===state)setError(errorMessage(e));}
    finally {if(cursor.current===state){state.loading=false;setBusy(false);}}
  },[call,status,term,floor,room]);
  useFocusEffect(useCallback(()=>{
    cursor.current={page:1,loading:false,more:true};
    setPeople([]);setCount(0);list.current?.scrollToOffset({offset:0,animated:false});void load();
    return ()=>{cursor.current={page:1,loading:false,more:false};};
  },[load]));
  return <Screen back title="People" scrollable={false}>
    <FlatList ref={list} data={people} keyExtractor={person=>person._id} keyboardShouldPersistTaps="handled"
      style={[styles.frame,styles.fill]}
      contentContainerStyle={[styles.gutters,{paddingBottom:layout.tabClearance+insets.bottom}]}
      onEndReached={()=>{if(!error)void load();}} onEndReachedThreshold={0.45}
      ListHeaderComponent={<View style={{gap:14,paddingBottom:12}}>
        <Field label="Search residents" placeholder="Name, phone, floor or room" value={query} onChangeText={setQuery}/>
        <View style={styles.wrapSpread}>
          <View accessibilityRole="radiogroup" accessibilityLabel="Resident status" style={{flexDirection:'row',padding:3,borderRadius:24,backgroundColor:c.pale}}>
            {['active','moved'].map(key=>{
              const selected = status===key;
              return <Pressable key={key} accessibilityRole="radio" accessibilityState={{checked:selected}} onPress={()=>setStatus(key)}
                style={{minHeight:44,minWidth:80,paddingHorizontal:12,borderRadius:22,alignItems:'center',justifyContent:'center',backgroundColor:selected ? '#173d35' : 'transparent'}}>
                <Text style={[styles.label,{color:selected ? '#fff' : c.muted}]}>{key==='active' ? 'Active' : 'Inactive'}</Text>
              </Pressable>;
            })}
          </View>
          <Button title="Add" icon="person-add-outline" onPress={()=>router.push('/profile')}/>
        </View>
        <FloorRoomFilters floor={floor} room={room} floors={floors} rooms={[...options.rooms].sort(numeric)}
          onFloor={value=>{if(value!==floor){setFloor(value);setRoom('');setOptions(current=>({...current,rooms:[]}));}}} onRoom={setRoom}/>
        {busy && !people.length ? <Status busy kind="count"/> : <Text style={styles.muted}>{count} {count===1 ? 'resident' : 'residents'}</Text>}
      </View>}
      ItemSeparatorComponent={()=><View style={{height:9}}/>}
      renderItem={({item})=><Pressable accessibilityRole="button" accessibilityLabel={item.name+(status==='moved' ? ', inactive' : '')+', floor '+item.floor+', room '+item.room}
        onPress={()=>router.push({pathname:'/resident',params:{id:item._id}})}
        style={({pressed})=>[styles.peopleRow,{backgroundColor:pressed ? c.pale : 'transparent'}]}>
        <ResidentPhoto id={item._id} name={item.name}/>
        <View style={{flex:1,gap:6}}>
          <Text style={styles.emphasis}>{item.name}</Text>
          <View style={{flexDirection:'row',alignItems:'center',gap:5}}>
            <Ionicons name="bed-outline" size={16} color={c.muted}/>
            <Text style={styles.muted}>Room {item.room} · Floor {item.floor}</Text>
          </View>
          {status==='moved' && <View style={{alignSelf:'flex-start',flexDirection:'row',alignItems:'center',gap:4,paddingHorizontal:8,paddingVertical:3,borderRadius:10,backgroundColor:'#eae5da'}}>
            <Ionicons name="exit-outline" size={13} color="#514b40"/>
            <Text style={[styles.muted,{color:'#514b40'}]}>Inactive{item.moveOut ? ' · '+dateLabel(item.moveOut) : ''}</Text>
          </View>}
        </View>
        <Ionicons name="chevron-forward" size={18} color={c.muted}/>
      </Pressable>}
      ListFooterComponent={<Status kind={status==='moved'?'inactivePerson':'person'} count={3} busy={busy} error={error} reload={load}/>}
      ListEmptyComponent={!busy && !error ? <Text style={styles.muted}>{term || floor || room ? 'No residents match these filters.' : 'No residents in this group.'}</Text> : null}/>
  </Screen>;
}
