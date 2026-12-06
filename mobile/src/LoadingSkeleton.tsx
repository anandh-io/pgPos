import {useEffect,useRef} from 'react';
import {AccessibilityInfo,Animated,Easing,Platform,StyleSheet,View,type DimensionValue} from 'react-native';

export type SkeletonKind = 'summary'|'person'|'rent'|'profile'|'form'|'meal'|'photo'|'inline';
function Block({width='100%',height=12}:{width?:DimensionValue;height?:number}) {
  return <View style={[s.block,{width,height,borderRadius:height>28 ? 12 : 5}]}/>;
}
function Shape({kind,index}:{kind:SkeletonKind;index:number}) {
  if(kind==='photo') return <Block height={165}/>;
  if(kind==='inline') return <View style={{gap:10,paddingVertical:4}}><Block width="76%"/><Block width="48%"/></View>;
  if(kind==='person' || kind==='rent') return <View style={[s.card,s.row]}>
    {kind==='person' && <Block width={60} height={66}/>}
    <View style={s.lines}><Block width={index%2 ? '54%' : '68%'} height={15}/><Block width="76%"/></View>
    <Block width={kind==='rent' ? 44 : 12} height={12}/>
  </View>;
  return <View style={s.card}>
    {kind==='meal' && <View style={s.cover}/>}
    {kind==='profile' ? <View style={s.row}><Block width={64} height={64}/><View style={s.lines}><Block width="72%" height={18}/><Block width="55%"/></View></View>
      : <Block width="54%" height={18}/>}
    {kind==='form' ? <><Block width="36%"/><Block height={44}/><Block width="47%"/><Block height={44}/></>
      : <><Block width="81%"/><Block width="62%"/></>}
  </View>;
}
export function LoadingSkeleton({kind='summary',count=1}:{kind?:SkeletonKind;count?:number}) {
  const opacity=useRef(new Animated.Value(1)).current;
  useEffect(()=>{
    let alive=true;
    let animation:Animated.CompositeAnimation|undefined;
    function motion(reduced:boolean) {
      if(!alive) return;
      animation?.stop();opacity.setValue(1);
      if(reduced) return;
      const fade=(toValue:number)=>Animated.timing(opacity,{toValue,duration:850,easing:Easing.inOut(Easing.ease),useNativeDriver:Platform.OS!=='web',isInteraction:false});
      animation=Animated.loop(Animated.sequence([fade(.58),fade(1)]));
      animation.start();
    }
    const sub=AccessibilityInfo.addEventListener('reduceMotionChanged',motion);
    AccessibilityInfo.isReduceMotionEnabled().then(motion).catch(()=>{});
    return ()=>{alive=false;animation?.stop();sub.remove();};
  },[opacity]);
  return <View accessible accessibilityRole="progressbar" accessibilityLabel="Loading" accessibilityState={{busy:true}} pointerEvents="none">
    <Animated.View style={{gap:10,opacity}}>{Array.from({length:count},(_,index)=><Shape key={index} kind={kind} index={index}/>)}</Animated.View>
  </View>;
}
const s=StyleSheet.create({
  card:{backgroundColor:'#fffefa',borderWidth:1,borderColor:'#ebe7df',borderRadius:20,padding:16,gap:13},
  block:{backgroundColor:'#e5e8e1'},cover:{aspectRatio:1.55,backgroundColor:'#e4e9e2',borderRadius:14},
  row:{flexDirection:'row',alignItems:'center',gap:12},lines:{flexGrow:1,flexBasis:0,gap:10},
});
