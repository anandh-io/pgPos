import {Children,useState,type ReactNode} from 'react';
import {Text,View} from 'react-native';
import {RoomRate} from './RoomRate';
import {useResource,useSession} from './api';
import type {Bill,Detail} from './types';
import {Button,Field,IconButton,SaveState,Status,styles,toPaise,useSave} from './ui';
import {randomUUID} from './uuid';

function FieldPair({children}:{children:ReactNode}) {
  return <View style={{flexDirection:'row',flexWrap:'wrap',gap:12}}>
    {Children.map(children,child=><View style={{flexGrow:1,flexBasis:128,minWidth:0}}>{child}</View>)}
  </View>;
}

type ChargeDraft={id:string;title:string;amount:string};
export function BillEditor({person,bill,path,onSaved,readOnly=false,embedded=false}:{readOnly?:boolean;embedded?:boolean;person:Detail;bill?:Bill;path:string;onSaved:()=>void}) {
  const [floor,setFloor]=useState(bill?.floor ?? person.floor);
  const [room,setRoom]=useState(bill?.room ?? person.room);
  const catalog=useResource<{floor:string;room:string;defaultRent:number}[]>('/rooms');
  const sameBillRoom=bill?.floor===floor && bill.room===room;
  const roomPrice=catalog.data?.find(item=>item.floor===floor && item.room===room)?.defaultRent;
  const standard=sameBillRoom ? bill.standardRent : roomPrice;
  const sameResidentRoom=person.floor===floor && person.room===room;
  const hasAgreement=person.standardRent===undefined || person.defaultRent!==person.standardRent;
  const defaultRent=sameBillRoom ? bill.rent : sameResidentRoom && (hasAgreement || roomPrice===undefined) ? person.defaultRent : roomPrice;
  const [rentInput,setRent]=useState<string|null>(null);
  const rent=rentInput ?? (defaultRent===undefined ? '' : String(defaultRent/100));
  const [electricity,setElectricity]=useState(String((bill?.electricity ?? 0)/100));
  const [charges,setCharges]=useState<ChargeDraft[]>((bill?.customCharges ?? []).map(charge=>({id:charge.id,title:charge.title,amount:String(charge.amount/100)})));
  const [payableOverride,setPayableOverride]=useState<string|null>(null);
  const {call}=useSession();
  const save=useSave();

  const automaticPayable=(Math.round(Number(rent||0)*100)+Math.round(Number(electricity||0)*100)
    +charges.filter(charge=>charge.title.trim()).reduce((sum,charge)=>sum+Math.round(Number(charge.amount||0)*100),0)
    +(bill?.adjustments ?? 0))/100;
  const payable=payableOverride ?? String(automaticPayable);
  const incompleteCharge=charges.some(charge=>!charge.title.trim() || !(Number(charge.amount)>0));
  const chargesChanged=JSON.stringify(charges.map(charge=>({id:charge.id,title:charge.title.trim(),amount:Math.round(Number(charge.amount||0)*100)})))
    !==JSON.stringify((bill?.customCharges ?? []).map(charge=>({id:charge.id,title:charge.title,amount:charge.amount})));
  const hasChanges=!bill || floor!==bill.floor || room!==bill.room
    || Math.round(Number(rent||0)*100)!==bill.rent || Math.round(Number(electricity||0)*100)!==bill.electricity
    || chargesChanged || (payableOverride!==null && Math.round(Number(payable||0)*100)!==bill.payable);

  function updateCharge(index:number,field:'title'|'amount',value:string) {
    setCharges(items=>items.map((item,current)=>current===index?{...item,[field]:value}:item));
  }
  async function submit() {
    const customCharges=charges.map(charge=>({id:charge.id,title:charge.title.trim(),amount:toPaise(charge.amount)}));
    const payload={floor:floor.trim(),room:room.trim(),rent:toPaise(rent),electricity:toPaise(electricity||'0'),customCharges,payable:toPaise(payable)};
    const saved=await call<Bill>(path,'PUT',payload);
    if(saved.payable!==payload.payable) throw new Error('The saved payable amount did not match. Reload the bill and try again.');
    onSaved();
  }

  return <View style={embedded?{gap:16}:styles.card}>
    {!embedded && <Text style={styles.h2}>{bill?'Edit rent':'Add rent'}</Text>}
    <FieldPair>
      <Field editable={!readOnly&&!save.saving} label="Floor" value={floor} onChangeText={value=>{setFloor(value);setRent(null);setPayableOverride(null);}}/>
      <Field editable={!readOnly&&!save.saving} label="Room" value={room} onChangeText={value=>{setRoom(value);setRent(null);setPayableOverride(null);}}/>
    </FieldPair>
    <FieldPair>
      <Field editable={!readOnly&&!save.saving} label="Rent (₹)" keyboardType="decimal-pad" value={rent} onChangeText={setRent}/>
      <Field editable={!readOnly&&!save.saving} label="Electricity (₹)" keyboardType="decimal-pad" value={electricity} onChangeText={setElectricity}/>
    </FieldPair>

    {!!charges.length && <View style={{gap:10}}>
      <Text style={styles.label}>Additional charges</Text>
      {charges.map((charge,index)=><View key={charge.id} style={{flexDirection:'row',alignItems:'flex-end',gap:8}}>
        <View style={{flex:1}}><Field label="Title" value={charge.title} onChangeText={value=>updateCharge(index,'title',value)}/></View>
        <View style={{flex:1}}><Field label="Amount (₹)" keyboardType="decimal-pad" value={charge.amount} onChangeText={value=>updateCharge(index,'amount',value)}/></View>
        <IconButton icon="trash-outline" label={'Remove '+(charge.title||'charge')} onPress={()=>setCharges(items=>items.filter((_,current)=>current!==index))}/>
      </View>)}
    </View>}

    <View style={{flexDirection:'row',alignItems:'center',gap:12}}>
      <View style={{flex:1,gap:10}}>
        {!sameBillRoom && catalog.busy && !catalog.data && <Status busy kind="secondaryText"/>}
        <RoomRate standard={standard} charged={rent.trim()?Math.round(Number(rent)*100):NaN}/>
        <Text style={styles.label}>Total payable</Text>
      </View>
      <IconButton icon="add" label="Add custom charge" onPress={()=>setCharges(items=>[...items,{id:randomUUID(),title:'',amount:''}])}/>
    </View>
    <Field label="Total payable (₹)" keyboardType="decimal-pad" value={payable} onChangeText={setPayableOverride}/>
    {incompleteCharge && <Text style={styles.muted}>Complete the title and amount for each additional charge.</Text>}
    <SaveState {...save}/>
    {!readOnly && <Button title={save.saving?'Saving…':'Save Rent'} disabled={save.saving||incompleteCharge||!hasChanges}
      confirm={'Save rent charges of '+payable+' for '+person.name+'?'} onPress={()=>void save.run(submit,'Rent saved')}/>}
  </View>;
}
