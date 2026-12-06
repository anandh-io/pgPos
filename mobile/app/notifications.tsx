import {View} from 'react-native';
import {router} from 'expo-router';
import {useResource,useSession} from '../src/api';
import {Button,Empty,Row,SaveState,Screen,Status,monthLabel,rupees,styles,useSave} from '../src/ui';

type Notice = {kind:'missing'|'due'|'move-out';id:string;name:string;month:string;balance:number};
export default function Notifications() {
  const feed = useResource<Notice[]>('/notifications');
  const {signOut} = useSession();
  const save = useSave();
  return <Screen title="Notifications" back>
    <Status kind="rent" count={3} {...feed}/>
    {feed.data?.length === 0 && <Empty text="You’re all caught up."/>}
    {!!feed.data?.length && <View style={styles.card}>{feed.data.map(item=><Row key={item.kind+item.id+item.month} title={item.name}
      sub={item.kind === 'missing' ? 'Rent entry missing · ' + monthLabel(item.month) : item.kind === 'due' ? rupees(item.balance) + ' due · ' + monthLabel(item.month) : 'Unsettled move-out'}
      onPress={()=>router.push(item.kind === 'move-out' ? {pathname:'/resident',params:{id:item.id}} : {pathname:'/resident',params:{id:item.id,month:item.month,manage:'1'}})}/>)}</View>}
    <SaveState {...save}/>
    <Button confirm="End this owner session?" title={save.saving ? 'Signing out…' : 'Sign out'} kind="secondary" icon="log-out-outline" disabled={save.saving} onPress={()=>void save.run(signOut)}/>
  </Screen>;
}
