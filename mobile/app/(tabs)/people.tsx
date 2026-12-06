import {useCallback,useRef,useState} from 'react';
import {FlatList,Pressable,Text,View} from 'react-native';
import {router,useFocusEffect} from 'expo-router';
import {Ionicons} from '@expo/vector-icons';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {errorMessage,useSession} from '../../src/api';
import {ResidentPhoto} from '../../src/ResidentPhoto';
import type {Paged,Person} from '../../src/types';
import {Button,Empty,Field,Screen,Status,c,dateLabel,styles} from '../../src/ui';

export default function People() {
  const [status,setStatus] = useState('active');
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
      const data = await call<Paged<Person>>('/residents?status='+status+'&page='+state.page+'&q='+encodeURIComponent(term));
      if (cursor.current!==state) return;
      setPeople(previous=>{
        const byId = new Map(previous.map(person=>[person._id,person]));
        for(const person of data.items) byId.set(person._id,person);
        return [...byId.values()];
      });
      setCount(data.count);state.page++;state.more=data.page<data.pages;
    } catch(e) {if(cursor.current===state)setError(errorMessage(e));}
    finally {if(cursor.current===state){state.loading=false;setBusy(false);}}
  },[call,status,term]);
  useFocusEffect(useCallback(()=>{
    cursor.current={page:1,loading:false,more:true};
    setPeople([]);setCount(0);list.current?.scrollToOffset({offset:0,animated:false});void load();
    return ()=>{cursor.current={page:1,loading:false,more:false};};
  },[load]));
  return <Screen back title="People" scrollable={false}>
    <FlatList ref={list} data={people} keyExtractor={person=>person._id} keyboardShouldPersistTaps="handled"
      style={{width:'100%',maxWidth:500,alignSelf:'center',flex:1}}
      contentContainerStyle={{paddingHorizontal:24,paddingBottom:112+insets.bottom}}
      onEndReached={()=>{if(!error)void load();}} onEndReachedThreshold={0.45}
      ListHeaderComponent={<View style={{gap:14,paddingBottom:12}}>
        <Field label="Search residents" placeholder="Name, phone, floor or room" value={query} onChangeText={setQuery}/>
        <View style={[styles.spread,{flexWrap:'wrap'}]}>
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
        {(!busy || people.length>0) && <Text style={styles.muted}>{count} {count===1 ? 'resident' : 'residents'}</Text>}
      </View>}
      ItemSeparatorComponent={()=><View style={{height:9}}/>}
      renderItem={({item})=><Pressable accessibilityRole="button" accessibilityLabel={item.name+(status==='moved' ? ', inactive' : '')+', floor '+item.floor+', room '+item.room}
        onPress={()=>router.push({pathname:'/resident',params:{id:item._id}})}
        style={({pressed})=>[styles.card,styles.row,{padding:10,gap:14,borderRadius:19,backgroundColor:pressed ? c.pale : status==='moved' ? '#f6f4ef' : '#fff'}]}>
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
      ListFooterComponent={<Status kind="person" count={3} busy={busy} error={error} reload={load}/>}
      ListEmptyComponent={!busy && !error ? <Empty text={term ? 'No residents match your search.' : 'No residents in this group.'}/> : null}/>
  </Screen>;
}
