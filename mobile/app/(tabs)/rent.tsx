import {useCallback,useRef,useState} from 'react';
import {FlatList,Pressable,ScrollView,Text,View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {router,useFocusEffect} from 'expo-router';
import {useResource,useSession,errorMessage} from '../../src/api';
import type {Report,PropertySettings} from '../../src/types';
import {RentBalance} from '../../src/RentBalance';
import {Button,Empty,MonthPicker,Row,Screen,Status,c,monthLabel,monthNow,rupees,styles} from '../../src/ui';

function FilterRow({label,values,selected,onSelect}:{label:string;values:string[];selected:string;onSelect:(value:string)=>void}) {
  return <View style={styles.row}>
    <Text style={[styles.label,{width:40}]}>{label}</Text>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} accessibilityLabel={label+' options'}
      style={{flex:1,minWidth:0}} contentContainerStyle={{alignItems:'center',gap:2}}>
      {['',...values].map(value=>{
        const active = selected===value;
        return <Pressable key={value} accessibilityRole="button" accessibilityLabel={value ? label+' '+value : 'All '+label.toLowerCase()+'s'}
          accessibilityState={{selected:active}} onPress={()=>onSelect(value)}
          style={({pressed})=>({minHeight:44,minWidth:44,paddingHorizontal:8,alignItems:'center',justifyContent:'center',
            borderBottomWidth:2,borderBottomColor:active ? '#226049' : 'transparent',backgroundColor:pressed ? c.pale : 'transparent'})}>
          <Text style={[styles.label,{color:active ? '#19523d' : c.muted,fontVariant:['tabular-nums']}]}>{value || 'All'}</Text>
        </Pressable>;
      })}
    </ScrollView>
  </View>;
}

export default function Rent() {
  const [month,setMonth] = useState(monthNow);
  const [floor,setFloor] = useState('');
  const [room,setRoom] = useState('');
  const {call} = useSession();
  const insets = useSafeAreaInsets();
  const list = useRef<FlatList<Report['items'][number]>>(null);
  const cursor = useRef({page:1,loading:false,more:false});
  const [report,setReport] = useState<Report>();
  const [error,setError] = useState('');
  const [busy,setBusy] = useState(true);
  const load = useCallback(async()=>{
    const request=cursor.current;
    if(request.loading || !request.more) return;
    request.loading=true;setBusy(true);setError('');
    try {
      const query=new URLSearchParams({month,page:String(request.page),...(floor ? {floor} : {}),...(room ? {room} : {})});
      const result=await call<Report>('/rent?'+query);
      if(cursor.current!==request) return;
      setReport(previous=>{
        const rows=new Map(previous?.items.map(row=>[row.person._id,row]));
        for(const row of result.items) rows.set(row.person._id,row);
        return {...result,items:[...rows.values()]};
      });
      request.page++;request.more=result.page<result.pages;
    } catch(e){if(cursor.current===request)setError(errorMessage(e));}
    finally{if(cursor.current===request){request.loading=false;setBusy(false);}}
  },[call,month,floor,room]);
  useFocusEffect(useCallback(()=>{
    cursor.current={page:1,loading:false,more:true};setReport(undefined);
    list.current?.scrollToOffset({offset:0,animated:false});void load();
    return ()=>{cursor.current={page:1,loading:false,more:false};};
  },[load]));
  const [showFilters,setShowFilters] = useState(false);
  const filters = report ?? {floors:[],rooms:[]};
  const property = useResource<PropertySettings>('/property');
  const configured = Array.from({length:property.data?.floors ?? 0},(_,i)=>String(i+1));
  const floors = Array.from(new Set([...configured,...filters.floors])).sort((a,b)=>a.localeCompare(b,'en',{numeric:true}));
  function selectFloor(value:string){setFloor(value);setRoom('');}
  return <Screen back title="Rent" scrollable={false}>
    <FlatList ref={list} data={report?.items ?? []} keyExtractor={row=>row.person._id}
      style={{flex:1,width:'100%',maxWidth:500,alignSelf:'center'}}
      contentContainerStyle={{paddingHorizontal:24,paddingBottom:112+insets.bottom}}
      onEndReachedThreshold={0.4} onEndReached={()=>{if(!error)void load();}}
      ListHeaderComponent={<View style={{gap:14,paddingBottom:14}}>
    <MonthPicker value={month} onChange={value=>{setMonth(value);setFloor('');setRoom('');}}/>
    <Button title={showFilters ? 'Hide floor and room filters' : 'Filter by floor and room'} icon="options-outline" kind="secondary" onPress={()=>setShowFilters(v=>!v)}/>
    {showFilters && <View style={[styles.card,{padding:12,gap:8}]}>
      <FilterRow label="Floor" values={floors} selected={floor} onSelect={selectFloor}/>
      <View style={styles.divider}/>
      <FilterRow key={month+'-'+floor} label="Room" values={filters.rooms} selected={room} onSelect={setRoom}/>
    </View>}
    {!report && busy && <Status busy kind="summary"/>}
    {report && <>
      <View style={[styles.card,{backgroundColor:c.pale}]}>
        <Text style={styles.h2}>{monthLabel(month)} bill totals</Text>
        <Text style={styles.muted}>{report.count} listed · {report.totals.paid} paid · {report.totals.partial} partly paid · {report.totals.unpaid} unpaid · {report.totals.missing} missing</Text>
        <View style={styles.divider}/>
        <Row title="Collected against these bills" right={<Text style={styles.h2}>{rupees(report.totals.collected)}</Text>}/>
        <Row title="Remaining due" right={<Text style={styles.h2}>{rupees(report.totals.due)}</Text>}/>
      </View>
    </>}</View>}
      renderItem={({item:row})=><View style={{paddingVertical:6,borderBottomColor:c.line,borderBottomWidth:1}}>
        <Row title={row.person.name} sub={'Floor '+row.floor+' · Room '+row.room+(row.bill?.balance===0 ? '' : ' · '+row.status)}
          right={row.bill && <RentBalance amount={row.bill.balance}/>}
          onPress={()=>router.push({pathname:'/resident',params:{id:row.person._id,month}})}/>
      </View>}
      ListEmptyComponent={!busy && !error ? <Empty text="No rent entries match this view."/> : null}
      ListFooterComponent={<Status kind="rent" count={3} busy={busy} error={error} reload={load}/>}/>
  </Screen>;
}
