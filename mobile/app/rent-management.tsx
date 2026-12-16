import {useState} from 'react';
import {Text,View} from 'react-native';
import {router,useLocalSearchParams} from 'expo-router';
import {BillEditor} from '../src/BillEditor';
import {AddPayment,EditPayment,PaymentHistory} from '../src/PaymentEntries';
import {FormSheet} from '../src/FormSheet';
import {RoomRate} from '../src/RoomRate';
import {useResource} from '../src/api';
import type {Detail,Entry} from '../src/types';
import {Button,MonthPicker,Screen,Status,balanceColor,monthLabel,monthNow,rupees,styles} from '../src/ui';

function ChargeLine({label,amount}:{label:string;amount:number}) {
  return <View style={styles.spread}>
    <Text style={[styles.text,{flex:1}]}>{label}</Text>
    <Text style={[styles.emphasis,{fontVariant:['tabular-nums']}]}>{rupees(amount)}</Text>
  </View>;
}

export default function RentManagement() {
  const {id,month:monthParam}=useLocalSearchParams<{id:string;month?:string}>();
  const currentMonth=monthNow();
  const initialMonth=typeof monthParam==='string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(monthParam) && monthParam<=currentMonth ? monthParam : currentMonth;
  const result=useResource<Detail>('/residents/'+id);
  const [month,setMonth]=useState(initialMonth);
  const [sheet,setSheet]=useState<'rent'|'payment'|null>(null);
  const [editingEntry,setEditingEntry]=useState<Entry>();
  const person=result.data;
  const bill=person?.bills.find(item=>item.month===month);
  const canAdd=!!person && month>=person.moveIn.slice(0,7) && month<=monthNow();
  const path='/residents/'+id+'/bills/'+month;

  return <Screen title="Manage rent" back>
    <Status kind="profile" {...result}/>
    {person && <>
      <MonthPicker value={month} min={person.moveIn.slice(0,7)} onChange={setMonth}/>

      <View style={styles.card}>
        <View style={styles.wrapSpread}>
          <Text style={styles.h2}>Rent</Text>
          <Text style={styles.muted}>{monthLabel(month)}</Text>
        </View>
        {bill ? <>
          <ChargeLine label="Rent" amount={bill.rent}/>
          <ChargeLine label="Electricity" amount={bill.electricity}/>
          {(bill.customCharges ?? []).map(charge=><ChargeLine key={charge.id} label={charge.title} amount={charge.amount}/>)}
          {bill.standardRent!==bill.rent && <RoomRate standard={bill.standardRent} charged={bill.rent}/>}
        </> : <Text style={styles.muted}>No rent entry for this month.</Text>}
        <Button title={bill?'Edit rent':'Add rent'} icon="create-outline" disabled={!bill&&!canAdd} onPress={()=>setSheet('rent')}/>
      </View>

      <View style={{gap:14,paddingVertical:8}}>
        <Text style={styles.h2}>Entries</Text>
        {bill ? <PaymentHistory entries={bill.entries} onEdit={setEditingEntry}/> :
          <Text style={styles.muted}>Save the rent details before recording a payment.</Text>}
        {bill && <Button title="Add payment" kind="secondary" icon="add" onPress={()=>setSheet('payment')}/>}
      </View>

      {bill && <View style={{gap:14,paddingVertical:8}}>
        <View style={styles.divider}/>
        <Text style={styles.h2}>Monthly summary</Text>
        <ChargeLine label="Total payable" amount={bill.payable}/>
        <ChargeLine label="Total paid" amount={bill.collected}/>
        <View style={styles.spread}>
          <Text style={styles.emphasis}>Status</Text>
          <Text style={[styles.emphasis,{color:bill.status==='Paid'?'#216044':balanceColor(bill.balance)}]}>{bill.status}</Text>
        </View>
      </View>}

      <FormSheet title={bill?'Edit rent':'Add rent'} visible={sheet==='rent'} onClose={()=>setSheet(null)}>
        {sheet==='rent' && <BillEditor key={month+'-'+(bill?._id ?? 'new')} person={person} bill={bill} path={path} embedded onSaved={()=>{setSheet(null);result.reload();}}/>}
      </FormSheet>
      <FormSheet title="Add payment" visible={sheet==='payment'} onClose={()=>setSheet(null)}>
        {sheet==='payment' && bill && <AddPayment key={month} path={path} onSaved={()=>{setSheet(null);result.reload();}}/>}
      </FormSheet>
      <FormSheet title="Edit entry" visible={!!editingEntry} onClose={()=>setEditingEntry(undefined)}>
        {editingEntry && bill && <EditPayment key={editingEntry.id} entry={editingEntry} path={path} onSaved={()=>{setEditingEntry(undefined);result.reload();}} onDeleted={()=>{setEditingEntry(undefined);result.reload();}}/>}
      </FormSheet>
    </>}
  </Screen>;
}
