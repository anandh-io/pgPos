import {useState} from 'react';
import {Pressable,StyleSheet,Text,View} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import {router} from 'expo-router';
import {useResource} from '../../src/api';
import type {Bill,Entry} from '../../src/types';
import {Empty,MonthPicker,Screen,Status,boldFont,c,dateLabel,monthNow,monthLabel,rupees,styles} from '../../src/ui';

type Payment = Pick<Bill,'month'|'payable'|'collected'|'balance'|'advanceApplied'|'entries'>;

function Summary({bill}:{bill:Payment}) {
  const {balance,collected,payable,advanceApplied}=bill;
  const covered=payable>0 ? Math.min(1,Math.max(0,(collected+advanceApplied)/payable)) : 0;
  const action=collected>0 ? 'View receipt' : 'View statement';
  return <View style={s.summary}>
    <View style={s.heading}>
      <Text style={styles.muted}>{balance<0 ? 'Rent credit' : 'Balance due'}</Text>
      <View style={styles.wrapSpread}>
        <Text style={s.balance}>{rupees(Math.abs(balance))}</Text>
        {balance===0 && <Text style={[styles.label,styles.attendanceBadge]}>Paid in full</Text>}
      </View>
    </View>
    {payable>0 && <View style={s.track}><View style={[s.paid,{width:`${covered*100}%`}]}/></View>}
    <View style={styles.wrapSpread}>
      <View><Text style={styles.muted}>Amount paid</Text><Text style={styles.h2}>{rupees(collected)}</Text></View>
      <View style={s.right}><Text style={styles.muted}>Total payable</Text><Text style={styles.h2}>{rupees(payable)}</Text></View>
    </View>
    {advanceApplied>0 && <View style={styles.wrapSpread}>
      <Text style={styles.muted}>Advance applied</Text><Text style={styles.emphasis}>{rupees(advanceApplied)}</Text>
    </View>}
    <Pressable accessibilityRole="button" accessibilityLabel={action}
      onPress={()=>router.push({pathname:'/my-receipt',params:{month:bill.month}})}
      style={({pressed})=>[styles.button,s.receipt,pressed && {opacity:.8}]}>
      <Ionicons name="receipt-outline" color="#fff" size={19}/>
      <Text style={[styles.emphasis,{color:'#fff'}]}>{action}</Text>
    </Pressable>
  </View>;
}

function PaymentRow({entry}:{entry:Entry}) {
  const reversal=entry.kind==='reversal';
  const amount=reversal ? -entry.amount : entry.amount;
  const method=reversal ? 'Reversal' : entry.kind==='paidEdit' ? 'Payment adjustment' : entry.method || 'Payment';
  const icon=reversal ? 'return-up-back-outline' : method==='Bank' ? 'business-outline' :
    method==='Cash' ? 'cash-outline' : 'wallet-outline';
  return <View style={s.row}>
    <View style={s.icon}><Ionicons name={icon} color="#205344" size={21}/></View>
    <View style={styles.fill}>
      <Text style={styles.emphasis}>{method}</Text>
      <Text style={styles.muted}>{dateLabel(entry.date)}</Text>
    </View>
    <Text style={[styles.emphasis,amount<0 && {color:c.red}]}>{rupees(amount)}</Text>
  </View>;
}

export default function MyPayments() {
  const [month,setMonth]=useState(monthNow);
  const result=useResource<{joiningMonth:string;bill:Payment|null}>('/me/payments?month='+month);
  const bill=result.data?.bill;
  const entries=bill?.entries.slice().reverse() ?? [];
  return <Screen back title="My payments">
    <MonthPicker value={month} min={result.data?.joiningMonth ?? month} onChange={setMonth}/>
    <Status kind="payments" {...result}/>
    {result.data && !bill && <Empty text={'No rent entry recorded for '+monthLabel(month)+'.'}/>}
    {bill && <>
      <Summary bill={bill}/>
      <View style={s.history}>
        <Text accessibilityRole="header" style={styles.h2}>Payment history</Text>
        {entries.length===0 && <Text style={styles.muted}>No payments recorded this month.</Text>}
        {entries.map(entry=><PaymentRow key={entry.id} entry={entry}/>)}
      </View>
    </>}
  </Screen>;
}

const s=StyleSheet.create({
  summary:{gap:16,paddingHorizontal:4,paddingVertical:8},
  heading:{gap:2},
  balance:{fontFamily:boldFont,fontSize:38,lineHeight:48,letterSpacing:-1,color:'#173d35'},
  track:{height:7,backgroundColor:'#e8e9e2',borderRadius:4,overflow:'hidden'},
  paid:{height:7,borderRadius:4,backgroundColor:'#277254'},
  right:{alignItems:'flex-end'},
  receipt:{backgroundColor:'#173d35',minHeight:48,marginTop:4},
  history:{gap:12,paddingHorizontal:4,paddingTop:4},
  row:{...styles.row,gap:13,paddingVertical:5},
  icon:{width:42,height:42,borderRadius:14,backgroundColor:'#eaf2ec',alignItems:'center',justifyContent:'center'},
});
