import {BottomTabs} from '../../src/BottomTabs';

export default function TabLayout() {
  return <BottomTabs tabs={[
    {name:'home',label:'Home',icon:'home-outline'},
    {name:'people',label:'People',icon:'people-outline'},
    {name:'rent',label:'Rent',icon:'wallet-outline'},
    {name:'settings',label:'Settings',icon:'settings-outline'},
  ]}/>;
}
