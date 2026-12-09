import {Children,useState,type ReactNode} from 'react';
import {Text,View} from 'react-native';
import {RentBalance} from './RentBalance';
import {RoomRate} from './RoomRate';
import {useResource,useSession} from './api';
import type {Bill,Detail} from './types';
import {balanceColor,Button,Chip,Field,SaveState,styles,toPaise,useSave} from './ui';

function FieldPair({children}:{children:ReactNode}) {
  return <View style={{flexDirection:'row',flexWrap:'wrap',gap:10}}>
    {Children.map(children,child=><View style={{flexGrow:1,flexBasis:112,minWidth:0}}>{child}</View>)}
  </View>;
}

export function BillEditor({person,bill,path,onSaved,readOnly=false,embedded=false}:{readOnly?:boolean;embedded?:boolean;person:Detail;bill?:Bill;path:string;onSaved:()=>void}) {
  const [floor,setFloor] = useState(bill?.floor ?? person.floor);
  const [room,setRoom] = useState(bill?.room ?? person.room);
  const catalog=useResource<{floor:string;room:string;defaultRent:number}[]>('/rooms');
  const sameBillRoom=bill?.floor===floor && bill.room===room;
  const roomPrice=catalog.data?.find(r=>r.floor===floor && r.room===room)?.defaultRent;
  const standard=sameBillRoom ? bill.standardRent : roomPrice;
  const sameResidentRoom=person.floor===floor && person.room===room;
  const hasAgreement=person.standardRent===undefined || person.defaultRent!==person.standardRent;
  const baseRent=sameBillRoom ? bill.rent : sameResidentRoom && (hasAgreement || roomPrice===undefined) ? person.defaultRent : roomPrice;
  const [rentInput,setRent] = useState<string|null>(null);
  const rent=rentInput ?? (baseRent===undefined ? '' : String(baseRent/100));
  const [electricity,setElectricity] = useState(String((bill?.electricity ?? 0)/100));
  const [paymentMode,setPaymentMode] = useState(bill?.paymentMode);
  const {call} = useSession();
  const save = useSave();
  const [paid,setPaid] = useState(String((bill?.collected ?? 0)/100));
  const [payableEdit,setPayable] = useState<string|null>(null);
  const [balanceEdit,setBalance] = useState<string|null>(null);
  const payable = payableEdit ?? String((Math.round(Number(rent || 0)*100)+Math.round(Number(electricity || 0)*100)+(bill?.adjustments ?? 0))/100);
  const previousCorrection = bill ? bill.balance-bill.payable+bill.collected+bill.advanceApplied : 0;
  const balance = balanceEdit ?? String((Math.round(Number(payable)*100)-Math.round(Number(paid)*100)-(bill?.advanceApplied ?? 0)+previousCorrection)/100);
  return <View style={embedded ? {gap:14} : styles.card}>
    {!embedded && <Text style={styles.h2}>{bill ? 'Edit rent entry' : 'New rent entry'}</Text>}
    <FieldPair>
      <Field editable={!readOnly && !save.saving} label="Floor" value={floor} onChangeText={v=>{setFloor(v);setRent(null);setPayable(null);setBalance(null);}}/>
      <Field editable={!readOnly && !save.saving} label="Room" value={room} onChangeText={v=>{setRoom(v);setRent(null);setPayable(null);setBalance(null);}}/>
    </FieldPair>
    <FieldPair>
      <Field editable={!readOnly && !save.saving} label="Rent (₹)" keyboardType="decimal-pad" value={rent} onChangeText={setRent}/>
      <Field editable={!readOnly && !save.saving} label="Electricity (₹)" keyboardType="decimal-pad" value={electricity} onChangeText={setElectricity}/>
    </FieldPair>
    <RoomRate standard={standard} charged={rent.trim() ? Math.round(Number(rent)*100) : NaN}/>
    <FieldPair>
      <Field editable={!readOnly && !save.saving} label="Total payable (₹)" keyboardType="decimal-pad" value={payable} onChangeText={setPayable}/>
      <Field editable={!readOnly && !save.saving} label="Amount paid (₹)" keyboardType="decimal-pad" value={paid} onChangeText={setPaid}/>
    </FieldPair>
    {readOnly && bill ? <View style={styles.spread}>
      <Text style={styles.label}>{bill.balance===0 ? 'Payment status' : bill.balance<0 ? 'Resident credit' : 'Balance due'}</Text>
      <RentBalance amount={bill.balance}/>
    </View> : <Field editable={!save.saving} label="Balance (₹, negative for credit)" value={balance}
      style={{color:balanceColor(Number(balance))}} onChangeText={setBalance}/>}
    <View style={styles.fieldGroup}>
      <Text style={styles.label}>Payment method</Text>
      {readOnly ? <Text style={styles.text}>{paymentMode ?? 'Not recorded'}</Text> :
        <View style={styles.wrap}>{(['Cash','Bank','Hybrid'] as const).map(mode=>
          <Chip key={mode} label={mode} selected={paymentMode===mode} onPress={()=>{if (!save.saving) setPaymentMode(mode);}}/>
        )}</View>}
    </View>
    <SaveState {...save}/>
    {!readOnly && <Button confirm={'Save payable ₹'+payable+', paid ₹'+paid+' and balance ₹'+balance+' for '+person.name+'?'} title={save.saving ? 'Saving…' : 'Save rent entry'} disabled={save.saving} onPress={()=>void save.run(async()=>{
      if (!paymentMode && toPaise(paid)>0) throw new Error('Choose a payment method.');
      const edit = {paymentMode,floor:floor.trim(),room:room.trim(),rent:toPaise(rent),electricity:toPaise(electricity || '0'),
        payable:toPaise(payable),paid:toPaise(paid),balance:toPaise(balance,true)};
      const saved = await call<Bill>(path,'PUT',edit);
      if (saved.paymentMode!==edit.paymentMode || saved.payable!==edit.payable || saved.collected!==edit.paid || saved.balance!==edit.balance) {
        throw new Error('The API did not confirm this rent entry. Restart the PgPos backend with the latest code, then reopen this bill.');
      }
      onSaved();
    })}/>}
  </View>;
}
