import {useState} from 'react';
import {Image,Text,View} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import {ImageManipulator,SaveFormat} from 'expo-image-manipulator';
import {useResource,useSession} from '../src/api';
import {Button,Field,SaveState,Screen,Status,styles,useSave} from '../src/ui';

type Owner={phoneNumber?:string;ownerName:string;businessName:string;username:string;profileImage?:string};
function PasswordForm() {
  const {call}=useSession();
  const save=useSave();
  const [open,setOpen]=useState(false);
  const [current,setCurrent]=useState('');
  const [next,setNext]=useState('');
  function close(){setOpen(false);setCurrent('');setNext('');}
  return <View style={styles.card}>
    <Text style={styles.h2}>Password</Text>
    {open ? <>
      <Field label="Current password" secureTextEntry autoComplete="current-password" value={current} onChangeText={setCurrent}/>
      <Field label="New password (at least 12 characters)" secureTextEntry autoComplete="new-password" value={next} onChangeText={setNext}/>
      <Button title="Update password" disabled={!current || next.length<12 || save.saving} onPress={()=>void save.run(async()=>{
        await call('/owner/password','POST',{currentPassword:current,newPassword:next});close();
      },'Password changed')}/>
      <Button title="Cancel" kind="secondary" disabled={save.saving} onPress={close}/>
    </> : <Button title="Change password" kind="secondary" icon="key-outline" onPress={()=>setOpen(true)}/>}
    <SaveState {...save}/>
  </View>;
}
function ProfileForm({source}:{source:Owner}) {
  const {call}=useSession();
  const [form,setForm]=useState(source);
  const [image,setImage]=useState('');
  const save=useSave(),picker=useSave();
  async function choose() {
    const result=await ImagePicker.launchImageLibraryAsync({mediaTypes:['images'],allowsEditing:true,aspect:[1,1]});
    if(result.canceled) return;
    const asset=result.assets[0];
    const context=ImageManipulator.manipulate(asset.uri);
    if(Math.max(asset.width,asset.height)>512) context.resize(asset.width>=asset.height ? {width:512} : {height:512});
    const rendered=await context.renderAsync();
    const file=await rendered.saveAsync({format:SaveFormat.JPEG,compress:.78,base64:true});
    if(!file.base64) throw new Error('Choose another photo.');
    setImage('data:image/jpeg;base64,'+file.base64);
  }
  const photo=image || form.profileImage;
  return <><View style={styles.card}>
    <View style={styles.row}>
      {photo ? <Image source={{uri:photo}} accessibilityLabel="Owner profile photo" style={{width:68,height:68,borderRadius:34}}/> : <Ionicons name="person-circle-outline" size={64} color="#205344"/>}
      <Button title={photo ? 'Change photo' : 'Add photo'} kind="secondary" disabled={picker.saving || save.saving} onPress={()=>void picker.run(choose,'')}/>
    </View>
    <SaveState {...picker}/>
    <Field label="Owner name" value={form.ownerName} onChangeText={ownerName=>setForm({...form,ownerName})}/>
    <Field label="Business name" value={form.businessName} onChangeText={businessName=>setForm({...form,businessName})}/>
    <Field label="Contact number for residents" keyboardType="phone-pad" value={form.phoneNumber ?? ''} onChangeText={phoneNumber=>setForm({...form,phoneNumber})}/>
    <Field label="Username" autoCapitalize="none" autoCorrect={false} value={form.username} onChangeText={username=>setForm({...form,username})}/>
    <SaveState {...save}/>
    <Button title="Save profile" disabled={picker.saving || save.saving || !form.ownerName.trim() || !form.businessName.trim() || !form.username.trim()}
      onPress={()=>void save.run(async()=>{
        const username=form.username.trim().toLowerCase();
        await call('/owner/profile','PUT',{ownerName:form.ownerName,businessName:form.businessName,username,phoneNumber:form.phoneNumber,profileImage:image || undefined});
        setForm({...form,username,profileImage:photo});setImage('');
      },'Owner profile saved')}/>
  </View><PasswordForm/></>;
}
export default function OwnerProfile() {
  const result=useResource<Owner>('/owner/profile');
  return <Screen title="Owner profile" back><Status kind="profile" {...result}/>{result.data && <ProfileForm source={result.data}/>}</Screen>;
}
