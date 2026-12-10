import type {ReactNode} from 'react';
import {useEffect,useRef,useState} from 'react';
import {Animated,KeyboardAvoidingView,Modal,Platform,Pressable,ScrollView,Text,View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {IconButton,c,layout,styles} from './ui';

export function FormSheet({title,visible,onClose,children}:{title:string;visible:boolean;onClose:()=>void;children:ReactNode}) {
  const insets=useSafeAreaInsets();
  const [mounted,setMounted]=useState(visible);
  const progress=useRef(new Animated.Value(0)).current;
  useEffect(()=>{if(visible)setMounted(true);},[visible]);
  useEffect(()=>{
    if(!mounted)return;
    progress.setValue(visible?0:1);
    const animation=Animated.timing(progress,{toValue:visible?1:0,duration:220,useNativeDriver:true});
    animation.start(({finished})=>{if(finished&&!visible)setMounted(false);});
    return ()=>animation.stop();
  },[mounted,progress,visible]);
  if(!mounted)return null;
  const scrimOpacity=progress.interpolate({inputRange:[0,1],outputRange:[0,.34]});
  const sheetOffset=progress.interpolate({inputRange:[0,1],outputRange:[56,0]});
  return <Modal transparent animationType="none" visible onRequestClose={onClose}>
    <KeyboardAvoidingView behavior={Platform.OS==='ios'?'padding':undefined} style={{flex:1,justifyContent:'flex-end'}}>
      <Animated.View pointerEvents="none" style={[positionFill,{backgroundColor:'#141f1b',opacity:scrimOpacity}]}/>
      <Pressable accessibilityLabel="Close editor" onPress={onClose} style={positionFill}/>
      <Animated.View accessibilityViewIsModal style={{width:'100%',maxWidth:layout.maxWidth,alignSelf:'center',maxHeight:'70%',backgroundColor:c.white,borderWidth:1,borderColor:c.line,borderTopLeftRadius:26,borderTopRightRadius:26,paddingTop:10,paddingBottom:Math.max(insets.bottom,16),opacity:progress,transform:[{translateY:sheetOffset}]}}>
        <View style={{width:38,height:4,borderRadius:2,backgroundColor:c.line,alignSelf:'center',marginBottom:8}}/>
        <View style={[styles.wrapSpread,{paddingHorizontal:20,paddingVertical:12}]}>
          <Text style={styles.h2}>{title}</Text>
          <IconButton icon="close" label="Close" onPress={onClose}/>
        </View>
        <ScrollView style={{flexGrow:0,flexShrink:1}} keyboardShouldPersistTaps="handled" contentContainerStyle={{paddingHorizontal:20,paddingTop:8,paddingBottom:16,gap:16}}>
          {children}
        </ScrollView>
      </Animated.View>
    </KeyboardAvoidingView>
  </Modal>;
}

const positionFill={position:'absolute' as const,top:0,right:0,bottom:0,left:0};
