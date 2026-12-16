import {useState} from 'react';
import {Linking,Modal,Pressable,ScrollView,StyleSheet,Text,View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {Ionicons} from '@expo/vector-icons';
import {useSession} from './api';
import {BrandIcon,Button,boldFont,c,styles} from './ui';

type Card={icon:keyof typeof Ionicons.glyphMap;title:string;copy:string};
const features:Record<'owner'|'resident',Card[]>={
  owner:[
    {icon:'people-outline',title:'Manage your residents',copy:'Open People to add a resident, assign a room and keep contact details together.'},
    {icon:'wallet-outline',title:'Track rent and payments',copy:'Open Rent to see who has paid, record a payment or share a receipt.'},
    {icon:'restaurant-outline',title:'Plan the next meal',copy:'Check Kitchen headcount on Home to see how many residents to cook for and who’s skipping.'},
  ],
  resident:[
    {icon:'calendar-outline',title:'See what’s cooking',copy:'Check today’s meals on Home or open Weekly menu to plan ahead.'},
    {icon:'restaurant-outline',title:'Skipping a meal?',copy:'Let the kitchen know before the cutoff. You can change your request while it’s still open.'},
    {icon:'wallet-outline',title:'Check your rent',copy:'Open My payments to review monthly charges, payments and the balance you owe.'},
  ],
};
const about:Card={icon:'code-slash-outline',title:'Built by Innosify',copy:'We build software that helps businesses manage everyday work. We built PgPos as a free, open-source app for PG owners and residents.'};

export function FirstLoginTour() {
  const {role,finishTour}=useSession();
  const [step,setStep]=useState(0);
  const [failed,setFailed]=useState(false);
  const cards=[...features[role],about];
  const card=cards[step];
  const last=step===cards.length-1;
  const back=()=>setStep(i=>Math.max(0,i-1));
  return <Modal visible animationType="fade" onRequestClose={step ? back : finishTour}>
    <SafeAreaView style={tour.page}>
      <View style={[styles.frame,tour.inner]}>
        <View style={styles.spread}>
          <View style={styles.row}><BrandIcon/><Text style={styles.navigationTitle}>PgPos</Text></View>
          {!last && <Pressable accessibilityRole="button" hitSlop={8} onPress={finishTour} style={tour.skip}>
            <Text style={styles.muted}>Skip tour</Text>
          </Pressable>}
        </View>
        <ScrollView key={step} contentContainerStyle={tour.center}>
          <View style={tour.card}>
            <View style={tour.art}>
              <View style={tour.disc}><Ionicons name={card.icon} size={54} color="#20483d"/></View>
            </View>
            <View style={tour.copy}>
              <Text style={styles.muted}>{last ? 'About Innosify' : role==='owner' ? 'For owners' : 'For residents'} · {step+1} of {cards.length}</Text>
              <Text accessibilityRole="header" accessibilityLiveRegion="polite" style={tour.title}>{card.title}</Text>
              <Text style={styles.value}>{card.copy}</Text>
              {last && <Button kind="secondary" icon="open-outline" title="Contact Innosify"
                onPress={()=>Linking.openURL('https://innosify.com').catch(()=>setFailed(true))}/>}
              {last && failed && <Text selectable accessibilityRole="alert" style={styles.muted}>Open innosify.com in your browser.</Text>}
            </View>
          </View>
        </ScrollView>
        <View style={tour.progress}>{cards.map((item,i)=><View key={item.title} style={[tour.dot,i===step && tour.current]}/>)}</View>
        <View style={styles.row}>
          {step>0 && <Button title="Back" kind="secondary" onPress={back}/>}
          <View style={styles.fill}><Button title={last ? 'Get started' : 'Next'} onPress={last ? finishTour : ()=>setStep(step+1)}/></View>
        </View>
      </View>
    </SafeAreaView>
  </Modal>;
}
const tour=StyleSheet.create({
  page:{flex:1,backgroundColor:c.paper},
  inner:{flex:1,paddingHorizontal:22,paddingVertical:16,gap:16},
  skip:{minHeight:44,justifyContent:'center'},
  center:{flexGrow:1,justifyContent:'center',paddingVertical:8},
  card:{borderRadius:26,overflow:'hidden',backgroundColor:'#fff',borderWidth:1,borderColor:c.line},
  art:{height:180,alignItems:'center',justifyContent:'center',backgroundColor:'#e5f0e9'},
  disc:{width:112,height:112,borderRadius:56,backgroundColor:c.paper,alignItems:'center',justifyContent:'center'},
  copy:{padding:22,gap:12},
  title:{fontFamily:boldFont,fontSize:26,lineHeight:33,letterSpacing:-0.6,color:'#173d35'},
  progress:{flexDirection:'row',gap:7,justifyContent:'center'},
  dot:{width:7,height:7,borderRadius:4,backgroundColor:'#d4d9d4'},
  current:{width:22,backgroundColor:'#20483d'},
});
