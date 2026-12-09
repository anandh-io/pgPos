import {RentBalance} from '../src/RentBalance';
import {ResidentLoginId} from '../src/ResidentLoginId';
import {RoomRate} from '../src/RoomRate';
import {useRef,useState} from 'react';
import {ResidentPhoto} from '../src/ResidentPhoto';
import {Ionicons} from '@expo/vector-icons';
import {BillEditor} from '../src/BillEditor';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {KeyboardAvoidingView,Linking,Modal,Platform,Pressable,ScrollView,Text,View} from 'react-native';
import {router,useLocalSearchParams} from 'expo-router';
import {randomUUID} from '../src/uuid';
import {useResource,useSession} from '../src/api';
import type {Detail} from '../src/types';
import {balanceColor,Button,Field,IconButton,MonthPicker,Row,SaveState,Screen,Status,c,dateLabel,monthLabel,monthNow,rupees,styles,toPaise,today,useSave} from '../src/ui';

function Refund({id,onSaved}:{id:string;onSaved:()=>void}) {
  const [amount,setAmount] = useState('');
  const [note,setNote] = useState('');
  const {call} = useSession();
  const key = useRef<{payload:string;id:string} | undefined>(undefined);
  const save = useSave();
  return <View style={{gap:12}}>
    <Text style={styles.h2}>Refund advance</Text>
    <Field label="Amount (₹)" value={amount} onChangeText={setAmount} keyboardType="decimal-pad"/>
    <Field label="Reason" value={note} onChangeText={setNote}/>
    <SaveState {...save}/>
    <Button confirm={'Record an advance refund of ₹'+amount+'?'} title={save.saving ? 'Saving…' : 'Record refund'} disabled={save.saving} onPress={()=>void save.run(async()=>{
      const data = {amount:toPaise(amount),note:note.trim()};
      const payload = JSON.stringify(data);
      if (key.current?.payload !== payload) key.current = {payload,id:randomUUID()};
      await call('/residents/'+id+'/refund','POST',{...data,key:key.current.id});
      setAmount('');setNote('');key.current=undefined;onSaved();
    },'Refund recorded')}/>
  </View>;
}
function MoneyLine({label,amount}:{label:string;amount:number}) {
  return <View style={styles.spread}>
    <Text style={[styles.text,{flex:1}]}>{label}</Text>
    <Text style={[styles.emphasis,{fontVariant:['tabular-nums']}]}>{rupees(amount)}</Text>
  </View>;
}

