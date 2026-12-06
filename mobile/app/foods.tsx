import {useState} from 'react';
import {Text,View} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import {ImageManipulator,SaveFormat} from 'expo-image-manipulator';
import {FoodPhoto} from '../src/FoodSelector';
import {useResource,useSession} from '../src/api';
import {randomUUID} from '../src/uuid';
import type {Food} from '../src/types';
import {Button,Field,Row,SaveState,Screen,Status,styles,useSave} from '../src/ui';

function FoodForm({item,done}:{item:Food;done:(saved:boolean)=>void}) {
  const {call}=useSession();
  const [text,setText]=useState(item.text);
  const [photoId,setPhotoId]=useState(item.photoId);
  const upload=useSave(), save=useSave();
  async function choosePhoto() {
    const result=await ImagePicker.launchImageLibraryAsync({mediaTypes:['images'],quality:1});
    if(result.canceled) return;
    const asset=result.assets[0];
    const context=ImageManipulator.manipulate(asset.uri);
    if(Math.max(asset.width,asset.height)>1000) context.resize(asset.width>=asset.height ? {width:1000} : {height:1000});
    const scaled=await context.renderAsync();
    const image=await scaled.saveAsync({format:SaveFormat.JPEG,compress:.72,base64:true});
    if(!image.base64) throw new Error('Choose another photo.');
    const uploaded=await call<{id:string}>('/meal-photos','POST',{image:'data:image/jpeg;base64,'+image.base64});
    setPhotoId(uploaded.id);
  }
  return <View style={styles.card}>
    <Text style={styles.h2}>{item.text ? 'Edit food' : 'Add food'}</Text>
    <Field label="Items served" placeholder="Rice and dal" value={text} onChangeText={setText} maxLength={200}/>
    {!!photoId && <FoodPhoto id={photoId}/>}
    <Button title={upload.saving ? 'Uploading…' : photoId ? 'Change photo' : 'Add photo'} kind="secondary" icon="image-outline" disabled={upload.saving || save.saving} onPress={()=>void upload.run(choosePhoto,'')}/>
    <SaveState {...upload}/><SaveState {...save}/>
    <Button confirm={'Save '+text.trim()+' to the food library?'} title="Save food" disabled={!text.trim() || !photoId || upload.saving || save.saving} onPress={()=>void save.run(async()=>{
      await call('/foods/'+item._id,'PUT',{text:text.trim(),photoId});done(true);
    })}/>
    <Button title="Cancel" kind="secondary" disabled={save.saving || upload.saving} onPress={()=>done(false)}/>
  </View>;
}
export default function Foods() {
  const list=useResource<Food[]>('/foods');
  const [item,setItem]=useState<Food>();
  return <Screen title="Food library" back>
    {item ? <FoodForm key={item._id} item={item} done={saved=>{setItem(undefined);if(saved)list.reload();}}/> : <>
      <Button title="Add food" icon="add" onPress={()=>setItem({_id:randomUUID(),text:'',photoId:''})}/>
      <Status {...list}/>
      {list.data && <View style={styles.card}>{list.data.length ? list.data.map(food=><Row key={food._id} title={food.text} onPress={()=>setItem(food)}/>) :
        <Text style={styles.muted}>Add your first food to use it in weekly menus and one-day changes.</Text>}</View>}
    </>}
  </Screen>;
}
