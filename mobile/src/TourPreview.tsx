import {useState} from 'react';
import {Image,Pressable,StyleSheet,Text,View} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import {Button,IconButton,boldFont,c,monthLabel,monthNow,rupees,shiftMonth,styles} from './ui';

// All actions in these examples are local. Never send demo changes to a property.
const people=[
  {name:'Arjun Rao',room:'201',photo:require('../assets/tour/arjun.jpg'),rent:850000},
  {name:'Rohan Das',room:'204',photo:require('../assets/tour/rohan.jpg'),rent:900000},
];

export function PeoplePreview() {
  const [selected,select]=useState<typeof people[number]>();
  return <>
    <View style={styles.spread}>
      <Text style={styles.h2}>{selected ? 'Resident details' : 'People'}</Text>
      {selected && <Pressable accessibilityRole="button" hitSlop={10} onPress={()=>select(undefined)}>
        <Text style={s.link}>Back to list</Text>
      </Pressable>}
    </View>
    {(selected ? [selected] : people).map(person=><Pressable key={person.name} disabled={!!selected}
      accessibilityRole={selected ? undefined : 'button'} onPress={()=>select(person)}
      style={({pressed})=>[s.person,pressed && {backgroundColor:c.pale}]}>
      <Image source={person.photo} style={s.avatar}/>
      <View style={styles.fill}>
        <Text style={styles.emphasis}>{person.name}</Text>
        <View style={s.room}><Ionicons name="bed-outline" size={16} color={c.muted}/>
          <Text style={styles.muted}>Room {person.room} · Floor 2</Text>
        </View>
      </View>
      {!selected && <Ionicons name="chevron-forward" size={18} color={c.muted}/>}
    </Pressable>)}
    {selected && <View style={[styles.spread,s.detail]}>
      <Text style={styles.text}>Monthly rent</Text><Text style={styles.emphasis}>{rupees(selected.rent)}</Text>
    </View>}
  </>;
}

export function RentPreview({resident=false}:{resident?:boolean}) {
  const [previous,setPrevious]=useState(false);
  const total=resident ? 850000 : 16000000;
  const due=previous ? 0 : resident ? 250000 : 3200000;
  return <>
    <View style={styles.spread}>
      <IconButton icon="chevron-back" label="Previous month" disabled={previous} onPress={()=>setPrevious(true)}/>
      <Text style={[styles.emphasis,s.month]}>{monthLabel(shiftMonth(monthNow(),previous ? -1 : 0))}</Text>
      <IconButton icon="chevron-forward" label="Next month" disabled={!previous} onPress={()=>setPrevious(false)}/>
    </View>
    <View style={styles.spread}>
      <Text style={styles.muted}>{resident ? 'Amount paid' : 'Collected'}</Text>
      <Text style={styles.h2}>{rupees(total-due)}</Text>
    </View>
    <View style={s.track}><View style={[s.paid,{width:`${100*(1-due/total)}%`}]}/></View>
    <View style={styles.spread}>
      <Text style={styles.muted}>{resident ? 'Balance due' : 'Remaining due'}</Text>
      <Text style={[styles.emphasis,{color:due ? c.red : '#205344'}]}>{due ? rupees(due) : 'Paid in full'}</Text>
    </View>
  </>;
}

const meals=[
  {name:'Tiffin',menu:'Idli, sambar and coconut chutney',time:'8:00 – 9:30 AM',expected:18},
  {name:'Lunch',menu:'Rice, dal and vegetable poriyal',time:'12:30 – 2:00 PM',expected:16},
  {name:'Dinner',menu:'Chapati, paneer curry and curd',time:'7:30 – 9:00 PM',expected:21},
];
export function MealPreview({kitchen=false}:{kitchen?:boolean}) {
  const [index,setIndex]=useState(0);
  const meal=meals[index];
  return <>
    <View style={styles.spread}>
      <View style={styles.fill}>
        <Text style={styles.h2}>{meal.name}</Text>
        <Text style={styles.muted}>{meal.time}</Text>
      </View>
      <View style={s.arrows}>
        {[-1,1].map(direction=><Pressable key={direction} accessibilityRole="button"
          accessibilityLabel={direction<0 ? 'Previous meal' : 'Next meal'} style={styles.headcountArrow}
          onPress={()=>setIndex((index+direction+meals.length)%meals.length)}>
          <Ionicons name={direction<0 ? 'chevron-back' : 'chevron-forward'} size={20} color="#20483d"/>
        </Pressable>)}
      </View>
    </View>
    <View style={[styles.wrapSpread,s.detail]} accessibilityLiveRegion="polite">
      {kitchen ? <>
        <View style={styles.headcountNumbers}>
          <Text style={s.number}>{meal.expected}</Text><Text style={styles.muted}>expected</Text>
        </View>
        <View style={styles.headcountNumbers}>
          <Text style={s.number}>{24-meal.expected}</Text><Text style={styles.muted}>skipping</Text>
        </View>
      </> : <Text style={styles.text}>{meal.menu}</Text>}
    </View>
  </>;
}

export function SkipPreview() {
  const [skip,setSkip]=useState(false);
  return <>
    <View style={styles.wrapSpread}>
      <Text style={styles.h2}>Lunch</Text>
      <Text accessibilityLiveRegion="polite" style={[styles.label,styles.attendanceBadge,skip && styles.skippedBadge]}>
        {skip ? 'Skipping' : 'Attending'}
      </Text>
    </View>
    <Text style={styles.muted}>Tomorrow · {meals[1].time}</Text>
    <Button title={skip ? 'Attend meal' : 'Skip meal'} kind={skip ? 'activate' : 'danger'}
      icon={skip ? 'checkmark-circle-outline' : 'remove-circle-outline'} onPress={()=>setSkip(!skip)}/>
  </>;
}

const s=StyleSheet.create({
  link:{fontFamily:boldFont,color:'#205344',fontSize:14},
  person:{flexDirection:'row',alignItems:'center',gap:12,minHeight:52},
  avatar:{width:48,height:50,borderRadius:13},
  room:{flexDirection:'row',gap:5,alignItems:'center'},
  detail:{paddingTop:10,borderTopWidth:1,borderTopColor:c.line},
  month:{flex:1,textAlign:'center'},
  track:{height:8,borderRadius:5,backgroundColor:'#f4dfc2'},
  paid:{height:8,borderRadius:5,backgroundColor:'#267355'},
  arrows:{flexDirection:'row'},
  number:{...styles.headcountNumber,fontSize:25,lineHeight:32},
});
