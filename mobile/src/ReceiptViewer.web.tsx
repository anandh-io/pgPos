import {createElement,useState} from 'react';
import {ReceiptLoading} from './LoadingSkeleton';

export function ReceiptViewer({uri}:{uri:string;onDownload:()=>void}) {
  const [loaded,setLoaded]=useState('');
  return <>{createElement('iframe',{src:uri,onLoad:()=>setLoaded(uri),title:'Monthly receipt',style:{width:'100%',height:'100%',border:0,backgroundColor:'#f4f5f2'}})}{loaded!==uri && <ReceiptLoading/>}</>;
}
