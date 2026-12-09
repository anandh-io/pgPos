import {useState} from 'react';
import {Modal,Pressable,ScrollView,StyleSheet,Text,View} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {c,styles} from './ui';

export function Select<T extends string>({label,value,options,onSelect,required=false,formatOption}:{required?:boolean;label:string;value:T;options:readonly T[];onSelect:(value:T)=>void;formatOption?:(value:T)=>string}) {
  const [open,setOpen] = useState(false);
  const insets = useSafeAreaInsets();
  const close = ()=>setOpen(false);
  const display = formatOption ?? ((option:T)=>label==='Floor' ? 'Floor '+option : label==='Room number' ? 'Room '+option : option);
  return <View style={styles.fieldGroup}>
    <Text style={styles.label}>{label}{required ? ' *' : ''}</Text>
    <Pressable accessibilityRole="button" accessibilityLabel={label+', '+(value ? display(value) : 'Select')}
      accessibilityState={{expanded:open,disabled:!options.length}} disabled={!options.length}
      style={[styles.input,styles.spread,!options.length && {backgroundColor:c.pale}]} onPress={()=>setOpen(true)}>
      <Text style={[styles.text,!value && {color:c.muted}]}>{value ? display(value) : 'Select '+label.toLowerCase()}</Text>
      <Ionicons name="chevron-down" size={17} color={c.muted}/>
    </Pressable>
    <Modal visible={open} transparent animationType="fade" onRequestClose={close}>
      <View style={picker.overlay}>
        <Pressable accessible={false} style={StyleSheet.absoluteFill} onPress={close}/>
        <View accessibilityViewIsModal style={[picker.sheet,{paddingBottom:Math.max(16,insets.bottom)}]}>
          <View style={[styles.spread,picker.header]}>
            <Text style={styles.h2}>Select {label.toLowerCase()}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Close options" onPress={close} style={picker.close}>
              <Ionicons name="close" size={20} color={c.ink}/>
            </Pressable>
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" bounces={false}>
            {options.map(option=><Pressable key={option} accessibilityRole="button" accessibilityState={{selected:value===option}}
              onPress={()=>{onSelect(option);close();}}
              style={({pressed})=>[styles.spread,picker.option,(pressed || value===option) && picker.highlight]}>
              <Text style={styles.text}>{display(option)}</Text>
              {value===option && <Ionicons name="checkmark" size={20} color="#205344"/>}
            </Pressable>)}
          </ScrollView>
        </View>
      </View>
    </Modal>
  </View>;
}
const picker = StyleSheet.create({
  overlay:{flex:1,justifyContent:'flex-end',alignItems:'center',backgroundColor:'rgba(20,31,27,0.32)'},
  sheet:{width:'100%',maxWidth:480,maxHeight:'70%',backgroundColor:'#fff',borderTopLeftRadius:24,borderTopRightRadius:24,paddingHorizontal:16},
  header:{paddingVertical:10,paddingLeft:12,borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:c.line,marginBottom:6},
  close:{width:44,height:44,alignItems:'center',justifyContent:'center'},
  option:{minHeight:50,paddingHorizontal:12,borderRadius:8},
  highlight:{backgroundColor:'#edf4f0'},
});
