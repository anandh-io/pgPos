import {useState} from 'react';
import {Image,Text,View} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import {ImageManipulator,SaveFormat} from 'expo-image-manipulator';
import {useResource,useSession} from '../src/api';
import {Button,Field,SaveState,Screen,Status,styles,useSave} from '../src/ui';

type Owner={phoneNumber?:string;ownerName:string;businessName:string;address1?:string;address2?:string;city?:string;state?:string;username:string;profileImage?:string};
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
function ProfileDetails({source,onEdit,onSignOut,signingOut}:{source:Owner;onEdit:()=>void;onSignOut:()=>void;signingOut:boolean}) {
  const details:[string,string][]=[
    ['Username',source.username],
    ['Address 1 · Road / street',source.address1 ?? ''],
    ['Address 2 · Landmark',source.address2 ?? ''],
    ['City',source.city ?? ''],
    ['State',source.state ?? ''],
    ['Contact number for residents',source.phoneNumber ?? ''],
  ];
  return <View style={styles.card}>
    <View style={styles.row}>
      {source.profileImage ? <Image source={{uri:source.profileImage}} accessibilityLabel="Owner profile photo" style={{width:68,height:68,borderRadius:34}}/> : <Ionicons name="person-circle-outline" size={64} color="#205344"/>}
      <View style={{flex:1,gap:3}}><Text style={styles.h2}>{source.ownerName}</Text><Text style={styles.muted}>{source.businessName}</Text></View>
    </View>
    {details.map(([label,value])=><View key={label} style={styles.detailRow}>
      <Text style={styles.muted}>{label}</Text><Text style={styles.text}>{value || 'Not set'}</Text>
    </View>)}
    <Button title="Edit profile" icon="create-outline" kind="secondary" onPress={onEdit}/>
    <Button title={signingOut?'Signing out…':'Sign out'} icon="log-out-outline" kind="danger" confirm="End this owner session?" disabled={signingOut} onPress={onSignOut}/>
  </View>;
}
function ProfileForm({source,onSaved,onCancel}:{source:Owner;onSaved:()=>void;onCancel:()=>void}) {
  const {call}=useSession();
  const [form,setForm]=useState({...source,address1:source.address1 ?? '',address2:source.address2 ?? '',city:source.city ?? '',state:source.state ?? ''});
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
  return <View style={styles.card}>
    <View style={styles.row}>
      {photo ? <Image source={{uri:photo}} accessibilityLabel="Owner profile photo" style={{width:68,height:68,borderRadius:34}}/> : <Ionicons name="person-circle-outline" size={64} color="#205344"/>}
      <Button title={photo ? 'Change photo' : 'Add photo'} kind="secondary" disabled={picker.saving || save.saving} onPress={()=>void picker.run(choose,'')}/>
    </View>
    <SaveState {...picker}/>
    <Field label="Owner name" value={form.ownerName} onChangeText={ownerName=>setForm({...form,ownerName})}/>
    <Field label="Business name" value={form.businessName} onChangeText={businessName=>setForm({...form,businessName})}/>
    <Field label="Address 1 (road / street)" value={form.address1} onChangeText={address1=>setForm({...form,address1})}/>
    <Field label="Address 2 (landmark)" value={form.address2} onChangeText={address2=>setForm({...form,address2})}/>
    <Field label="City" value={form.city} onChangeText={city=>setForm({...form,city})}/>
    <Field label="State" value={form.state} onChangeText={state=>setForm({...form,state})}/>
    <Field label="Contact number for residents" keyboardType="phone-pad" value={form.phoneNumber ?? ''} onChangeText={phoneNumber=>setForm({...form,phoneNumber})}/>
    <Field label="Username" autoCapitalize="none" autoCorrect={false} value={form.username} onChangeText={username=>setForm({...form,username})}/>
    <SaveState {...save}/>
    <Button title="Save profile" disabled={picker.saving || save.saving || !form.ownerName.trim() || !form.businessName.trim() || !form.username.trim()}
      onPress={()=>void save.run(async()=>{
        const username=form.username.trim().toLowerCase();
        await call('/owner/profile','PUT',{ownerName:form.ownerName,businessName:form.businessName,address1:form.address1,address2:form.address2,city:form.city,state:form.state,username,phoneNumber:form.phoneNumber,profileImage:image || undefined});
        setForm({...form,username,profileImage:photo});setImage('');onSaved();
      },'Owner profile saved')}/>
    <Button title="Cancel" kind="secondary" disabled={save.saving || picker.saving} onPress={onCancel}/>
  </View>;
}
export default function OwnerProfile() {
  const result=useResource<Owner>('/owner/profile');
  const {signOut}=useSession();
  const [editing,setEditing]=useState(false);
  const logout=useSave();
  return <Screen title="Owner profile" back>
    <Status kind="profile" {...result}/>
    {result.data && (editing
      ? <ProfileForm key={result.data.username} source={result.data} onSaved={()=>{setEditing(false);result.reload();}} onCancel={()=>setEditing(false)}/>
      : <>
        <ProfileDetails source={result.data} onEdit={()=>setEditing(true)} signingOut={logout.saving} onSignOut={()=>void logout.run(signOut,'')}/>
        <PasswordForm/>
      </>)}
  </Screen>;
}
