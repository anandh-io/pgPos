import {Text,View} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import {rupees,styles} from './ui';

export function RoomRate({standard,charged}:{standard?:number;charged:number}) {
  if (standard===undefined) return null;
  const overridden=Number.isFinite(charged) && standard!==charged;
  return <View style={[styles.row,{alignItems:'flex-start',gap:7}]}>
    <Ionicons name={overridden ? 'create-outline' : 'pricetag-outline'} size={17} color={overridden ? '#79501c' : '#526253'}/>
    <Text style={[styles.muted,{flex:1}]}>{overridden ? 'Rent overridden · ' : ''}Standard room rent {rupees(standard)}{overridden ? ' · Charged '+rupees(charged) : ''}</Text>
  </View>;
}
