import {useState} from 'react';
import {Pressable,ScrollView,Text,View} from 'react-native';
import {Button,c,styles} from './ui';

function FilterRow({label,values,selected,onSelect}:{label:string;values:string[];selected:string;onSelect:(value:string)=>void}) {
  return <View style={styles.row}>
    <Text style={[styles.label,{minWidth:44}]}>{label}</Text>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} accessibilityLabel={label+' options'}
      style={{flex:1,minWidth:0}} contentContainerStyle={{alignItems:'center',gap:2}}>
      {['',...values].map(value=>{
        const active = selected===value;
        return <Pressable key={value} accessibilityRole="button" accessibilityLabel={value ? label+' '+value : 'All '+label.toLowerCase()+'s'}
          accessibilityState={{selected:active}} onPress={()=>onSelect(value)}
          style={({pressed})=>({minHeight:44,minWidth:44,paddingHorizontal:8,alignItems:'center',justifyContent:'center',
            borderBottomWidth:2,borderBottomColor:active ? '#226049' : 'transparent',backgroundColor:pressed ? c.pale : 'transparent'})}>
          <Text style={[styles.label,{color:active ? '#19523d' : c.muted,fontVariant:['tabular-nums']}]}>{value || 'All'}</Text>
        </Pressable>;
      })}
    </ScrollView>
  </View>;
}

type Props={floor:string;room:string;floors:string[];rooms:string[];onFloor:(value:string)=>void;onRoom:(value:string)=>void};
export function FloorRoomFilters({floor,room,floors,rooms,onFloor,onRoom}:Props) {
  const [showFilters,setShowFilters]=useState(false);
  return <>
    <Button title={showFilters ? 'Hide floor and room filters' : 'Filter by floor and room'} icon="options-outline" kind="secondary" onPress={()=>setShowFilters(v=>!v)}/>
    {showFilters && <View style={[styles.card,{padding:12,gap:8}]}>
      <FilterRow label="Floor" values={floors} selected={floor} onSelect={onFloor}/>
      <View style={styles.divider}/>
      <FilterRow key={floor} label="Room" values={rooms} selected={room} onSelect={onRoom}/>
    </View>}
  </>;
}
