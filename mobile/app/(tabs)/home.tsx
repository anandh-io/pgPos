import {useCallback,useState,useRef,useEffect} from 'react';
import {AppState,Linking,Image,Text,View,Pressable,PanResponder,Animated,Platform,useWindowDimensions} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import {router,useFocusEffect} from 'expo-router';
import {useResource,useSession} from '../../src/api';
import {mealKeys,type PropertySettings,type DayMenu} from '../../src/types';
import {Button,Screen,Status,c,styles} from '../../src/ui';

import {mealWindow} from '../../src/mealWindow';

function KitchenCount({slot}:{slot:ReturnType<typeof mealWindow>['slots'][number]}) {
  const report = useResource<{residents:number;skipping:number;expected:number}>('/meal-headcount?day='+slot.day+'&meal='+slot.meal);
  const {reload} = report;
  useFocusEffect(useCallback(()=>{
    function refresh() {reload();}
    refresh();
    // Align the refresh to the next wall-clock minute, including each service cutoff.
    let timer:ReturnType<typeof setTimeout>;
    function schedule() {
      timer = setTimeout(()=>{refresh();schedule();},60000-Date.now()%60000);
    }
    schedule();
    const sub = AppState.addEventListener('change',state=>{if(state==='active') refresh();});
    return ()=>{clearTimeout(timer);sub.remove();};
  },[reload]));
  const meal = {breakfast:'Tiffin',lunch:'Lunch',dinner:'Dinner'}[slot.meal];
  return <View style={[styles.card,{backgroundColor:'#fff',padding:18,gap:10}]}>
    <View style={[styles.spread,{flexWrap:'wrap',rowGap:2}]}>
      <Text style={styles.h2}>Kitchen headcount</Text>
      <Text style={styles.muted}>{!slot.isToday ? 'Tomorrow' : 'Today'} · {meal}</Text>
    </View>
    <Status kind="inline" busy={report.busy && !report.data} error={report.error} reload={reload}/>
    {report.data && <>
      <View style={[styles.row,{alignItems:'baseline',gap:8}]}>
        <Text style={[styles.navigationTitle,{fontVariant:['tabular-nums']}]}>{report.data.expected}</Text>
        <Text style={styles.text}>expected</Text>
      </View>
      <Text style={styles.muted}>{report.data.residents} residents · {report.data.skipping} skipping this meal</Text>
    </>}
    <Button title="View meal skip requests" kind="secondary" icon="people-outline"
      onPress={()=>router.push({pathname:'/meal-skips',params:{day:slot.day,meal:slot.meal}})}/>
  </View>;
}

export default function Home() {
  const settings = useResource<PropertySettings>('/property');
  if (!settings.data) return <Screen title="Home"><Status kind="meal" {...settings}/></Screen>;
  return <ConfiguredHome property={settings.data}/>;
}
function ConfiguredHome({property}:{property:PropertySettings}) {
  const [now,setNow] = useState(()=>new Date());
  useFocusEffect(useCallback(()=>{
    function refresh(){setNow(new Date());}
    refresh();
    const timer = setInterval(refresh,15000);
    const subscription = AppState.addEventListener('change',state=>{if(state==='active') refresh();});
    return ()=>{clearInterval(timer);subscription.remove();};
  },[]));
  const window = mealWindow(property.times,now);
  return <MealDeck key={window.day+window.slots[0].day+window.slots[0].meal} window={window} property={property}/>;
}

