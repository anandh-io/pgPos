import {useState} from 'react';
import {Image,Pressable,ScrollView,Text,View} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import {useResource} from './api';
import type {Food} from './types';
import {Button,Field,Status,c,styles} from './ui';

export function FoodPhoto({id}:{id:string}) {
  const photo=useResource<{image:string}>('/meal-photos/'+id);
  return <><Status kind="photo" {...photo}/>{photo.data && <Image accessibilityLabel="Food photo" source={{uri:photo.data.image}} style={{width:'100%',height:156,borderRadius:14}}/>}</>;
}
export function FoodThumbnail({id}:{id:string}) {
  const photo=useResource<{image:string}>('/meal-photos/'+id);
  return <View style={{width:56,height:56,borderRadius:12,overflow:'hidden',backgroundColor:c.pale}}>
    {photo.data && <Image accessibilityLabel="Food photo" source={{uri:photo.data.image}} style={{width:56,height:56}}/>}
  </View>;
}
export function FoodSelector({value,onSelect}:{value:string;onSelect:(food:Food)=>void}) {
  const library=useResource<Food[]>('/foods');
  const [open,setOpen]=useState(false);
  const [query,setQuery]=useState('');
  const matches=library.data?.filter(food=>food.text.toLowerCase().includes(query.trim().toLowerCase()));
  return <View style={{gap:8}}>
    <Text style={styles.label}>Items served</Text>
    <Button title={value || 'Select food'} icon="chevron-down" kind="secondary" onPress={()=>{setQuery('');setOpen(!open);}}/>
    {open && <>
      <Field autoFocus label="Search food library" placeholder="Search rice, dal…" value={query} onChangeText={setQuery}/>
      <Status kind="inline" {...library}/>
      <ScrollView nestedScrollEnabled keyboardShouldPersistTaps="handled" style={{maxHeight:260,borderWidth:1,borderColor:c.line,borderRadius:14,backgroundColor:c.white,paddingHorizontal:12}}>
        {matches?.map((food,index)=><Pressable key={food._id} accessibilityRole="button" onPress={()=>{onSelect(food);setOpen(false);}}
          style={[styles.spread,{minHeight:52,paddingVertical:8,borderBottomWidth:index<matches.length-1 ? 1 : 0,borderBottomColor:c.line}]}>
          <Text numberOfLines={1} style={[styles.text,{flex:1}]}>{food.text}</Text>
          <Ionicons name="chevron-forward" size={18} color={c.muted}/>
        </Pressable>)}
      </ScrollView>
      {matches?.length===0 && <Text style={styles.muted}>{library.data?.length ? 'No matching foods.' : 'Add a food in Settings → Food library.'}</Text>}
    </>}
  </View>;
}
