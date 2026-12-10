import {RecoveryScreen} from '../src/RecoveryScreen';
import {Stack,type ErrorBoundaryProps} from 'expo-router';
import {StatusBar} from 'expo-status-bar';
import {useFonts} from 'expo-font';
import {Manrope_500Medium} from '@expo-google-fonts/manrope/500Medium';
import {Manrope_800ExtraBold} from '@expo-google-fonts/manrope/800ExtraBold';
import {SessionProvider,useSession} from '../src/api';
import {bodyFont,boldFont} from '../src/theme';
import {Status,c,styles} from '../src/ui';
import {View} from 'react-native';

export function ErrorBoundary({retry}:ErrorBoundaryProps) {
  return <RecoveryScreen action="Try again" onAction={()=>void retry()}/>;
}

function Navigation() {
  const {ready,token,role} = useSession();
  if (!ready) return <View style={[styles.page,styles.frame,styles.gutters,{justifyContent:'center'}]}><Status busy/></View>;
  return <Stack screenOptions={{headerShown:false,contentStyle:{backgroundColor:c.paper}}}>
    <Stack.Protected guard={!token}><Stack.Screen name="index"/></Stack.Protected>
    <Stack.Protected guard={Boolean(token) && role==='owner'}>
      <Stack.Screen name="(tabs)"/>
      <Stack.Screen name="menu"/>
      <Stack.Screen name="weekly"/><Stack.Screen name="foods"/>
      <Stack.Screen name="property-preferences"/><Stack.Screen name="owner-profile"/>
      <Stack.Screen name="meal-skips"/>
      <Stack.Screen name="rooms"/>
      <Stack.Screen name="notifications"/>
      <Stack.Screen name="resident"/>
      <Stack.Screen name="profile"/>
      <Stack.Screen name="bill"/><Stack.Screen name="rent-management"/>
      <Stack.Screen name="receipt"/>
    </Stack.Protected>
    <Stack.Protected guard={Boolean(token) && role==='resident'}><Stack.Screen name="(resident-tabs)"/><Stack.Screen name="meal-day"/><Stack.Screen name="meal-absence"/></Stack.Protected>
  </Stack>;
}
export default function Layout() {
  const [loaded,error] = useFonts({[bodyFont]:Manrope_500Medium,[boldFont]:Manrope_800ExtraBold});
  if (!loaded && !error) return null;
  return <SessionProvider><StatusBar style="dark"/><Navigation/></SessionProvider>;
}
