import {Ionicons} from '@expo/vector-icons';
import {Text,View} from 'react-native';
import {balanceColor,rupees,styles} from './ui';

export function RentBalance({amount}:{amount:number}) {
  if (amount===0) return <View style={[styles.row,{gap:5,backgroundColor:'#e9f4ed',paddingHorizontal:9,paddingVertical:4,borderRadius:12}]}>
    <Ionicons name="checkmark-circle" size={16} color="#216044"/>
    <Text style={[styles.label,{color:'#216044'}]}>Paid</Text>
  </View>;
  return <Text style={[styles.emphasis,{color:balanceColor(amount),fontVariant:['tabular-nums']}]}>
    {amount>0 ? '+' : ''}{rupees(amount)}
  </Text>;
}
