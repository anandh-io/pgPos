import {useCallback} from 'react';
import {Platform,Text,View} from 'react-native';
import {useLocalSearchParams} from 'expo-router';
import * as Print from 'expo-print';
import {ReceiptViewer} from '../src/ReceiptViewer';
import {apiUrl} from '../src/api';
import {SaveState,Screen,layout,styles,useSave} from '../src/ui';

export default function ReceiptPreview() {
  const {id}=useLocalSearchParams<{id:string}>();
  const download=useSave();
  const uri=Platform.OS==='web' ? '/api/receipt/'+id : apiUrl+'/receipt/'+id;
  const savePdf=useCallback(()=>void download.run(async()=>{
    const response=await fetch(uri);
    if(!response.ok) throw new Error('Could not load the receipt template.');
    const html=await response.text();
    await Print.printAsync({html});
  },'PDF ready'),[download.run,uri]);
  return <Screen title="Receipt" back scrollable={false}>
    <View style={[styles.receiptWebView,{maxWidth:layout.maxWidth,alignSelf:'center'}]}>
      <ReceiptViewer uri={uri} onDownload={savePdf}/>
    </View>
    {!!download.error && <View style={[styles.gutters,{paddingVertical:8}]}><Text accessibilityRole="alert" style={styles.muted}>{download.error}</Text></View>}
    <SaveState {...download}/>
  </Screen>;
}
