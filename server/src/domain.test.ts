import assert from 'node:assert/strict';
import test from 'node:test';
import {resolveMenu,summarize,type Bill,type Menu} from './domain.js';

test('billing month and receipt date are independent, with independent monthly balances',()=>{
  const base = {_id:'1',residentId:'a',floor:'2',room:'203',rent:850000,electricity:0};
  const jan:Bill = {...base,month:'2026-01',entries:[{id:'a',kind:'payment',amount:900000,date:'2026-02-01'}]};
  const feb:Bill = {...base,_id:'2',month:'2026-02',entries:[]};
  const march:Bill = {...base,_id:'3',month:'2026-03',entries:[]};
  const rows = summarize([march,jan,feb]);
  assert.deepEqual(rows.map(b=>[b.opening,b.collected,b.balance]),[[0,900000,-50000],[0,0,850000],[0,0,850000]]);
});
test('weekly versions resolve by effective date and override only selected meals',()=>{
  const week = (tag:string) => Array.from({length:7},(_,day):Menu=>({breakfast:tag+' '+day,lunch:'Rice',dinner:'Dosa'}));
  const versions = [{effective:'2026-01-05',week:week('Earlier')},{effective:'2026-01-12',week:week('Later')}];
  assert.deepEqual(resolveMenu('2026-01-11',versions,{dinner:null}),{breakfast:'Earlier 6',lunch:'Rice',dinner:null});
  assert.deepEqual(resolveMenu('2026-01-12',versions),{breakfast:'Later 0',lunch:'Rice',dinner:'Dosa'});
});
