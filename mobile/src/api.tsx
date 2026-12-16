import {Platform} from 'react-native';
import {createContext, useCallback, useContext, useEffect, useState, type ReactNode} from 'react';
import * as SecureStore from './sessionStore';
import {useFocusEffect} from 'expo-router';

export const apiUrl = Platform.OS === "web" ? "/api" : (process.env.EXPO_PUBLIC_API_URL ?? '').replace(/\/$/,'');
const sessionKey = 'com.innosify.pgpos.session';
async function readSession() {
  const current=await SecureStore.getItemAsync(sessionKey);
  if(current) return current;
  const legacyKey='annapurana-owner';
  const previous=await SecureStore.getItemAsync(legacyKey);
  if(previous) {
    await SecureStore.setItemAsync(sessionKey,previous);
    await SecureStore.deleteItemAsync(legacyKey);
  }
  return previous;
}
type Role = 'owner'|'resident';
type Call = <T>(path:string, method?:string, data?:unknown) => Promise<T>;
const Session = createContext<{firstLogin:boolean;finishTour:()=>void;role:Role;token:string|null; ready:boolean; call:Call; signIn:(phoneNumber:string,password:string)=>Promise<void>; signOut:()=>Promise<void>} | null>(null);
export const useSession = () => {
  const value = useContext(Session);
  if (!value) throw new Error('Session provider missing.');
  return value;
};
async function request<T>(path:string, method:string, data?:unknown, token?:string|null):Promise<T> {
  if (!apiUrl) throw new Error('Set EXPO_PUBLIC_API_URL in mobile/.env.');
  let response:Response;
  try {
    response = await fetch(apiUrl + path,{method,headers:{'Content-Type':'application/json',...(token ? {Authorization:'Bearer ' + token} : {})},body:data === undefined ? undefined : JSON.stringify(data)});
  } catch {
    throw new Error('Could not reach the API. Check your connection and API address.');
  }
  const body = await response.json().catch(()=>null);
  if (!response.ok) {
    const error = new Error(body?.error ?? 'The request failed. Try again.');
    Object.assign(error,{status:response.status});
    throw error;
  }
  return body;
}
export function SessionProvider({children}:{children:ReactNode}) {
  const [token,setToken] = useState<string|null>(null);
  const [role,setRole] = useState<Role>('owner');
  const [firstLogin,setFirstLogin]=useState(false);
  const [ready,setReady] = useState(false);
  useEffect(()=>{readSession().then(value=>{
    if (value?.startsWith('resident:')) {setRole('resident');setToken(value.slice(9));}
    else setToken(value);
  }).catch(()=>setToken(null)).finally(()=>setReady(true));},[]);
  const clear = useCallback(async ()=>{
    setFirstLogin(false);
    setToken(null);
    await SecureStore.deleteItemAsync(sessionKey);
  },[]);
  const call:Call = useCallback(async <T,>(path:string,method='GET',data?:unknown)=>{
    try {return await request<T>(path,method,data,token);}
    catch(error) {
      if (token && (error as {status?:number}).status === 401) await clear();
      throw error;
    }
  },[clear,token]);
  async function signIn(phoneNumber:string,password:string) {
    const result = await request<{token:string;role:Role;firstLogin:boolean}>('/login','POST',{phoneNumber,password});
    await SecureStore.setItemAsync(sessionKey,result.role==='resident' ? 'resident:'+result.token : result.token);
    setFirstLogin(result.firstLogin===true);
    setRole(result.role);setToken(result.token);
  }
  async function signOut() {
    await call('/logout','POST');
    await clear();
  }
  return <Session.Provider value={{role,token,ready,call,signIn,signOut,firstLogin,finishTour:()=>setFirstLogin(false)}}>{children}</Session.Provider>;
}
export const errorMessage = (error:unknown) => error instanceof Error ? error.message : 'Something went wrong. Try again.';
export function useResource<T>(path:string) {
  const {call} = useSession();
  const [load,setLoad] = useState<{path:string;data?:T;error?:string;busy:boolean}>({path,busy:true});
  const [attempt,setAttempt] = useState(0);
  useFocusEffect(useCallback(()=>{
    let active = true;
    setLoad(current=>({path,data:current.path === path ? current.data : undefined,busy:true}));
    call<T>(path).then(data=>{if(active) setLoad({path,data,busy:false});})
      .catch(error=>{if(active) setLoad({path,error:errorMessage(error),busy:false});});
    return ()=>{active = false;};
  },[call,path,attempt]));
  const reload = useCallback(()=>setAttempt(n=>n+1),[]);
  return {...(load.path === path ? load : {busy:true,data:undefined,error:undefined}),reload};
}
