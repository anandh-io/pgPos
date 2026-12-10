import {createElement} from 'react';

export function ReceiptViewer({uri}:{uri:string;onDownload:()=>void}) {
  return createElement('iframe',{src:uri,title:'Monthly receipt',style:{width:'100%',height:'100%',border:0,backgroundColor:'#f4f5f2'}});
}
