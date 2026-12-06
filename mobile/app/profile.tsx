import {useRef,useState} from 'react';
import {Image,Modal,Pressable,ScrollView,StyleSheet,Text,View} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {router,useLocalSearchParams} from 'expo-router';
import {randomUUID} from '../src/uuid';
import * as ImagePicker from 'expo-image-picker';
import {ImageManipulator,SaveFormat} from 'expo-image-manipulator';
import {ResidentLoginId} from '../src/ResidentLoginId';
import {RoomRate} from '../src/RoomRate';
import {ResidentPhoto} from '../src/ResidentPhoto';
import {useResource,useSession} from '../src/api';
import type {Person,PropertySettings} from '../src/types';
import {Button,DateField,Field,SaveState,Screen,Status,c,styles,toPaise,today,useSave} from '../src/ui';

const manualInput = {autoComplete:'off',importantForAutofill:'no',textContentType:'none',autoCorrect:false} as const;
type Room = {floor:string;room:string;defaultRent:number};
function Select({label,value,options,onSelect,required=false}:{required?:boolean;label:string;value:string;options:string[];onSelect:(value:string)=>void}) {
  const [open,setOpen] = useState(false);
  const insets = useSafeAreaInsets();
  const close = ()=>setOpen(false);
  const display = (option:string)=>label==='Floor' ? 'Floor '+option : label==='Room number' ? 'Room '+option : option;
  return <View style={{gap:6}}>
    <Text style={styles.label}>{label}{required ? ' *' : ''}</Text>
    <Pressable accessibilityRole="button" accessibilityLabel={label+', '+(value || 'Select')}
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
function ProfileForm({person,advance=0}:{person?:Person;advance?:number}) {
  const {call} = useSession();
  const [form,setForm] = useState({
    name:person?.name ?? '',phone:person?.phone ?? '',address:person?.address ?? '',
    idType:person?.idType ?? 'Other',idStatus:person?.idStatus ?? 'Pending',verifiedOn:person?.verifiedOn ?? '',
    floor:person?.floor ?? '',room:person?.room ?? '',moveIn:person?.moveIn ?? today(),
    defaultRent:person ? String(person.defaultRent/100) : '',advance:String(advance/100),
    occupation:person?.occupation ?? '',emergencyPhone:person?.emergencyPhone ?? '',bed:person?.bed ?? '',alternatePhone:person?.alternatePhone ?? '',emergency:person?.emergency ?? '',
    workplace:person?.workplace ?? '',notes:person?.notes ?? '',moveOut:person?.moveOut ?? '',
  });
  const catalog = useResource<Room[]>('/rooms');
  const rooms = catalog.data ?? [];
  const [aadhaar,setAadhaar] = useState('');
  const [created,setCreated] = useState<(Person & {loginUsername?:string})>();
  const [photo,setPhoto] = useState('');
  const key = useRef(randomUUID());
  const save = useSave();
  const picker = useSave();
  function field(name:keyof typeof form,value:string){setForm(current=>({...current,[name]:value}));}
  async function choose(fromCamera:boolean) {
    if (fromCamera && !(await ImagePicker.requestCameraPermissionsAsync()).granted) throw new Error('Allow camera access to take a profile photo.');
    const options:ImagePicker.ImagePickerOptions = {mediaTypes:['images'],allowsEditing:true,aspect:[1,1],quality:1};
    const result = fromCamera ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
    if (!result.canceled) {
      const asset = result.assets[0];
      const context = ImageManipulator.manipulate(asset.uri);
      if (asset.width > 960) context.resize({width:960});
      const image = await context.renderAsync();
      const compressed = await image.saveAsync({format:SaveFormat.JPEG,compress:.82,base64:true});
      if (!compressed.base64) throw new Error('Could not read the selected photo.');
      setPhoto('data:image/jpeg;base64,'+compressed.base64);
    }
  }
  async function submit() {
    const optional = (value:string) => value.trim() || undefined;
    const id = person?._id ?? key.current;
    if (!form.floor || !form.room) throw new Error('Select a floor and room.');
    if (aadhaar && !/^\d{12}$/.test(aadhaar)) throw new Error('Enter the 12-digit Aadhaar number.');
    const body = {...form,aadhaarLast4:aadhaar.slice(-4) || person?.aadhaarLast4,occupation:optional(form.occupation),emergencyPhone:optional(form.emergencyPhone),key:id,photo:photo || undefined,defaultRent:toPaise(form.defaultRent),advance:toPaise(form.advance),
      verifiedOn:form.idStatus === 'Verified' ? optional(form.verifiedOn) : undefined,
      bed:optional(form.bed),alternatePhone:optional(form.alternatePhone),emergency:optional(form.emergency),
      workplace:optional(form.workplace),notes:optional(form.notes),moveOut:optional(form.moveOut)};
    if (!person) {
      const result=await call<Person & {loginUsername?:string}>('/residents','POST',body);
      setAadhaar('');
      setCreated(result);
      return;
    }
    await call('/residents/'+id,'PUT',body);
    if (person && router.canGoBack()) router.back();
    else router.replace({pathname:'/resident',params:{id}});
  }

  return <>
    <View style={styles.card}>
      <Text style={styles.h2}>Resident information</Text>
      <Text style={styles.muted}>* Required</Text>
      <Field {...manualInput} label="Full name *" value={form.name} onChangeText={v=>field('name',v)}/>
      <Field {...manualInput} label="Mobile number *" keyboardType="phone-pad" value={form.phone} onChangeText={v=>field('phone',v)}/>
      <Field {...manualInput} label="Permanent address *" multiline value={form.address} onChangeText={v=>field('address',v)}/>
    </View>
    <View style={styles.card}>
      <Text style={styles.h2}>Profile photo *</Text>
      {photo ? <Image source={{uri:photo}} accessibilityLabel="Resident profile photo" style={{width:100,height:100,borderRadius:24}}/> : person?.hasPhoto && <ResidentPhoto id={person._id} name={person.name} size={100}/>}
      <View style={styles.wrap}>
        <Button title="Choose photo" kind="secondary" disabled={picker.saving} onPress={()=>void picker.run(()=>choose(false),'')}/>
        <Button title="Take photo" kind="secondary" disabled={picker.saving} onPress={()=>void picker.run(()=>choose(true),'')}/>
      </View>
      <SaveState {...picker}/>
    </View>
    <View style={styles.card}>
      <Text style={styles.h2}>Room and rent</Text>
      <Status kind="inline" {...catalog}/>
      <Select required label="Floor" value={form.floor} options={Array.from(new Set(rooms.map(r=>r.floor)))} onSelect={floor=>{
        if (floor!==form.floor) setForm(v=>({...v,floor,room:'',defaultRent:''}));
      }}/>
      <Select required key={form.floor} label="Room number" value={form.room} options={rooms.filter(r=>r.floor===form.floor).map(r=>r.room)}
        onSelect={room=>{
          const selected = rooms.find(r=>r.floor===form.floor && r.room===room);
          if (selected && room!==form.room) setForm(v=>({...v,room,defaultRent:String(selected.defaultRent/100)}));
        }}/>
      <Button title="Manage rooms and rates" kind="secondary" onPress={()=>router.push('/rooms')}/>
      <Field {...manualInput} label="Bed label (optional)" value={form.bed} onChangeText={v=>field('bed',v)}/>
      <DateField label="Date of joining *" value={form.moveIn} max={today()} onChange={v=>field('moveIn',v)}/>
      <Field {...manualInput} label="Default monthly rent (₹) *" keyboardType="decimal-pad" value={form.defaultRent} onChangeText={v=>field('defaultRent',v)}/>
      <RoomRate standard={(person?.room===form.room && person.floor===form.floor ? person.standardRent : undefined) ?? rooms.find(r=>r.floor===form.floor && r.room===form.room)?.defaultRent}
        charged={form.defaultRent.trim() ? Math.round(Number(form.defaultRent)*100) : NaN}/>
      {!person && <Field {...manualInput} label="Advance received at move-in (₹)" keyboardType="decimal-pad" value={form.advance} onChangeText={v=>field('advance',v)}/>}
      <Select label="Resident status" value={form.moveOut && form.moveOut<=today() ? 'Inactive' : 'Active'} options={['Active','Inactive']}
        onSelect={status=>field('moveOut',status==='Active' ? '' : form.moveOut && form.moveOut<=today() ? form.moveOut : today())}/>
      {!!form.moveOut && <DateField label="Move-out date" value={form.moveOut} min={form.moveIn} onChange={v=>field('moveOut',v)}/>}
      {!!form.moveOut && <Button title="Clear move-out date" kind="secondary" onPress={()=>field('moveOut','')}/>}
    </View>
    <View style={styles.card}>
      <Text style={styles.h2}>Additional details</Text>
      <Field {...manualInput} label="Enter Aadhaar (optional)" keyboardType="number-pad" maxLength={12} inputMode="numeric" nativeID="resident-aadhaar" value={aadhaar}
        placeholder={person?.aadhaarLast4 ? 'Ending in '+person.aadhaarLast4 : '12-digit number'} onChangeText={text=>setAadhaar(text.replace(/[^0-9]/g,''))}/>
      <Text style={styles.muted}>Only the last four digits are saved.</Text>
      <Field {...manualInput} label="Emergency number (optional)" keyboardType="phone-pad" value={form.emergencyPhone} onChangeText={v=>field('emergencyPhone',v)}/>
      <Select label="Occupation" value={form.occupation} options={['Work','Student','Others']} onSelect={v=>field('occupation',v)}/>
      <Field {...manualInput} label="Alternate phone (optional)" keyboardType="phone-pad" value={form.alternatePhone} onChangeText={v=>field('alternatePhone',v)}/>
      {!!person?.emergency && <Field {...manualInput} label="Emergency contact details" value={form.emergency} onChangeText={v=>field('emergency',v)}/>}
      <Field {...manualInput} label="Workplace or college (optional)" value={form.workplace} onChangeText={v=>field('workplace',v)}/>
      <Field {...manualInput} label="Notes (optional)" multiline value={form.notes} onChangeText={v=>field('notes',v)}/>
    </View>
    {created && <Modal transparent animationType="fade" onRequestClose={()=>router.replace({pathname:'/resident',params:{id:created._id}})}>
      <View style={{flex:1,justifyContent:'center',alignItems:'center',padding:24,backgroundColor:'rgba(20,31,27,.36)'}}>
        <View accessibilityViewIsModal style={[styles.card,{width:'100%',maxWidth:400}]}>
          <Ionicons name="checkmark-circle-outline" size={32} color="#205344"/>
          <Text accessibilityRole="header" style={styles.h2}>Resident created</Text>
          <Text style={styles.text}>{created.name}</Text>
          <ResidentLoginId value={created.loginUsername ?? created.residentCode}/>
          <Button title="View profile" onPress={()=>router.replace({pathname:'/resident',params:{id:created._id}})}/>
        </View>
      </View>
    </Modal>}
    <SaveState {...save}/>
    <Button confirm={person ? 'Save the changes to '+form.name+'’s profile?' : undefined} title={save.saving ? 'Saving…' : 'Save resident'} disabled={save.saving || picker.saving} onPress={()=>void save.run(submit)}/>
  </>;
}
function Existing({id}:{id:string}) {
  const result = useResource<Person>('/residents/'+id);
  return <><Status kind="form" count={2} {...result}/>{result.data && <ProfileForm key={id} person={result.data}/>}</>;
}
function NewResident() {
  const settings = useResource<PropertySettings>('/property');
  return <><Status kind="form" count={2} {...settings}/>{settings.data && <ProfileForm advance={settings.data.advance}/>}</>;
}
export default function Profile() {
  const {id} = useLocalSearchParams<{id?:string}>();
  return <Screen title={id ? 'Edit resident' : 'Add resident'} back>{id ? <Existing id={id}/> : <NewResident/>}</Screen>;
}
