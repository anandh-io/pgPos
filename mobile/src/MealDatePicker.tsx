import {useState} from 'react';
import {Pressable,Text,View} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import {Button,IconButton,c,dateLabel,monthLabel,shiftMonth,styles,today} from './ui';

const weekdays=['Mo','Tu','We','Th','Fr','Sa','Su'];

export function MealDatePicker({value,onChange}:{value:string;onChange:(day:string)=>void}) {
  const [open,setOpen]=useState(false);
  const [month,setMonth]=useState(value.slice(0,7));
  const first=new Date(month+'-01T00:00:00Z');
  const offset=(first.getUTCDay()+6)%7;
  const last=new Date(first);
  last.setUTCMonth(last.getUTCMonth()+1,0);
  const currentDay=today();
  const weeks=Math.ceil((offset+last.getUTCDate())/7);
  function choose(day:string) {
    onChange(day);
    setOpen(false);
  }
  return <View style={styles.fieldGroup}>
    <Text style={styles.label}>Meal date</Text>
    <Pressable accessibilityRole="button" accessibilityState={{expanded:open}} accessibilityLabel={'Meal date, '+dateLabel(value)}
      style={[styles.input,styles.spread]} onPress={()=>{setMonth(value.slice(0,7));setOpen(!open);}}>
      <View style={styles.row}><Ionicons name="calendar-outline" size={19} color={c.ink}/><Text style={styles.text}>{dateLabel(value)}</Text></View>
      <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={c.muted}/>
    </Pressable>
    {open && <View style={[styles.card,styles.calendarPanel]}>
      <View style={styles.spread}>
        <IconButton icon="chevron-back" label="Previous month" onPress={()=>setMonth(m=>shiftMonth(m,-1))}/>
        <Text style={styles.h2}>{monthLabel(month)}</Text>
        <IconButton icon="chevron-forward" label="Next month" onPress={()=>setMonth(m=>shiftMonth(m,1))}/>
      </View>
      <View style={styles.calendarWeek}>{weekdays.map(label=><Text key={label} style={[styles.muted,styles.calendarWeekday]}>{label}</Text>)}</View>
      {Array.from({length:weeks},(_,week)=><View key={week} style={styles.calendarWeek}>
        {weekdays.map((label,column)=>{
          const n=week*7+column-offset+1;
          if(n<1 || n>last.getUTCDate())return <View key={label} style={styles.fill}/>;
          const day=month+'-'+String(n).padStart(2,'0');
          const selected=day===value;
          return <Pressable key={label} accessibilityRole="button" accessibilityLabel={dateLabel(day)+(day===currentDay ? ', today' : '')}
            accessibilityState={{selected}} onPress={()=>choose(day)}
            style={({pressed})=>[styles.calendarDay,day===currentDay && styles.calendarToday,selected && styles.calendarSelected,pressed && {opacity:.75}]}>
            <Text style={[styles.text,selected && {color:'#fff'}]}>{n}</Text>
          </Pressable>;
        })}
      </View>)}
      <Button title="Today" kind="secondary" onPress={()=>choose(currentDay)}/>
    </View>}
  </View>;
}
