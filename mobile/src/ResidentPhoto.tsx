import {useEffect,useState} from 'react';
import {Image,Platform,View} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import {styles} from './theme';
import {apiUrl,useSession} from './api';

export function ResidentPhoto({id,name,size}:{id:string;name:string;size?:number}) {
  const {token} = useSession();
  const url = apiUrl+'/residents/'+encodeURIComponent(id)+'/photo';
  const [blob,setBlob] = useState('');
  const [failed,setFailed] = useState(false);
  useEffect(()=>{
    setFailed(false);
    if (Platform.OS!=='web') return;
    let active = true;
    let objectUrl = '';
    const controller = new AbortController();
    setBlob('');
    fetch(url,{headers:{Authorization:'Bearer '+token},signal:controller.signal}).then(async res=>{
      if (!res.ok) throw new Error('Photo unavailable');
      const data = await res.blob();
      if (active) {objectUrl=URL.createObjectURL(data);setBlob(objectUrl);}
    }).catch(()=>{if(active)setFailed(true);});
    return ()=>{active=false;controller.abort();if(objectUrl)URL.revokeObjectURL(objectUrl);};
  },[url,token]);
  const source = Platform.OS==='web' ? (blob ? {uri:blob} : undefined) : {uri:url,headers:{Authorization:'Bearer '+token}};
  return <View style={[styles.personPhoto,size!==undefined && {width:size,height:size},{overflow:'hidden',backgroundColor:'#eef1eb',alignItems:'center',justifyContent:'center'}]}>
    {source && !failed ? <Image source={source} accessibilityLabel={name+' profile photo'} onError={()=>setFailed(true)} style={{width:'100%',height:'100%'}}/>
      : !failed ? <View accessible accessibilityLabel="Loading photo" style={{width:'100%',height:'100%',backgroundColor:'#e5e8e1'}}/> : <Ionicons name="person-outline" size={25} color="#64776d"/>}
  </View>;
}
