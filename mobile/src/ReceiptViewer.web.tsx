import {createElement,useState} from 'react';
import {ReceiptLoading} from './LoadingSkeleton';

export function ReceiptViewer({source}:{source:{uri:string}|{html:string};onDownload:()=>void}) {
  const [loaded,setLoaded]=useState('');
  const content='uri' in source ? source.uri : source.html;
  const frame='uri' in source ? {src:source.uri} : {srcDoc:source.html,sandbox:'allow-scripts allow-modals'};
  return <>{createElement('iframe',{...frame,onLoad:()=>setLoaded(content),title:'Monthly receipt',
    style:{width:'100%',height:'100%',border:0,backgroundColor:'#f4f5f2'}})}{loaded!==content && <ReceiptLoading/>}</>;
}
