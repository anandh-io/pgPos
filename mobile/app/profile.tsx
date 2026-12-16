import {useEffect,useRef,useState} from 'react';
import {Image,Modal,Platform,Pressable,Text,TextInput,View} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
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

import {Select} from '../src/Select';

const manualInput = {autoComplete:'off',importantForAutofill:'no',textContentType:'none',autoCorrect:false} as const;
type CustomField={id:string;name:string;value:string};
function CustomFieldRow({item,onChange,onRemove}:{item:CustomField;onChange:(item:CustomField)=>void;onRemove:()=>void}) {
  const {call}=useSession();
  const [open,setOpen]=useState(false);
  const query=item.name.trim();
  const [names,setNames]=useState<string[]>([]);
  useEffect(()=>{
    if(!open || !query) return;
    let active=true;
    const timer=setTimeout(()=>{
      call<string[]>('/resident-field-names?q='+encodeURIComponent(query))
        .then(rows=>{if(active) setNames(rows.slice(0,5));})
        .catch(()=>{if(active) setNames([]);});
    },150);
    return ()=>{active=false;clearTimeout(timer);};
  },[open,query,call]);
  const inputStyle=[styles.input,{flex:1,minWidth:0,minHeight:44,paddingHorizontal:9,paddingVertical:8}];
  return <View style={{gap:4}}>
    <View style={{flexDirection:'row',alignItems:'center',gap:6}}>
      <TextInput {...manualInput} accessibilityLabel="Field name" placeholder="Field name" placeholderTextColor={c.muted}
        style={inputStyle} maxLength={100} value={item.name} onBlur={()=>setOpen(false)}
        onChangeText={name=>{
          if(name.trim()!==query) setNames([]);
          setOpen(Boolean(name.trim()));
          onChange({...item,name});
        }}/>
      <TextInput {...manualInput} accessibilityLabel="Value" placeholder="Value" placeholderTextColor={c.muted}
        style={inputStyle} maxLength={500} value={item.value} onChangeText={value=>onChange({...item,value})}/>
      <Pressable accessibilityRole="button" accessibilityLabel={'Remove field '+item.name} onPress={onRemove}
        style={({pressed})=>({width:44,height:44,alignItems:'center',justifyContent:'center',borderRadius:12,backgroundColor:pressed?c.pale:'transparent'})}>
        <Ionicons name="remove-circle-outline" size={22} color={c.red}/>
      </Pressable>
    </View>
    {open && !!query && names.length>0 && <View style={{borderWidth:1,borderColor:c.line,borderRadius:10,overflow:'hidden'}}>
      {names.map(name=><Pressable key={name} accessibilityRole="button"
        {...(Platform.OS==='web' ? {onMouseDown:(event:{preventDefault:()=>void})=>event.preventDefault()} : {})}
        onPress={()=>{setOpen(false);setNames([]);onChange({...item,name});}}
        style={({pressed})=>({backgroundColor:pressed?c.pale:c.white,paddingHorizontal:12,minHeight:42,justifyContent:'center'})}>
        <Text numberOfLines={1} style={styles.text}>{name}</Text>
      </Pressable>)}
    </View>}
  </View>;
}
type Room = {floor:string;room:string;defaultRent:number};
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
  const [custom,setCustom]=useState<CustomField[]>(()=>person?.customFields?.map(item=>({...item,id:randomUUID()})) ?? []);
  const [aadhaar,setAadhaar] = useState(person?.aadhaar ?? '');
  const [created,setCreated] = useState<(Person)>();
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
    if ((aadhaar || !person?.hasPin || person.aadhaar) && !/^\d{12}$/.test(aadhaar)) throw new Error('Enter the 12-digit Aadhaar number.');
    const customFields=custom.map(({name,value})=>({name:name.trim(),value:value.trim()})).filter(row=>row.name || row.value);
    if(customFields.some(row=>!row.name || !row.value)) throw new Error('Enter both a name and a value for each custom field.');
    if(new Set(customFields.map(row=>row.name.toLowerCase())).size!==customFields.length) throw new Error('Use a different name for each custom field.');
    const body = {...form,customFields,aadhaar:aadhaar || undefined,occupation:optional(form.occupation),emergencyPhone:optional(form.emergencyPhone),key:id,photo:photo || undefined,defaultRent:toPaise(form.defaultRent),advance:toPaise(form.advance),
      verifiedOn:form.idStatus === 'Verified' ? optional(form.verifiedOn) : undefined,
      bed:optional(form.bed),alternatePhone:optional(form.alternatePhone),emergency:optional(form.emergency),
      workplace:optional(form.workplace),notes:optional(form.notes),moveOut:optional(form.moveOut)};
    if (!person) {
      const result=await call<Person>('/residents','POST',body);
      setAadhaar('');
      setCreated(result);
      return;
    }
    await call('/residents/'+id,'PUT',body);
    if (person && router.canGoBack()) router.back();
    else router.replace({pathname:'/resident',params:{id}});
  }

  return <>
    <View style={styles.residentSection}>
      <Text style={styles.h2}>Resident information</Text>
      <Text style={styles.muted}>* Required</Text>
      <Field {...manualInput} label="Full name *" value={form.name} onChangeText={v=>field('name',v)}/>
      <Field {...manualInput} label="Mobile number *" keyboardType="phone-pad" value={form.phone} onChangeText={v=>field('phone',v)}/>
      <Field {...manualInput} label="Permanent address *" multiline value={form.address} onChangeText={v=>field('address',v)}/>
    </View>
    <View style={styles.residentSection}>
      <Text style={styles.h2}>Profile photo *</Text>
      {photo ? <Image source={{uri:photo}} accessibilityLabel="Resident profile photo" style={{width:100,height:100,borderRadius:24}}/> : person?.hasPhoto && <ResidentPhoto id={person._id} name={person.name} size={100}/>}
      <View style={styles.wrap}>
        <Button title="Choose photo" kind="secondary" disabled={picker.saving} onPress={()=>void picker.run(()=>choose(false),'')}/>
        <Button title="Take photo" kind="secondary" disabled={picker.saving} onPress={()=>void picker.run(()=>choose(true),'')}/>
      </View>
      <SaveState {...picker}/>
    </View>
    <View style={styles.residentSection}>
      <Text style={styles.h2}>Room and rent</Text>
      <Status kind="roomChoices" {...catalog}/>
      {(catalog.data || catalog.error) && <>
        <Select required label="Floor" value={form.floor} options={Array.from(new Set(rooms.map(r=>r.floor)))} onSelect={floor=>{
          if (floor!==form.floor) setForm(v=>({...v,floor,room:'',defaultRent:''}));
        }}/>
        <Select required key={form.floor} label="Room number" value={form.room} options={rooms.filter(r=>r.floor===form.floor).map(r=>r.room)}
          onSelect={room=>{
            const selected = rooms.find(r=>r.floor===form.floor && r.room===room);
            if (selected && room!==form.room) setForm(v=>({...v,room,defaultRent:String(selected.defaultRent/100)}));
          }}/>
      </>}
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
    <View style={styles.residentSection}>
      <Text style={styles.h2}>Additional details</Text>
      <Field {...manualInput} label={person?.hasPin && !person.aadhaar ? 'Aadhaar number' : 'Aadhaar number *'} keyboardType="number-pad" maxLength={12} inputMode="numeric" nativeID="resident-aadhaar" value={aadhaar}
        placeholder="12-digit Aadhaar number" onChangeText={text=>setAadhaar(text.replace(/[^0-9]/g,''))}/>
      <Field {...manualInput} label="Emergency number (optional)" keyboardType="phone-pad" value={form.emergencyPhone} onChangeText={v=>field('emergencyPhone',v)}/>
      <Select label="Occupation" value={form.occupation} options={['Work','Student','Others']} onSelect={v=>field('occupation',v)}/>
      <Field {...manualInput} label="Alternate phone (optional)" keyboardType="phone-pad" value={form.alternatePhone} onChangeText={v=>field('alternatePhone',v)}/>
      {!!person?.emergency && <Field {...manualInput} label="Emergency contact details" value={form.emergency} onChangeText={v=>field('emergency',v)}/>}
      <Field {...manualInput} label="Workplace or college (optional)" value={form.workplace} onChangeText={v=>field('workplace',v)}/>
      <Field {...manualInput} label="Notes (optional)" multiline value={form.notes} onChangeText={v=>field('notes',v)}/>
    </View>
    <View style={{paddingVertical:8,gap:8}}>
      <View style={styles.spread}>
        <Text style={styles.h2}>Custom fields</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Add custom field"
          style={({pressed})=>({width:44,height:44,alignItems:'center',justifyContent:'center',borderRadius:12,backgroundColor:pressed?c.pale:'transparent'})}
          onPress={()=>setCustom(rows=>[...rows,{id:randomUUID(),name:'',value:''}])}>
          <Ionicons name="add" size={24} color={c.ink}/>
        </Pressable>
      </View>
      {custom.map(item=><CustomFieldRow key={item.id} item={item}
        onChange={next=>setCustom(rows=>rows.map(row=>row.id===item.id ? next : row))}
        onRemove={()=>setCustom(rows=>rows.filter(row=>row.id!==item.id))}/>)}
    </View>
    {created && <Modal transparent animationType="fade" onRequestClose={()=>router.replace({pathname:'/resident',params:{id:created._id}})}>
      <View style={{flex:1,justifyContent:'center',alignItems:'center',padding:24,backgroundColor:'rgba(20,31,27,.36)'}}>
        <View accessibilityViewIsModal style={[styles.card,{width:'100%',maxWidth:400}]}>
          <Ionicons name="checkmark-circle-outline" size={32} color="#205344"/>
          <Text accessibilityRole="header" style={styles.h2}>Resident created</Text>
          <Text style={styles.text}>{created.name}</Text>
          <ResidentLoginId value={created.phone}/>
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
  return <><Status kind="editResident" {...result}/>{result.data && <ProfileForm key={id} person={result.data}/>}</>;
}
function NewResident() {
  const settings = useResource<PropertySettings>('/property');
  return <><Status kind="addResident" {...settings}/>{settings.data && <ProfileForm advance={settings.data.advance}/>}</>;
}
export default function Profile() {
  const {id} = useLocalSearchParams<{id?:string}>();
  return <Screen title={id ? 'Edit resident' : 'Add resident'} back>{id ? <Existing id={id}/> : <NewResident/>}</Screen>;
}
