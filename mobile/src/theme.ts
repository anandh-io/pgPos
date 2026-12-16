import {StyleSheet,type ViewStyle} from 'react-native';

export const c = {paper:'#fffdfa',white:'#fffdf8',ink:'#212820',muted:'#5d665a',line:'#e8e1d4',green:'#181817',pale:'#f2f0ed',orange:'#f7e7c9',red:'#9b322c'};
export const balanceColor = (balance:number) => balance > 0 ? c.red : balance < 0 ? '#216044' : c.ink;
export const bodyFont = 'Manrope_500Medium';
export const boldFont = 'Manrope_800ExtraBold';

export const layout={maxWidth:500,gutter:24,tabClearance:112};
const frame={width:'100%',maxWidth:layout.maxWidth,alignSelf:'center'} satisfies ViewStyle;
const typeSize={label:15,body:16,value:17,heading:19,title:20,brand:23,count:33};

const spread={flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:12} satisfies ViewStyle;

export const mealPhotoHeight=(width:number,height:number)=>Math.round(Math.min(width-48,Math.max(184,height*0.29),274));
export const styles = StyleSheet.create({
  frame,
  residentSection:{gap:14,paddingVertical:8},
  residentOverview:{paddingVertical:18,paddingHorizontal:20,gap:14},
  peopleRow:{flexDirection:'row',alignItems:'center',padding:10,gap:14},
  rentRow:{paddingVertical:6,borderBottomColor:c.line,borderBottomWidth:1},
  roomRow:{flexDirection:'row',alignItems:'center',gap:10,minHeight:48,paddingVertical:8,borderBottomWidth:1,borderBottomColor:'#eee'},
  menuDayCard:{padding:0,overflow:'hidden',gap:0},
  menuDayBody:{padding:20,gap:10},
  mealDeckCard:{padding:0,gap:0,borderRadius:30,overflow:'hidden'},
  mealDeckBody:{paddingHorizontal:16,paddingVertical:11,gap:6},
  weeklyMealRow:{flexDirection:'row',alignItems:'center',gap:14,paddingVertical:10,borderTopWidth:1,borderTopColor:c.line},
  phonePanel:{backgroundColor:'#edf4f0',paddingHorizontal:14,paddingVertical:10,borderRadius:12,gap:3},
  monthControl:spread,
  foodPhoto:{width:'100%',height:156,borderRadius:14},
  foodThumbnail:{width:56,height:56,borderRadius:12,overflow:'hidden',backgroundColor:c.pale},
  mealDayImage:{width:'100%',height:145},
  personPhoto:{width:64,height:72,borderRadius:14},
  paymentHistory:{gap:16},


  receiptWebView:{flex:1,width:'100%',backgroundColor:'#f4f5f2'},
  gutters:{paddingHorizontal:layout.gutter},
  fill:{flex:1},
  mealSheetOverlay:{flex:1,justifyContent:'flex-end',alignItems:'center',backgroundColor:'transparent'},
  mealSheet:{width:'100%',maxWidth:layout.maxWidth,maxHeight:'85%',backgroundColor:c.white,borderWidth:1,borderColor:c.line,borderTopLeftRadius:24,borderTopRightRadius:24,padding:16,gap:12},
  mealChoiceRow:{...spread,minHeight:54,paddingHorizontal:12,paddingVertical:10,borderRadius:10},
  mealChoiceActive:{backgroundColor:'#e8f1eb'},
  mealChoiceMark:{width:20,alignItems:'center'},
  mealChoiceCount:{fontVariant:['tabular-nums'],textAlign:'right',flexShrink:1},

  calendarPanel:{padding:12,gap:6},
  calendarWeek:{flexDirection:'row'},
  calendarWeekday:{flex:1,textAlign:'center'},
  calendarDay:{flex:1,minHeight:44,borderRadius:12,alignItems:'center',justifyContent:'center',borderWidth:1,borderColor:'transparent'},
  calendarToday:{borderColor:'#739789'},
  calendarSelected:{backgroundColor:'#20483d',borderColor:'#20483d'},
  fieldGroup:{gap:6},
  detailRow:{gap:3,paddingTop:10,borderTopWidth:1,borderTopColor:c.line},
  wrapSpread:{...spread,flexWrap:'wrap'},
  welcome:{color:c.muted,fontFamily:bodyFont,fontSize:typeSize.body,lineHeight:22},
  businessTitle:{color:'#20483d',fontFamily:boldFont,fontSize:typeSize.brand,lineHeight:30},
  businessSubtitle:{color:c.muted,fontFamily:bodyFont,fontSize:typeSize.label,lineHeight:20,marginTop:2},
  page:{flex:1,backgroundColor:c.paper},
  content:{...frame,paddingHorizontal:layout.gutter,paddingBottom:32,gap:18},
  top:{...frame,paddingHorizontal:layout.gutter,paddingBottom:16,flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:10},
  sectionHeader:{gap:4,paddingBottom:12},
  headerSide:{width:72,alignItems:'flex-start'},
  sectionBack:{alignItems:'center',justifyContent:'center',minHeight:44,flexDirection:'row',gap:8,backgroundColor:'transparent'},
  sectionBackText:{fontFamily:boldFont,fontSize:typeSize.label,color:'#205344'},
  sectionTitle:{fontSize:typeSize.title,lineHeight:26,textAlign:'center'},
  navigationBar:{paddingBottom:12,marginBottom:16,borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:c.line},
  backButton:{width:44,height:44,borderRadius:14,alignItems:'center',justifyContent:'center',backgroundColor:'#edf1ed'},
  navigationTitle:{color:c.ink,fontFamily:boldFont,fontSize:typeSize.title,lineHeight:27,letterSpacing:-0.45,textAlign:'left'},
  value:{color:c.ink,fontFamily:bodyFont,fontSize:typeSize.value,lineHeight:24},
  emphasis:{color:c.ink,fontFamily:boldFont,fontSize:typeSize.body,lineHeight:24},
  h2:{color:c.ink,fontFamily:boldFont,fontSize:typeSize.heading,lineHeight:25},
  text:{color:c.ink,fontFamily:bodyFont,fontSize:typeSize.body,lineHeight:24},
  muted:{color:c.muted,fontFamily:bodyFont,fontSize:typeSize.label,lineHeight:22},
  label:{color:c.ink,fontFamily:boldFont,fontSize:typeSize.label,lineHeight:22},
  card:{backgroundColor:'#fffefa',borderRadius:22,borderWidth:1,borderColor:'#e6e2d9',padding:20,gap:14,
    shadowColor:'#413a29',shadowOffset:{width:0,height:2},shadowRadius:6,shadowOpacity:0.055,elevation:1},
  headcountSection:{gap:4},
  headcountControls:{flexDirection:'row'},
  headcountArrow:{width:44,height:44,borderRadius:22,alignItems:'center',justifyContent:'center'},
  headcountCard:{backgroundColor:'#fff',borderRadius:18,paddingHorizontal:16,paddingTop:8,
    shadowColor:'#173d35',shadowOffset:{width:0,height:3},shadowOpacity:0.11,shadowRadius:9,elevation:3},
  headcountBody:{...spread,flexWrap:'wrap',paddingTop:4,paddingBottom:12},
  headcountNumbers:{flexDirection:'row',alignItems:'baseline',gap:5},
  headcountNumber:{color:'#20483d',fontFamily:boldFont,fontSize:34,lineHeight:39,fontVariant:['tabular-nums']},
  headcountTotal:{color:c.muted,fontFamily:bodyFont,fontSize:16,fontVariant:['tabular-nums']},
  headcountFooter:{...spread,gap:6,minHeight:50,paddingVertical:9,borderTopWidth:1,borderTopColor:c.line},
  serviceTime:{flexDirection:'row',alignItems:'center',gap:8,paddingTop:8,borderTopWidth:1,borderTopColor:c.line},
  nextMealCard:{backgroundColor:'#fff',borderLeftWidth:4,borderLeftColor:'#205344'},
  attendanceBadge:{color:'#205344',backgroundColor:'#e7f3eb',borderRadius:12,paddingHorizontal:12,paddingVertical:4,overflow:'hidden'},
  skippedBadge:{color:c.red,backgroundColor:'#f9e9e6'},
  row:{flexDirection:'row',alignItems:'center',gap:10},
  spread,
  wrap:{flexDirection:'row',flexWrap:'wrap',gap:8,alignItems:'center'},
  input:{borderColor:c.line,borderWidth:1,borderRadius:13,backgroundColor:c.white,color:c.ink,paddingHorizontal:13,paddingVertical:11,minHeight:48,fontFamily:bodyFont,fontSize:typeSize.body},
  button:{maxWidth:'100%',minHeight:46,paddingHorizontal:16,paddingVertical:10,borderRadius:24,alignItems:'center',justifyContent:'center',flexDirection:'row',gap:7},
  icon:{width:46,height:46,borderRadius:23,borderColor:c.line,borderWidth:1,backgroundColor:c.white,justifyContent:'center',alignItems:'center'},
  divider:{height:1,backgroundColor:c.line},
});
