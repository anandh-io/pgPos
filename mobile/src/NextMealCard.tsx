import {Text,View} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import type {Menu,PropertySettings} from './types';
import {c,styles} from './theme';

export type MealAbsenceRecord={day:string;meals:(keyof Menu)[]};
type Slot={day:string;meal:keyof Menu;isToday:boolean};
const names={breakfast:'Tiffin',lunch:'Lunch',dinner:'Dinner'};

export function NextMealCard({slot,times,absences}:{slot:Slot;times:PropertySettings['times'];absences:MealAbsenceRecord[]}) {
  const skipped=absences.some(row=>row.day===slot.day && row.meals.includes(slot.meal));
  const time=times[slot.meal];
  return <View style={[styles.card,styles.nextMealCard]}>
    <View style={styles.wrapSpread}>
      <View style={styles.row}><Ionicons name="time-outline" size={19} color={c.ink}/><Text style={styles.label}>Next meal</Text></View>
      <Text style={[styles.label,styles.attendanceBadge,skipped && styles.skippedBadge]}>{skipped ? 'Skipping' : 'Attending'}</Text>
    </View>
    <View style={styles.fieldGroup}>
      <Text style={styles.h2}>{names[slot.meal]}</Text>
      <Text style={styles.text}>{slot.isToday ? 'Today' : 'Tomorrow'} · {time.start} – {time.end}</Text>
    </View>
  </View>;
}
