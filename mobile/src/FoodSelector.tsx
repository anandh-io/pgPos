import {useState} from 'react';
import {Image,ScrollView,Text,View} from 'react-native';
import {useResource} from './api';
import type {Food} from './types';
import {Button,Field,Row,Status,styles} from './ui';

export function FoodPhoto({id}:{id:string}) {
  const photo=useResource<{image:string}>('/meal-photos/'+id);
  return <><Status kind="photo" {...photo}/>{photo.data && <Image accessibilityLabel="Food photo" source={{uri:photo.data.image}} style={{width:'100%',height:156,borderRadius:14}}/>}</>;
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
      <ScrollView nestedScrollEnabled keyboardShouldPersistTaps="handled" style={{maxHeight:220}}>
        {matches?.map(food=><Row key={food._id} title={food.text} onPress={()=>{onSelect(food);setOpen(false);}}/>)}
      </ScrollView>
      {matches?.length===0 && <Text style={styles.muted}>{library.data?.length ? 'No matching foods.' : 'Add a food in Settings → Food library.'}</Text>}
    </>}
  </View>;
}
