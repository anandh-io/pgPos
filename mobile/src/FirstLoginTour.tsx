import {useState} from 'react';
import {Image,Linking,Modal,Pressable,ScrollView,StyleSheet,Text,useWindowDimensions,View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {Ionicons} from '@expo/vector-icons';
import {useSession} from './api';
import {BrandIcon,IconButton,boldFont,c,styles} from './ui';
import {MealPreview,PeoplePreview,RentPreview,SkipPreview} from './TourPreview';

const room=require('../assets/tour/room.jpg');
const rent=require('../assets/tour/rent.jpg');
const tiffin=require('../assets/tour/tiffin.jpg');
const features={
  owner:[
    {photo:room,title:'Room by room',copy:'Tap a name to see the resident’s room and rent.',preview:<PeoplePreview/>},
    {photo:rent,title:'Rent at a glance',copy:'Compare monthly collections and see what’s due.',preview:<RentPreview/>},
    {photo:require('../assets/tour/breakfast.jpg'),title:'Meal headcount',copy:'Switch meals to see how many residents to cook for.',preview:<MealPreview kitchen/>},
  ],
  resident:[
    {photo:tiffin,title:'Today’s menu',copy:'Browse meals and serving times on Home.',preview:<MealPreview/>},
    {photo:require('../assets/meal.jpg'),title:'Eating out?',copy:'Skip or rejoin a meal up to four hours before service.',preview:<SkipPreview/>},
    {photo:rent,title:'Your rent',copy:'Compare payments and balances by month.',preview:<RentPreview resident/>},
  ],
};

export function FirstLoginTour() {
  const {role,finishTour}=useSession();
  const {width,height,fontScale}=useWindowDimensions();
  const wide=width>=820 && fontScale<=1.3;
  const [step,setStep]=useState(0);
  const [failed,setFailed]=useState(false);
  const cards=features[role];
  const card=cards[step];
  const last=step===cards.length-1;
  const back=()=>setStep(i=>Math.max(0,i-1));
  const photoHeight=wide ? Math.max(430,Math.min(540,height-210)) : Math.max(176,Math.min(300,height*.33));
  return <Modal visible animationType="fade" onRequestClose={step ? back : finishTour}>
    <SafeAreaView style={styles.page}>
      <View style={[tour.frame,wide && tour.wide]}>
        <View style={styles.spread}>
          <View style={styles.row}><BrandIcon/><Text style={styles.navigationTitle}>PgPos</Text></View>
          {last ? <Pressable accessibilityRole="link" style={tour.credit}
            onPress={()=>Linking.openURL('https://innosify.com').catch(()=>setFailed(true))}>
            <Text style={styles.muted}>{failed ? 'Visit innosify.com' : 'Built by Innosify'}</Text>
            <Ionicons name="open-outline" size={15} color={c.muted}/>
          </Pressable> : <Pressable accessibilityRole="button" hitSlop={8} onPress={finishTour} style={tour.skip}>
            <Text style={styles.muted}>Skip tour</Text>
          </Pressable>}
        </View>
        <ScrollView key={step} contentContainerStyle={tour.center}>
          <View style={[tour.content,wide && tour.columns]}>
            <View style={wide && styles.fill}>
              <Image accessible={false} source={card.photo} resizeMode="cover" style={[tour.photo,{height:photoHeight}]}/>
              <View style={[tour.panel,wide && tour.floating]}>{card.preview}</View>
            </View>
            <View style={[tour.copy,wide && styles.fill]}>
              <View style={styles.row}>
                {cards.map((item,i)=><View key={item.title} style={[tour.segment,i<=step && tour.active]}/>)}
                <Text style={tour.step}>Preview · {step+1} of {cards.length}</Text>
              </View>
              <Text accessibilityRole="header" accessibilityLiveRegion="polite" style={[tour.title,wide && tour.large]}>{card.title}</Text>
              <Text style={tour.body}>{card.copy}</Text>
              <View style={tour.nav}>
                {step>0 && <IconButton label="Back" icon="arrow-back" onPress={back}/>}
                <Pressable accessibilityRole="button" accessibilityLabel={last ? 'Get started' : 'Next'}
                  onPress={last ? finishTour : ()=>setStep(step+1)} style={({pressed})=>[tour.next,pressed && {opacity:.8}]}>
                  <Text style={[styles.emphasis,{color:'#fff'}]}>{last ? 'Get started' : 'Next'}</Text>
                  <Ionicons name="arrow-forward" size={19} color="#fff"/>
                </Pressable>
              </View>
            </View>
          </View>
        </ScrollView>
      </View>
    </SafeAreaView>
  </Modal>;
}
const tour=StyleSheet.create({
  frame:{...styles.frame,flex:1,paddingHorizontal:20,paddingTop:12},
  wide:{maxWidth:1040,paddingHorizontal:36,paddingTop:24},
  skip:{minHeight:44,justifyContent:'center'},
  center:{flexGrow:1,justifyContent:'center',paddingVertical:16},
  content:{gap:24},
  columns:{flexDirection:'row',alignItems:'center',gap:56,paddingBottom:32},
  photo:{width:'100%',borderRadius:26,backgroundColor:'#eee8d9'},
  panel:{marginHorizontal:14,marginTop:-54,marginBottom:6,padding:16,gap:12,backgroundColor:'#fff',borderRadius:20,
    borderWidth:1,borderColor:'#eeeae2',shadowColor:'#30291d',shadowOffset:{width:0,height:6},shadowRadius:12,shadowOpacity:.1,elevation:5},
  floating:{marginHorizontal:24,marginTop:-222,padding:20,minHeight:198,justifyContent:'center'},
  copy:{gap:10,paddingHorizontal:4},
  segment:{width:23,height:4,borderRadius:3,backgroundColor:'#dce3dd'},
  active:{backgroundColor:'#235846'},
  step:{...styles.muted,fontSize:13},
  title:{fontFamily:boldFont,fontSize:28,lineHeight:35,letterSpacing:-.9,color:'#173d35'},
  large:{fontSize:40,lineHeight:48,letterSpacing:-1.4},
  body:{...styles.text,color:'#525e55',lineHeight:24},
  nav:{...styles.row,marginTop:12},
  next:{...styles.row,flex:1,minHeight:52,justifyContent:'center',borderRadius:30,backgroundColor:'#173d35'},
  credit:{...styles.row,justifyContent:'center',minHeight:44,gap:5},
});
