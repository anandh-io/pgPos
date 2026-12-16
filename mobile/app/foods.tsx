import {useRef,useState} from 'react';
import {Pressable,Text,View} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import {ImageManipulator,SaveFormat} from 'expo-image-manipulator';
import {FoodPhoto,FoodThumbnail} from '../src/FoodSelector';
import {useResource,useSession} from '../src/api';
import {randomUUID} from '../src/uuid';
import type {Food} from '../src/types';
import {ActionDialog,Button,Field,IconButton,SaveState,Screen,Status,c,styles,useSave} from '../src/ui';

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
  const {call}=useSession();
  const [item,setItem]=useState<Food>();
  const [deleting,setDeleting]=useState<Food>();
  const deleteLock=useRef(false);
  const remove=useSave();
  return <Screen title="Food library" back>
    {item ? <FoodForm key={item._id} item={item} done={saved=>{setItem(undefined);if(saved)list.reload();}}/> : <>
      <Button title="Add food" icon="add" onPress={()=>setItem({_id:randomUUID(),text:'',photoId:''})}/>
      <Status kind="foods" {...list}/>
      {list.data && <View style={styles.card}>{list.data.length ? list.data.map(food=><View key={food._id} style={styles.row}>
        <Pressable accessibilityRole="button" onPress={()=>setItem(food)} style={[styles.row,{flex:1,minHeight:60}]}>
          {!!food.photoId && <FoodThumbnail id={food.photoId}/>}
          <Text numberOfLines={2} style={[styles.emphasis,{flex:1}]}>{food.text}</Text>
          <Ionicons name="chevron-forward" size={18} color={c.muted}/>
        </Pressable>
        <IconButton icon="trash-outline" label={'Delete '+food.text} onPress={()=>{deleteLock.current=false;setDeleting(food);}}/>
      </View>) :
        <Text style={styles.muted}>Add your first food to use it in weekly menus and one-day changes.</Text>}</View>}
      {deleting && <ActionDialog title="Delete this food?" message={`“${deleting.text}” will be removed from the food library. Any weekly meal linked to it will be treated as not added.`}
        action={remove.saving?'Deleting…':'Delete food'} disabled={remove.saving} onCancel={()=>setDeleting(undefined)}
        onDone={()=>{
          if(deleteLock.current) return;
          deleteLock.current=true;
          void remove.run(async()=>{
            try {await call('/foods/'+deleting._id,'DELETE');}
            catch(error) {deleteLock.current=false;throw error;}
            setDeleting(undefined);list.reload();
          },'Food deleted');
        }}>
        <SaveState {...remove}/>
      </ActionDialog>}
    </>}
  </Screen>;
}
