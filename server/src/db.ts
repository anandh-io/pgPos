import 'dotenv/config';
import {randomUUID} from 'node:crypto';
import {defaults,placeholderPhone} from './property.js';
import {prepareLocalMongo} from './localMongo.js';
import {MongoClient,type Collection,type Document} from 'mongodb';
import type {Bill, Menu, Receipt, Resident} from './domain.js';

export async function connect() {
  const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017';
  if (process.env.RENDER || process.env.VERCEL) {
    if (!process.env.MONGODB_URI || !process.env.MONGODB_DB) {
      throw new Error('Set MONGODB_URI and MONGODB_DB in the hosting environment.');
    }
  } else {
    await prepareLocalMongo(uri);
  }
  const client = await new MongoClient(uri).connect();
  // Reuse existing local installations when no database was explicitly configured.
  if(!process.env.MONGODB_DB && /^mongodb:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/.test(uri)) {
    const legacy=client.db('annapurana_local');
    if(await legacy.listCollections({name:'settings'},{nameOnly:true}).hasNext()) process.env.MONGODB_DB=legacy.databaseName;
  }
  return openWorkspace(client);
}
export async function openWorkspace(client:MongoClient,workspace='',businessName=defaults.name) {
  const db = client.db(process.env.MONGODB_DB || 'pgpos_local');
  function collection<T extends Document>(name:string):Collection<T> {
    return db.collection<T>(workspace ? 'pg_'+workspace+'_'+name : name);
  }
  const accounts=db.collection<{_id:string;ownerName:string;businessName:string;address1?:string;address2?:string;city?:string;state?:string;username?:string;phoneNumber?:string;profileImage?:string;passwordHash:string;workspace:string}>('ownerAccounts');
  type FieldName={_id:string;name:string;updatedAt:Date};
  const fieldNames=collection<FieldName>('residentFieldNames');
  const sharedFieldNames=db.collection<FieldName>('sharedResidentFieldNames');
  const residents = collection<Resident>('residents');
  const rooms = collection<{_id:string;floor:string;room:string;defaultRent:number;ac?:boolean;deleted?:boolean}>('rooms');
  // Keep the most recent resident's rate as the initial default for legacy rooms.
  const legacy = await residents.aggregate<{floor:string;room:string;defaultRent:number}>([
    {$sort:{moveIn:-1,_id:1}},
    {$group:{_id:{floor:'$floor',room:'$room'},defaultRent:{$first:'$defaultRent'}}},
    {$project:{_id:0,floor:'$_id.floor',room:'$_id.room',defaultRent:1}},
  ]).toArray();
  if (legacy.length) await rooms.bulkWrite(legacy.map(row=>({updateOne:{
    filter:{_id:JSON.stringify([row.floor,row.room])},update:{$setOnInsert:row},upsert:true,
  }})));
  const settings = collection<typeof defaults & {_id:string}>('settings');
  const floorNumbers = (await rooms.distinct('floor',{deleted:{$ne:true}})).map(Number).filter(n=>Number.isInteger(n) && n<=999);
  await settings.updateOne({_id:'property'},{$setOnInsert:{...defaults,name:businessName,floors:Math.max(1,...floorNumbers)}},{upsert:true});
  const bills = collection<Bill>('bills');
  const owners = collection<{_id:string; password:string;username?:string;ownerName?:string;businessName?:string;address1?:string;address2?:string;city?:string;state?:string;phoneNumber?:string;profileImage?:string;passwordHash?:string}>('owners');
  const previousContact=(await settings.findOne({_id:'property'},{projection:{contact:1}}))?.contact;
  const missingPhone={phoneNumber:{$exists:false}} as const;
  const initialPhone={$set:{phoneNumber:previousContact || placeholderPhone}};
  if (workspace) await accounts.updateOne({workspace,...missingPhone},initialPhone);
  else await owners.updateOne({_id:'owner',...missingPhone},initialPhone);
  const counters = collection<{_id:string;value:number}>('counters');
  const receipts = db.collection<Receipt>('receiptShares');
  const firstLogins=collection<{_id:string;at:Date}>('firstLogins');
  const sessions = db.collection<{_id:string; expires?:Date;account?:string;residentId?:string;generation?:string}>('sessions');
  const foods = collection<{_id:string;text:string;photoId:string}>('foods');
  const mealPhotos = collection<{_id:string;image:string}>('mealPhotos');
  type MealDetails = Partial<Record<keyof Menu,{type?:string;photoId?:string;foodId?:string}>>;
  const dailyMenus = collection<{_id:string;meals:Menu;details:MealDetails;override:Partial<Menu>;types:Partial<Record<keyof Menu,string>>}>('dailyMenus');
  const menus = collection<{_id:string; week:Menu[];details?:MealDetails[]}>('menus');
  const overrides = collection<{_id:string; meals:Partial<Menu>; details?:MealDetails; types?:Partial<Record<keyof Menu,string>>}>('overrides');
  const residentAccess = collection<{_id:string;digest:string;generation:string}>("residentAccess");
  const absences = collection<{_id:string;residentId:string;day:string;meals:string[];reasons?:Partial<Record<keyof Menu,string>>;resident?:Pick<Resident,'name'|'floor'|'room'|'residentCode'>}>("mealAbsences");
  await Promise.all([
    residents.createIndex({residentCode:1},{unique:true,sparse:true}),
    accounts.createIndex({username:1},{unique:true,sparse:true}),
    residents.createIndex({name:1,_id:1}),
    absences.createIndex({day:1}),
    absences.createIndex({residentId:1,day:-1}),
    bills.createIndex({residentId:1,month:1}, {unique:true}),
    bills.createIndex({month:1,floor:1,room:1}),
    sessions.createIndex({expires:1},{expireAfterSeconds:0}),
    receipts.createIndex({workspace:1,residentId:1,month:1},{unique:true}),
  ]);
  return {client,firstLogins,accounts,fieldNames,sharedFieldNames,dailyMenus,foods,mealPhotos,settings,counters,receipts,rooms,residents,bills,owners,sessions,menus,overrides,absences,residentAccess};
}

