import {BottomTabs} from '../../src/BottomTabs';

export default function TabLayout() {
  return <BottomTabs tabs={[
    {name:'my-meals',label:'Home',icon:'home-outline'},
    {name:'my-week',label:'Weekly menu',icon:'calendar-outline'},
    {name:'my-payments',label:'My payments',icon:'wallet-outline'},
    {name:'my-profile',label:'My profile',icon:'person-outline'},
  ]}/>;
}
