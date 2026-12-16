import {LoadingSkeleton,type SkeletonKind} from './LoadingSkeleton';
import {useCallback,useRef, useState, type ReactNode} from 'react';
import {Image,Modal, Platform, Pressable, ScrollView, Text, TextInput, View, type TextInputProps} from 'react-native';
import DateTimePicker, {type DateTimePickerEvent} from '@react-native-community/datetimepicker';
import {Ionicons} from '@expo/vector-icons';
import {router,useFocusEffect,useSegments} from 'expo-router';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {errorMessage,useResource,useSession} from './api';

import {c,layout,styles} from './theme';
export {balanceColor,bodyFont,boldFont,c,layout,styles} from './theme';
export const today = () => new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Kolkata'}).format(new Date());
export const monthNow = () => today().slice(0,7);
const dateFormat = new Intl.DateTimeFormat('en-IN',{dateStyle:'medium',timeZone:'UTC'});
const monthFormat = new Intl.DateTimeFormat('en-IN',{month:'long',year:'numeric',timeZone:'UTC'});
export const dateLabel = (value:string) => dateFormat.format(new Date(value + 'T00:00:00Z'));
export const monthLabel = (value:string) => monthFormat.format(new Date(value + '-01T00:00:00Z'));
export const rupees = (paise:number) => new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',minimumFractionDigits:paise % 100 ? 2 : 0,maximumFractionDigits:2}).format(paise / 100);
export function toPaise(text:string, signed=false) {
  const clean = text.trim();
  if (!(signed ? /^-?\d+(\.\d{1,2})?$/ : /^\d+(\.\d{1,2})?$/).test(clean)) throw new Error('Enter a rupee amount with up to two decimal places.');
  const [whole,fraction=''] = clean.replace(/^-/,'').split('.');
  const paise = Number(whole) * 100 + Number(fraction.padEnd(2,'0'));
  if (paise > 100_000_000) throw new Error('Enter an amount up to ₹10,00,000.');
  return clean.startsWith('-') ? -paise : paise;
}
export function shiftMonth(value:string, amount:number) {
  const date = new Date(value + '-01T00:00:00Z');
  date.setUTCMonth(date.getUTCMonth() + amount);
  return date.toISOString().slice(0,7);
}
export function IconButton({icon,label,onPress,disabled=false}:{icon:keyof typeof Ionicons.glyphMap;label:string;onPress:()=>void;disabled?:boolean}) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={onPress} style={({pressed})=>[styles.icon,{opacity:disabled ? .4 : pressed ? .7 : 1}]}><Ionicons name={icon} size={21} color={c.ink}/></Pressable>;
}
export function BrandIcon() {
  return <View accessible={false} aria-hidden importantForAccessibility="no-hide-descendants"
    style={{width:36,height:36,borderRadius:10,backgroundColor:'#173d35'}}>
    <View style={{position:'absolute',left:9,top:8,width:18,height:14,borderWidth:4,borderColor:'#fffdf8',borderTopRightRadius:6,borderBottomRightRadius:6}}/>
    <View style={{position:'absolute',left:9,top:19,width:4,height:9,backgroundColor:'#fffdf8'}}/>
    <View style={{position:'absolute',left:18,top:24,width:8,height:4,borderRadius:1,backgroundColor:'#a7d5b3'}}/>
  </View>;
}
function OwnerProfileButton() {
  const owner=useResource<{profileImage?:string}>('/owner/profile');
  return <Pressable accessibilityRole="button" accessibilityLabel="Open owner profile" onPress={()=>router.push('/owner-profile')}
    style={[styles.icon,{overflow:'hidden',backgroundColor:'#eaf1eb'}]}>
    {owner.data?.profileImage ? <Image source={{uri:owner.data.profileImage}} style={{width:'100%',height:'100%'}}/> :
      <Ionicons name="person-outline" size={21} color="#205344"/>}
  </Pressable>;
}
export function Screen({title,children,back=false,backLabel='Back',action,scrollable=true,brandHeader=false,subtitle}:{brandHeader?:boolean;scrollable?:boolean;title:string;children:ReactNode;back?:boolean;backLabel?:string;action?:ReactNode;subtitle?:string}) {
  const insets = useSafeAreaInsets();
  const {role,signOut}=useSession();
  const logout=useSave();
  const scroll=useRef<ScrollView>(null);
  useFocusEffect(useCallback(()=>{scroll.current?.scrollTo({y:0,animated:false});},[]));
  const segments:readonly string[]=useSegments();
  const group=segments[0];
  const hasFloatingTabs=group==='(tabs)' || group==='(resident-tabs)';
  const heading=<View style={[styles.top,brandHeader && {paddingHorizontal:6,paddingBottom:12},back && styles.navigationBar,back && styles.sectionHeader]}>
      {back && <View style={styles.headerSide}><Pressable accessibilityRole="button" accessibilityLabel={backLabel==='Back' ? 'Go back' : 'Back to '+backLabel}
        onPress={()=>router.canGoBack() ? router.back() : router.replace(role==='resident' ? '/my-meals' : '/home')}
        style={({pressed})=>[styles.sectionBack,pressed && {opacity:0.7}]}>
        <Ionicons name="chevron-back" size={19} color={c.ink}/>
        <Text style={styles.sectionBackText}>{backLabel}</Text>
      </Pressable></View>}
      {title === 'PgPos' && <BrandIcon/>}
      <View style={styles.fill}>
        {brandHeader && <Text style={styles.welcome}>Welcome to</Text>}
        <Text accessibilityRole="header" style={[styles.navigationTitle,back && styles.sectionTitle,brandHeader && styles.businessTitle]}>{title}</Text>
        {brandHeader && subtitle && <Text numberOfLines={2} style={styles.businessSubtitle}>{subtitle}</Text>}
      </View>
      {back ? <View style={styles.headerSide}>{action}</View> : action}
    </View>;
  const content=<>{brandHeader && heading}{children}</>;
  return <View style={[styles.page,{paddingTop:insets.top + 16}]}>
    {brandHeader && <View style={[styles.top,{justifyContent:'flex-end',paddingBottom:16}]}>
      <BrandIcon/>
      <Text style={[styles.navigationTitle,{flex:1}]}>PgPos</Text>
      {role==='resident' && <Button confirm="You can sign in again with your resident ID." title="Sign out" icon="log-out-outline" kind="secondary" disabled={logout.saving} onPress={()=>void logout.run(signOut,'')}/>}
      {role==='owner' && <OwnerProfileButton/>}
    </View>}
    {!brandHeader && heading}
    {!!logout.error && <SaveState {...logout}/>}
    {scrollable ? <ScrollView ref={scroll} automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.content,brandHeader && {gap:12},{paddingBottom:hasFloatingTabs ? layout.tabClearance + insets.bottom : 28 + (back ? insets.bottom : 0)}]}>{content}</ScrollView> : content}
  </View>;
}
const buttonColors = {
  primary:{backgroundColor:c.green,color:c.white},
  secondary:{backgroundColor:c.pale,color:c.green},
  danger:{backgroundColor:'#f8e9e5',color:c.red},
  activate:{backgroundColor:'#236347',color:'#fff'},
  deactivate:{backgroundColor:'#ac3836',color:'#fff'},
};
export function Button({title,onPress,kind='primary',disabled=false,icon,confirm}:{title:string;confirm?:string;onPress:()=>void;kind?:keyof typeof buttonColors;disabled?:boolean;icon?:keyof typeof Ionicons.glyphMap}) {
  const [asking,setAsking]=useState(false);
  const {backgroundColor,color} = buttonColors[kind];
  return <><Pressable accessibilityRole="button" onPress={confirm ? ()=>setAsking(true) : onPress} disabled={disabled}
    style={({pressed})=>[styles.button,{backgroundColor,opacity:disabled ? .5 : pressed ? .75 : 1}]}>
    {icon && <Ionicons name={icon} size={17} color={color}/>}<Text style={[styles.emphasis,{color,flexShrink:1,textAlign:'center'}]}>{title}</Text>
  </Pressable>
    {asking && confirm && <ActionDialog title={title+'?'} message={confirm} action={title} onCancel={()=>setAsking(false)}
      onDone={()=>{setAsking(false);if(!disabled)onPress();}}/>}
  </>;
}
export function ActionDialog({title,message,action,onDone,onCancel,children,disabled=false}:{children?:ReactNode;disabled?:boolean;title:string;message:string;action:string;onDone:()=>void;onCancel?:()=>void}) {
  return <Modal transparent animationType="fade" onRequestClose={onCancel ?? onDone}>
    <View style={{flex:1,backgroundColor:'rgba(20,31,27,.38)',justifyContent:'center',alignItems:'center',padding:24}}>
      <View accessibilityViewIsModal style={[styles.card,{width:'100%',maxWidth:400,maxHeight:'90%',padding:0}]}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{padding:20,gap:14}}>
          <Ionicons name={onCancel ? 'help-circle-outline' : 'checkmark-circle-outline'} size={30} color="#205344"/>
          <Text accessibilityRole="header" style={styles.h2}>{title}</Text>
          <Text style={styles.text}>{message}</Text>
          {children}
          <Button title={action} disabled={disabled} onPress={onDone}/>
          {onCancel && <Button title="Cancel" kind="secondary" onPress={onCancel}/>}
        </ScrollView>
      </View>
    </View>
  </Modal>;
}
export function Chip({label,onPress,selected=false}:{label:string;onPress:()=>void;selected?:boolean}) {
  return <Pressable accessibilityRole="button" accessibilityState={{selected}} onPress={onPress} style={[styles.button,{backgroundColor:selected ? c.green : c.white,borderWidth:1,borderColor:selected ? c.green : c.line}]}>
    <Text style={[styles.label,{color:selected ? c.white : c.ink,flexShrink:1,textAlign:'center'}]}>{label}</Text>
  </Pressable>;
}
export function Field({label,...props}:TextInputProps & {label:string}) {
  return <View style={styles.fieldGroup}><Text style={styles.label}>{label}</Text><TextInput placeholderTextColor={c.muted} accessibilityLabel={label} {...props} style={[styles.input,props.multiline && {minHeight:82,textAlignVertical:'top'},props.style]}/></View>;
}
export function Status({busy,error,reload,data,kind,count}:{busy?:boolean;error?:string;reload?:()=>void;data?:unknown;kind?:SkeletonKind;count?:number}) {
  if (error) return <View style={styles.card}>
    <View style={styles.row}><Ionicons name="cloud-offline-outline" color="#426657" size={22}/><Text style={[styles.h2,{flex:1}]}>Couldn’t load this section</Text></View>
    <Text accessibilityRole="alert" style={styles.text}>{error}</Text>
    {reload && <Button title="Try again" icon="refresh-outline" onPress={reload} kind="secondary"/>}
  </View>;
  return busy && data===undefined ? <LoadingSkeleton kind={kind} count={count}/> : null;
}
export function Empty({text}:{text:string}) {
  return <View style={styles.card}><Text style={styles.muted}>{text}</Text></View>;
}
export function Row({title,sub,right,onPress,icon}:{icon?:keyof typeof Ionicons.glyphMap;title:string;sub?:string;right?:ReactNode;onPress?:()=>void}) {
  const content = <>{icon && <Ionicons name={icon} size={20} color={c.muted}/>}<View style={{flex:1,gap:3}}><Text style={onPress ? styles.emphasis : sub ? styles.muted : styles.text}>{title}</Text>{sub && <Text style={onPress ? styles.muted : styles.value}>{sub}</Text>}</View>{right}{onPress && <Ionicons name="chevron-forward" size={18} color={c.muted}/>}</>;
  return onPress
    ? <Pressable accessibilityRole="button" onPress={onPress} style={[styles.spread,{minHeight:52,paddingVertical:8}]}>{content}</Pressable>
    : <View style={[styles.spread,{minHeight:42}]}>{content}</View>;
}
export function Pagination({page,pages,onPage}:{page:number;pages:number;onPage:(n:number)=>void}) {
  return pages > 1 || page > 1 ? <View style={styles.spread}><IconButton icon="chevron-back" label="Previous page" onPress={()=>onPage(page-1)} disabled={page===1}/><Text style={styles.muted}>Page {page} of {pages}</Text><IconButton icon="chevron-forward" label="Next page" onPress={()=>onPage(page+1)} disabled={page>=pages}/></View> : null;
}
export function MonthPicker({value,onChange,min}:{value:string;min?:string;onChange:(month:string)=>void}) {
  return <View style={[styles.card,styles.spread]}>
    <IconButton icon="chevron-back" label="Previous month" disabled={!!min && value<=min} onPress={()=>onChange(shiftMonth(value,-1))}/>
    <Text style={[styles.h2,{flex:1,textAlign:'center'}]}>{monthLabel(value)}</Text>
    <IconButton icon="chevron-forward" label="Next month" disabled={value>=monthNow()} onPress={()=>onChange(shiftMonth(value,1))}/>
  </View>;
}
function localDate(value:string) {
  const [year,month,day] = value.split('-').map(Number);
  return new Date(year,month-1,day,12);
}
export function DateField({label,value,onChange,min,max}:{label:string;value:string;onChange:(day:string)=>void;min?:string;max?:string}) {
  const [open,setOpen] = useState(false);
  const [draft,setDraft] = useState('');
  function select(event:DateTimePickerEvent, date?:Date) {
    if (Platform.OS === 'android') setOpen(false);
    if (event.type !== 'set' || !date) return;
    const day = [date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-');
    if (Platform.OS === 'ios') setDraft(day);
    else onChange(day);
  }
  const [focused,setFocused] = useState(false);
  const caption = value ? dateLabel(value) : 'Choose a date';
  const face = <>
    <View style={styles.row}><Ionicons name="calendar-outline" size={18} color={c.muted}/><Text style={styles.text}>{caption}</Text></View>
    <Ionicons name="chevron-down" size={17} color={c.muted}/>
  </>;
  const fieldStyle = [styles.input,styles.spread,focused && {borderColor:'#205344'}];
  if (Platform.OS === 'web') return <View style={styles.fieldGroup}>
    <Text style={styles.label}>{label}</Text>
    <View style={fieldStyle}>
      {face}
      <input aria-label={label} type="date" value={value} min={min} max={max}
        onFocus={()=>setFocused(true)} onBlur={()=>setFocused(false)}
        onClick={event=>{
          try {event.currentTarget.showPicker?.();} catch { /* Embedded browsers may use their default date control. */ }
        }}
        onChange={event=>{if(event.target.validity.valid) onChange(event.target.value);}}
        style={{position:'absolute',inset:0,width:'100%',height:'100%',boxSizing:'border-box',opacity:0,cursor:'pointer'}}/>
    </View>
  </View>;
  const picker = <DateTimePicker value={localDate(draft || value || today())} minimumDate={min ? localDate(min) : undefined} maximumDate={max ? localDate(max) : undefined} onChange={select} display={Platform.OS === 'ios' ? 'spinner' : 'default'} themeVariant="light"/>;
  return <View style={styles.fieldGroup}><Text style={styles.label}>{label}</Text>
    <Pressable accessibilityRole="button" accessibilityLabel={label+', '+caption} style={fieldStyle}
      onFocus={()=>setFocused(true)} onBlur={()=>setFocused(false)}
      onPress={()=>{setDraft(value || today());setOpen(true);}}>{face}</Pressable>
    {open && (Platform.OS === 'ios'
      ? <Modal transparent animationType="slide" onRequestClose={()=>setOpen(false)}>
        <View style={{flex:1,justifyContent:'center',padding:16,backgroundColor:'#0006'}}>
          <View style={styles.card}>{picker}<Button title="Use date" onPress={()=>{onChange(draft);setOpen(false);}}/><Button title="Cancel" kind="secondary" onPress={()=>setOpen(false)}/></View>
        </View>
      </Modal> : picker)}
  </View>;
}
export function useSave() {
  const locked = useRef(false);
  const [saving,setSaving] = useState(false);
  const [error,setError] = useState('');
  const [saved,setSaved] = useState('');
  async function run(action:()=>Promise<unknown>, message='Saved') {
    if (locked.current) return;
    locked.current = true;
    setSaving(true);setError('');setSaved('');
    try {await action();setSaved(message);}
    catch(error) {setError(errorMessage(error));}
    finally {locked.current = false;setSaving(false);}
  }
  return {saving,error,saved,run};
}
export function SaveState({error,saved}:{error:string;saved:string}) {
  return error ? <Text accessibilityRole="alert" style={[styles.text,{color:c.red}]}>{error}</Text>
    : saved ? <Text accessibilityLiveRegion="polite" style={[styles.text,{color:c.green}]}>{saved}</Text> : null;
}
