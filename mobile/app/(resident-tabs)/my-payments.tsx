import {useState} from 'react';
import {Text,View} from 'react-native';
import {useResource} from '../../src/api';
import {PaymentHistory} from '../../src/PaymentEntries';
import {RentBalance} from '../../src/RentBalance';
import type {Bill} from '../../src/types';
import {Empty,MonthPicker,Row,Screen,Status,monthNow,monthLabel,rupees,styles} from '../../src/ui';

type Payment = Pick<Bill,'month'|'payable'|'collected'|'balance'|'advanceApplied'|'entries'>;
export default function MyPayments() {
  const [month,setMonth]=useState(monthNow);
  const result=useResource<{joiningMonth:string;bill:Payment|null}>('/me/payments?month='+month);
  const bill=result.data?.bill;
  return <Screen back title="My payments">
    <MonthPicker value={month} min={result.data?.joiningMonth ?? month} onChange={setMonth}/>
    <Status kind="payments" {...result}/>
    {result.data && !bill && <Empty text={'No rent entry recorded for '+monthLabel(month)+'.'}/>}
    {bill && <View style={styles.card}>
      <Text style={styles.h2}>Rent summary</Text>
      <Row title="Total payable" right={<Text style={styles.text}>{rupees(bill.payable)}</Text>}/>
      <Row title="Amount paid" right={<Text style={styles.text}>{rupees(bill.collected)}</Text>}/>
      {bill.advanceApplied>0 && <Row title="Advance applied" sub={rupees(bill.advanceApplied)}/>}
      <View style={styles.divider}/>
      <Row title={bill.balance<0 ? 'Resident credit' : bill.balance>0 ? 'Balance due' : 'Payment status'} right={<RentBalance amount={bill.balance}/>}/>
    </View>}
    {bill && <View style={styles.card}><PaymentHistory entries={bill.entries ?? []}/></View>}
  </Screen>;
}