function MealDeck({window,property}:{window:ReturnType<typeof mealWindow>;property:PropertySettings}) {
  const {width,height} = useWindowDimensions();
  const photoHeight = Math.round(Math.min(width - 48, height * 0.33, 312));
  const [active,setActive] = useState(0);
  const [position,setPosition] = useState(0);
  const [sizes,setSizes] = useState<number[]>([]);
  const motion = useRef(new Animated.Value(0)).current;
  const origin = useRef(0);
  const current = useRef(0);
  const target = useRef(0);
  const travel = Math.min(width - 40,460) * 0.85;
  const last = mealKeys.length - 1;
  useEffect(()=>{
    const listener = motion.addListener(({value})=>{
      current.current = value;
      setPosition(value);
    });
    return ()=>{motion.stopAnimation();motion.removeListener(listener);};
  },[motion]);
  function settle(index:number) {
    target.current = Math.max(0,Math.min(last,index));
    setActive(target.current);
    Animated.spring(motion,{toValue:target.current,stiffness:240,damping:30,mass:0.85,
      overshootClamping:true,useNativeDriver:false}).start();
  }
  const gestureWidth = useRef(travel);
  gestureWidth.current = travel;
  const [responder] = useState(()=>PanResponder.create({
    onMoveShouldSetPanResponderCapture:(_,g)=>Math.abs(g.dx)>7 && Math.abs(g.dx)>1.4*Math.abs(g.dy),
    onPanResponderGrant:()=>{motion.stopAnimation();origin.current=current.current;},
    onPanResponderMove:(_,g)=>{
      const start = Math.round(origin.current);
      const next = Math.max(0,start-1,Math.min(last,start+1,origin.current-g.dx/gestureWidth.current));
      motion.setValue(next);
    },
    onPanResponderRelease:(_,g)=>{
      const start = Math.round(origin.current);
      const flick = Math.abs(g.dx)>12 && Math.abs(g.vx)>0.35;
      settle(flick || Math.abs(g.dx)>gestureWidth.current*0.23 ? start-Math.sign(g.dx) : Math.round(origin.current));
    },
    onPanResponderTerminate:()=>settle(target.current),
  }));
  const names = {breakfast:'Tiffin',lunch:'Lunch',dinner:'Dinner'};
  const {role} = useSession();
  const resident = role==='resident';
  const todayMenu = useResource<DayMenu>('/menu/' + window.day);
  const tomorrowMenu = useResource<DayMenu>('/menu/' + window.tomorrow);
  return <Screen brandHeader title={property.name}>
    <View style={{gap:4}}>
    <View {...responder.panHandlers} style={{height:(sizes.some(Number.isFinite) ? Math.max(...sizes.filter(Number.isFinite)) : photoHeight+110) + 14*(last-position),
      ...(Platform.OS==='web' ? {touchAction:'pan-y' as const} : {})}}>
      {window.slots.map(({meal,day,isToday},index)=>{
        const menu = isToday ? todayMenu : tomorrowMenu;
        const dismissed = Math.max(0,position-index);
        if (dismissed >= 1) return null;
        const depth = Math.max(0,index-position);
        const offset = -dismissed*travel*1.3;
        const front = index===Math.round(position);
        return <View key={meal} pointerEvents={front ? 'auto' : 'none'} accessibilityElementsHidden={!front}
          importantForAccessibility={front ? 'auto' : 'no-hide-descendants'} aria-hidden={!front}
          onLayout={event=>{
            const measured=event.nativeEvent.layout.height;
            setSizes(previous=>{if(previous[index]===measured) return previous;const next=[...previous];next[index]=measured;return next;});
          }}
          style={{position:'absolute',left:0,right:0,top:0,zIndex:last-index+1,opacity:1-dismissed**2,
            borderRadius:30,backgroundColor:'#fff',shadowColor:'#49382d',shadowOpacity:0.14,shadowRadius:7,
            shadowOffset:{width:0,height:4},elevation:(last-index+1)*2,
            transform:[{translateX:offset},{translateY:depth*(14+(sizes[index]??photoHeight+110)*0.025)},
              {scale:1-depth*0.05-dismissed*0.08},{rotate:(depth*1.4-dismissed*5)+'deg'}]}}>
        <View style={[styles.card,{padding:0,gap:0,borderRadius:30,overflow:'hidden',backgroundColor:['#fffdfa','#fcf4e9','#f4edf5'][index]}]}>
        <View>
          {menu.busy && !menu.data ? <View style={{height:photoHeight,backgroundColor:'#e4e9e2'}}/> :
          <Image source={menu.data?.meals[meal] && menu.data.photos?.[meal] ? {uri:menu.data.photos[meal]} : require('../../assets/meal.jpg')} accessibilityLabel={names[meal]+' meal photo'} resizeMode="cover" style={{width:'100%',height:photoHeight}}/>}
          {menu.data && <View style={{position:'absolute',top:16,left:16,minHeight:46,justifyContent:'center'}}>
            <View style={{backgroundColor:'#fffdfa',borderRadius:18,paddingHorizontal:12,paddingVertical:6}}>
              <Text style={styles.label}>{menu.data.meals[meal] ? menu.data.types?.[meal] ?? 'Type unspecified' : 'Unavailable'}</Text>
            </View>
          </View>}
          {!resident && <View style={{position:'absolute',top:16,right:16}}>
            <Button title="Change" icon="create-outline" onPress={()=>router.push({pathname:'/menu',params:{mode:'edit',meal,date:day}})}/>
          </View>}
        </View>
        <View style={{paddingHorizontal:18,paddingVertical:18,gap:8}}>
          <View style={styles.spread}>
            <Text style={[styles.h2,{transform:[{scale:1-depth*0.035}]}]}>{names[meal]}</Text>
            <View style={{paddingHorizontal:12,paddingVertical:5,borderWidth:1,borderRadius:16,
              borderColor:isToday ? c.line : '#276044',backgroundColor:isToday ? '#fff' : '#276044'}}>
              <Text style={[styles.label,{color:isToday ? c.ink : '#fff'}]}>{isToday ? 'Today' : 'Tomorrow'}</Text>
            </View>
          </View>
          <Status kind="inline" {...menu}/>
          {menu.data && [
            ['Items served',menu.data.meals[meal] ?? 'Unavailable'],
            ['Timings',property.times[meal].start+' – '+property.times[meal].end],
          ].map(([label,value])=><View key={label} style={[styles.row,{alignItems:'baseline'}]}>
            <Text numberOfLines={1} style={[styles.label,{minWidth:92,flexShrink:0}]}>{label}</Text><Text style={[styles.text,{flex:1}]}>{value}</Text>
          </View>)}
        </View>
        </View>
      </View>;})}
    </View>
    <View style={{flexDirection:'row',justifyContent:'center'}}>
      {window.slots.map(({meal},index)=><Pressable key={meal} accessibilityRole="button" accessibilityLabel={'Show '+names[meal]} accessibilityState={{selected:active===index}}
        onPress={()=>settle(index)}
        style={{width:44,height:44,alignItems:'center',justifyContent:'center'}}>
        <View style={{width:active===index ? 18 : 8,height:8,borderRadius:4,backgroundColor:active===index ? c.ink : '#c9c3bc'}}/>
      </Pressable>)}
    </View>
    </View>
    {!resident && <KitchenCount slot={window.slots[0]}/>}
    <View style={styles.card}>
      <View style={styles.row}><Ionicons name="leaf-outline" size={20} color="#315549"/><Text style={styles.h2}>{resident ? 'Your meals' : 'Meal instructions'}</Text></View>
      <Text style={styles.text}>{property.instructions}</Text>
      {resident && !!property.contact && <Button title={'Call '+property.contact} kind="secondary" icon="call-outline" onPress={()=>void Linking.openURL('tel:'+property.contact.replace(/[^+0-9]/g,''))}/>}
      {resident && <Button title="Submit meal absence request" onPress={()=>router.push('/meal-absence')}/>}
    </View>
  </Screen>;
}
