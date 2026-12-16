import {ReceiptLoading} from './LoadingSkeleton';
import {WebView} from 'react-native-webview';
import type {WebViewMessageEvent} from 'react-native-webview';
import {styles} from './theme';

export function ReceiptViewer({source,onDownload}:{source:{uri:string}|{html:string};onDownload:()=>void}) {
  function handleMessage(event:WebViewMessageEvent) {
    if(event.nativeEvent.data==='download-receipt') onDownload();
  }
  return <WebView
    source={source}
    originWhitelist={['*']}
    javaScriptEnabled
    domStorageEnabled
    scrollEnabled
    nestedScrollEnabled
    scalesPageToFit={false}
    setBuiltInZoomControls
    setDisplayZoomControls={false}
    onMessage={handleMessage}
    style={styles.receiptWebView}
    androidLayerType="hardware"
    renderLoading={()=> <ReceiptLoading/>}
    startInLoadingState
  />;
}
