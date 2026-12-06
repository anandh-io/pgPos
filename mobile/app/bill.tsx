import {Redirect,useLocalSearchParams} from 'expo-router';

export default function BillRedirect() {
  const {id,month} = useLocalSearchParams<{id:string;month?:string}>();
  return <Redirect href={{pathname:'/resident',params:{id,month,manage:'1'}}}/>;
}