export async function migrateLegacyPayments(bills:Collection<Bill>) {
  let migratedCount=0;
  for await (const bill of bills.find({$or:[{'entries.kind':'paidEdit'},{paid:{$gt:0}},{paymentMode:{$exists:true}}]} as never)) {
    const raw=bill as Bill & {paid?:number;paymentDate?:string;paymentMode?:string};
    const entries=[...(raw.entries ?? [])];
    const previousCollected=entries.reduce((total,entry)=>total+(entry.kind==='payment'?entry.amount:entry.kind==='reversal'?-entry.amount:entry.kind==='paidEdit'?entry.amount:0),0);
    const migrated=entries.map(entry=>{
      if(entry.kind!=='paidEdit')return entry;
      if(entry.amount>=0)return {...entry,kind:'payment' as const,method:entry.method ?? raw.paymentMode ?? 'Other',note:undefined};
      return {...entry,kind:'reversal' as const,amount:Math.abs(entry.amount),method:entry.method ?? raw.paymentMode ?? 'Other',note:undefined};
    });
    if(typeof raw.paid==='number' && Number.isFinite(raw.paid) && raw.paid!==previousCollected){
      const difference=raw.paid-previousCollected;
      const validDate=(value?:string)=>value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : undefined;
      const date=validDate(raw.paymentDate) ?? [...migrated].reverse().find(entry=>validDate(entry.date))?.date ?? `${raw.month}-01`;
      migrated.push({id:randomUUID(),kind:difference>0?'payment':'reversal',amount:Math.abs(difference),date,method:raw.paymentMode ?? 'Other',recordedAt:new Date().toISOString(),note:'Migrated from existing monthly paid amount'});
    }
    await bills.updateOne({_id:raw._id},{$set:{entries:migrated},$unset:{paid:'',paymentDate:'',paymentMode:''}} as never);
    migratedCount++;
  }
  return migratedCount;
}
