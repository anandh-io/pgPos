import {useRef,useState} from 'react';
import {Text,View} from 'react-native';
import {useSession} from './api';
import type {Entry} from './types';
import {randomUUID} from './uuid';
import {Button,Chip,DateField,Field,IconButton,SaveState,dateLabel,rupees,styles,today,toPaise,useSave} from './ui';

type EntryListProps={entries:Entry[];onEdit?:(entry:Entry)=>void};

export function PaymentHistory({entries,onEdit}:EntryListProps) {
  const payments=entries.filter(entry=>['payment','paidEdit','reversal'].includes(entry.kind)).slice().reverse();
  const total=payments.reduce((sum,entry)=>sum+(entry.kind==='reversal'?-entry.amount:entry.amount),0);
  return <View style={styles.paymentHistory}>
    {!payments.length && <Text style={styles.muted}>No entries recorded yet.</Text>}
    <View>
      {payments.map(entry=><View key={entry.id} style={styles.detailRow}>
        <View style={[styles.spread,{gap:10}]}>
          <Text numberOfLines={1} style={[styles.text,{flex:1}]}>{dateLabel(entry.date)} · {entry.method ?? 'Payment'}</Text>
          <Text style={styles.value}>{rupees(entry.kind==='reversal'?-entry.amount:entry.amount)}</Text>
          {entry.kind==='payment' && onEdit && <IconButton icon="create-outline" label="Edit payment entry" onPress={()=>onEdit(entry)}/>}
        </View>
      </View>)}
    </View>
    <View style={[styles.spread,{paddingTop:6}]}>
      <Text style={styles.emphasis}>Total amount</Text>
      <Text style={styles.h2}>{rupees(total)}</Text>
    </View>
  </View>;
}

export function AddPayment({path,onSaved}:{path:string;onSaved:()=>void}) {
  const [amount,setAmount]=useState('');
  const [date,setDate]=useState(today);
  const [method,setMethod]=useState('');
  const request=useRef<{payload:string;key:string}|undefined>(undefined);
  const {call}=useSession();
  const save=useSave();
  return <View style={{gap:16}}>
    <Field label="Amount paid (₹)" keyboardType="decimal-pad" value={amount} onChangeText={setAmount}/>
    <DateField label="Payment date" value={date} max={today()} onChange={setDate}/>
    <View style={{gap:8}}>
      <Text style={styles.label}>Payment method</Text>
      <View style={styles.wrap}>{['Cash','Bank','Hybrid'].map(value=><Chip key={value} label={value} selected={value===method} onPress={()=>setMethod(value)}/>)}</View>
    </View>
    <SaveState {...save}/>
    <Button title="Save payment" disabled={save.saving || !method || !date || !(Number(amount)>0)}
      confirm={'Record '+rupees(Math.round(Number(amount||0)*100))+' by '+method+' on '+dateLabel(date)+'?'} onPress={()=>void save.run(async()=>{
        const payment={kind:'payment',amount:toPaise(amount),date,method};
        const payload=JSON.stringify(payment);
        if(request.current?.payload!==payload) request.current={payload,key:randomUUID()};
        await call(path+'/entries','POST',{...payment,key:request.current.key});
        onSaved();
      },'')}/>
  </View>;
}

export function EditPayment({entry,path,onSaved,onDeleted}:{entry:Entry;path:string;onSaved:()=>void;onDeleted:()=>void}) {
  const {call}=useSession();
  const save=useSave();
  const remove=useSave();
  const [amount,setAmount]=useState(String(entry.amount/100));
  const [date,setDate]=useState(entry.date);
  const [method,setMethod]=useState(entry.method ?? 'Cash');
  return <View style={{gap:16}}>
    <Field label="Amount paid (₹)" value={amount} keyboardType="decimal-pad" onChangeText={setAmount}/>
    <DateField label="Payment date" value={date} max={today()} onChange={setDate}/>
    <View style={{gap:8}}>
      <Text style={styles.label}>Payment method</Text>
      <View style={styles.wrap}>{['Cash','Bank','Hybrid'].map(value=><Chip key={value} label={value} selected={value===method} onPress={()=>setMethod(value)}/>)}</View>
    </View>
    <SaveState {...save}/>
    <Button title="Save entry" disabled={save.saving || !(Number(amount)>0)} confirm="Save these payment entry details?" onPress={()=>void save.run(async()=>{
      await call(path+'/entries/'+entry.id,'PATCH',{amount:toPaise(amount),date,method});
      onSaved();
    },'')}/>
    <SaveState {...remove}/>
    <Button kind="danger" title="Delete entry" icon="trash-outline" disabled={remove.saving} confirm={'Delete the '+rupees(entry.amount)+' payment from '+dateLabel(entry.date)+'? This updates the monthly total.'} onPress={()=>void remove.run(async()=>{
      await call(path+'/entries/'+entry.id,'DELETE');
      onDeleted();
    },'')}/>
  </View>;
}
