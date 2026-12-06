import {router} from 'expo-router';
import {useSession} from '../src/api';
import {RecoveryScreen} from '../src/RecoveryScreen';

export default function NotFound() {
  const {role,token} = useSession();
  const home = !token ? '/' : role==='resident' ? '/my-meals' : '/home';
  return <RecoveryScreen missing action={token ? 'Return home' : 'Go to sign in'} onAction={()=>router.replace(home)}/>;
}
