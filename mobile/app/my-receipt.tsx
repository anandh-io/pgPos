import {View} from 'react-native';
import {useLocalSearchParams} from 'expo-router';
import * as Print from 'expo-print';
import {useResource} from '../src/api';
import {ReceiptViewer} from '../src/ReceiptViewer';
import {SaveState,Screen,Status,styles,useSave} from '../src/ui';

export default function ResidentReceipt() {
  const {month}=useLocalSearchParams<{month:string}>();
  const result=useResource<{html:string;statement:boolean}>('/me/receipt?month='+encodeURIComponent(month));
  const download=useSave();
  const document=result.data;
  return <Screen title={document?.statement ? 'Statement' : 'Receipt'} back scrollable={false}>
    <View style={[styles.frame,styles.receiptWebView]}>
      <Status {...result}/>
      {document && <ReceiptViewer source={{html:document.html}}
        onDownload={()=>void download.run(()=>Print.printAsync({html:document.html}),'')}/>}
    </View>
    <SaveState {...download}/>
  </Screen>;
}