function ResidentDetail({person,onRefresh,initialMonth,openRent}:{openRent:boolean;initialMonth:string;person:Detail;onRefresh:()=>void}) {
  const insets = useSafeAreaInsets();
  const [sheet,setSheet] = useState<'view'|'edit'|null>(()=>openRent ? (person.bills.some(b=>b.month===initialMonth) ? 'view' : 'edit') : null);
  const [rentMessage,setRentMessage] = useState('');
  const [month,setMonth] = useState(initialMonth);
  const [callError,setCallError] = useState('');
  const [expanded,setExpanded] = useState(false);
  const selectedBill = person.bills.find(bill=>bill.month===month);
  const [refund,setRefund] = useState(false);
  const {call} = useSession();
  const save = useSave();
  const id = person._id;
  const moved = Boolean(person.moveOut && person.moveOut <= today());
  const canAdd = month >= person.moveIn.slice(0,7) && (!person.moveOut || month <= person.moveOut.slice(0,7));
  const details = [
    ['Login password (DDMMYYYY)',person.moveIn.split('-').reverse().join('')],
    ['Permanent address',person.address],['Aadhaar',person.aadhaarLast4 ? 'Ending in '+person.aadhaarLast4 : undefined],
    ['Occupation',person.occupation],['Emergency number',person.emergencyPhone],
    ['Move-in',dateLabel(person.moveIn)],['Move-out',person.moveOut ? dateLabel(person.moveOut) : undefined],['Default monthly rent',rupees(person.defaultRent)],
    ['Alternate phone',person.alternatePhone],['Emergency contact',person.emergency],['Workplace or college',person.workplace],['Notes',person.notes],
  ];
  return <>
    <View style={[styles.card,{paddingVertical:18,gap:14}]}>
      <View style={[styles.row,{gap:14}]}>
        {person.hasPhoto && <ResidentPhoto id={id} name={person.name} size={68}/>}
        <View style={{flex:1,gap:4}}>
          <Text style={styles.h2}>{person.name}</Text>
          <Text style={styles.emphasis}>Room {person.room} · Floor {person.floor}</Text>
          <Text style={styles.muted}>{moved ? 'Inactive' : 'Active'}{person.bed ? ' · Bed '+person.bed : ''}</Text>
        </View>
      </View>
      <ResidentLoginId value={person.loginUsername ?? person.residentCode}/>
      <Pressable accessibilityRole="button" accessibilityLabel={'Call '+person.name+' at '+person.phone}
        style={({pressed})=>[styles.spread,{minHeight:48,backgroundColor:pressed ? c.pale : c.white}]}
        onPress={async()=>{
          setCallError('');
          try {await Linking.openURL('tel:'+person.phone.replace(/[ -]/g,''));}
          catch {setCallError('Could not open a dialer on this device.');}
        }}>
        <View style={{flex:1,gap:3}}><Text style={styles.muted}>Mobile number</Text><Text style={[styles.value,{fontVariant:['tabular-nums']}]}>{person.phone}</Text></View>
        <View style={[styles.icon,{backgroundColor:c.pale}]}><Ionicons name="call-outline" size={20} color={c.ink}/></View>
      </Pressable>
      {!!callError && <Text accessibilityRole="alert" style={styles.muted}>{callError}</Text>}
      <View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>
      <View style={{flexGrow:1,flexBasis:120}}>
      <Button title="Edit profile" kind="secondary" icon="create-outline" onPress={()=>router.push({pathname:'/profile',params:{id}})}/>
      </View>
      <View style={{flexGrow:1,flexBasis:120}}>
        <Button kind="secondary" title={expanded ? 'Hide details' : 'View details'} icon={expanded ? 'chevron-up' : 'chevron-down'} onPress={()=>setExpanded(value=>!value)}/>
      </View>
      </View>
      <SaveState {...save}/>
      {expanded && <>
      {details.filter(([,value])=>Boolean(value)).map(([label,value])=><View key={label} style={styles.detailRow}><Text style={styles.muted}>{label}</Text><Text selectable style={styles.value}>{value}</Text></View>)}
      <Button confirm={person.name+' will be marked '+(moved ? 'active.' : 'inactive.')} title={moved ? 'Set active' : 'Set inactive'} kind={moved ? 'activate' : 'deactivate'} disabled={save.saving}
        onPress={()=>void save.run(async()=>{await call('/residents/'+id+'/status','PATCH',{active:moved});onRefresh();},'Status updated')}/>
      <View style={styles.divider}/>
      <Text style={styles.h2}>Advance rent</Text>
      <Row title="Available" right={<Text style={styles.h2}>{rupees(person.advance.available)}</Text>}/>
      <Text style={styles.muted}>Received {rupees(person.advance.received)} · Applied {rupees(person.advance.applied)} · Refunded {rupees(person.advance.refunded)}</Text>
      {person.ledger.map(entry=><Row key={entry.id} title={entry.kind === 'advance' ? 'Advance received' : 'Advance refund'} sub={dateLabel(entry.date)+(entry.note ? ' · '+entry.note : '')} right={<Text style={styles.label}>{rupees(entry.amount)}</Text>}/>)}
      {person.advance.available > 0 && <Button title={refund ? 'Close refund form' : 'Refund advance'} kind="secondary" onPress={()=>setRefund(v=>!v)}/>}
      {refund && <Refund id={id} onSaved={onRefresh}/>}
      </>}
    </View>
    <View style={styles.card}>
      <View style={styles.wrapSpread}>
        <Text style={styles.h2}>{month===monthNow() ? 'Current month’s rent' : 'Monthly rent'}</Text>
        <Text style={styles.muted}>{monthLabel(month)}</Text>
      </View>
      {selectedBill ? <>
        {selectedBill.balance!==0 && <View style={{alignSelf:'flex-start',backgroundColor:c.pale,borderRadius:8,paddingHorizontal:9,paddingVertical:4}}>
          <Text style={styles.label}>{selectedBill.status}</Text>
        </View>}
        {selectedBill.standardRent!==selectedBill.rent && <RoomRate standard={selectedBill.standardRent} charged={selectedBill.rent}/>}
        <MoneyLine label="Total payable" amount={selectedBill.payable}/>
        <MoneyLine label="Amount paid" amount={selectedBill.collected}/>
        {selectedBill.advanceApplied > 0 && <MoneyLine label="Advance applied" amount={selectedBill.advanceApplied}/>}
        <View style={styles.divider}/>
        <View style={styles.spread}>
          <Text style={styles.text}>{selectedBill.balance<0 ? 'Resident credit' : selectedBill.balance>0 ? 'Balance due' : 'Payment status'}</Text>
          <RentBalance amount={selectedBill.balance}/>
        </View>
      </> : <Text style={styles.muted}>No rent record for this month.</Text>}
      <Button title={selectedBill ? 'Manage' : 'Add entry'} icon={selectedBill ? 'options-outline' : 'add'} disabled={!selectedBill && !canAdd}
        onPress={()=>{setRentMessage('');setSheet(selectedBill ? 'view' : 'edit');}}/>
      {!selectedBill && !canAdd && <Text style={styles.muted}>Choose a month during this resident’s stay.</Text>}
      {!!rentMessage && <Text accessibilityLiveRegion="polite" style={styles.muted}>{rentMessage}</Text>}
    </View>
    <MonthPicker value={month} onChange={value=>{setRentMessage('');setMonth(value);}}/>
    {sheet && <Modal transparent animationType="slide" visible onRequestClose={()=>setSheet(null)}>
      <KeyboardAvoidingView behavior={Platform.OS==='ios' ? 'padding' : undefined} style={{flex:1,backgroundColor:'#0005',justifyContent:'flex-end'}}>
        <Pressable accessible={false} style={styles.fill} onPress={()=>setSheet(null)}/>
        <View accessibilityViewIsModal style={{width:'100%',maxWidth:540,maxHeight:'90%',alignSelf:'center',backgroundColor:c.white,
          borderTopLeftRadius:26,borderTopRightRadius:26,paddingTop:10,paddingBottom:Math.max(16,insets.bottom)}}>
          <View style={{width:38,height:4,borderRadius:2,backgroundColor:c.line,alignSelf:'center'}}/>
          <View style={[styles.spread,{paddingHorizontal:20,paddingVertical:14}]}>
            <View style={styles.fill}><Text style={styles.h2}>{selectedBill ? 'Manage rent' : 'Add rent entry'}</Text>
              <Text style={styles.muted}>{person.name} · {monthLabel(month)}</Text></View>
            {sheet==='view' && <Button title="Edit" kind="secondary" icon="create-outline" onPress={()=>setSheet('edit')}/>}
            <IconButton icon="close" label="Close rent entry" onPress={()=>setSheet(null)}/>
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" style={{flexShrink:1}} contentContainerStyle={{paddingHorizontal:20,paddingBottom:12,gap:12}}>
            <BillEditor person={person} bill={selectedBill} path={'/residents/'+id+'/bills/'+month} embedded readOnly={sheet==='view'}
              onSaved={()=>{setSheet(null);setRentMessage('Rent entry saved');onRefresh();}}/>

          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>}
  </>;
}
export default function Resident() {
  const {id,month,manage} = useLocalSearchParams<{id:string;month?:string;manage?:string}>();
  const now = monthNow();
  const initialMonth = typeof month==='string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(month) && month<=now ? month : now;
  const result = useResource<Detail>('/residents/'+id);
  return <Screen title="Resident profile" back><Status kind="profile" {...result}/>{result.data && <ResidentDetail key={id+initialMonth+(manage ?? '')} openRent={manage==='1'} initialMonth={initialMonth} person={result.data} onRefresh={result.reload}/>}</Screen>;
}
