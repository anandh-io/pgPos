import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import express, {type Request, type Response, type NextFunction} from 'express';
import {randomBytes, randomUUID} from 'node:crypto';
import {MongoServerError,type ClientSession, type Filter} from 'mongodb';
import {z, ZodError} from 'zod';
import {AsyncLocalStorage} from 'node:async_hooks';
import {connect,migrateLegacyPayments,openWorkspace} from './db.js';
import {passwordHash,tokenHash, verifyPassword} from './auth.js';
import {advanceSummary, eligible, monthNow, resolveMenu, summarize, today, type Menu, type Bill, type Entry, type Receipt, type Resident} from './domain.js';
import {loginPhone,pin,date, label, menu, money, month, note, pagination, photo, profile, reason} from './validation.js';

import {property} from './property.js';

const root = await connect();
const context=new AsyncLocalStorage<typeof root>();
const db=new Proxy(root,{get(target,key:keyof typeof root){return (context.getStore() ?? target)[key];}});
const workspaces=new Map<string,Promise<typeof root>>();
function workspaceFor(account:{workspace:string;businessName:string}) {
  let ready=workspaces.get(account.workspace);
  if(!ready) {
    ready=openWorkspace(root.client,account.workspace,account.businessName).catch(error=>{workspaces.delete(account.workspace);throw error;});
    workspaces.set(account.workspace,ready);
  }
  return ready;
}
async function nextResidentCode(session:ClientSession) {
  const counter = await db.counters.findOneAndUpdate({_id:'residentCode'},{$inc:{value:1}},{session,upsert:true,returnDocument:'after'});
  return 'PG'+String(counter!.value).padStart(3,'0');
}
async function assignMissingCode(id:string,session:ClientSession) {
  const filter = {_id:id,residentCode:{$exists:false}};
  if (await db.residents.findOne(filter,{session,projection:{_id:1}})) {
    await db.residents.updateOne(filter,{$set:{residentCode:await nextResidentCode(session)}},{session});
  }
}
for await (const resident of db.residents.find({residentCode:{$exists:false}},{projection:{_id:1}}).sort({moveIn:1,_id:1})) {
  await db.client.withSession(session=>session.withTransaction(()=>assignMissingCode(resident._id,session)));
}
const app = express();
if (process.env.RENDER) app.set('trust proxy', 1);
const pageSize = 20;
app.disable('x-powered-by');
app.use(express.json({limit:'2mb'}));
app.use((_req,res,next) => {res.set('Cache-Control','no-store'); next();});
class Problem extends Error {
  constructor(public status:number, message:string) {super(message);}
}
function required<T>(value:T|null|undefined, message:string):T {
  if (value == null) throw new Problem(404,message);
  return value;
}
const loginAttempts = new Map<string,{count:number; until:number}>();
app.get('/health', (_req,res) => res.json({ok:true}));
const escapeHtml=(value:unknown)=>String(value ?? '').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]!));
const receiptMoney=(paise:number)=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:paise%100?2:0}).format(paise/100);
type ReceiptDocument = Pick<Receipt,'business'|'resident'|'bill'|'month'|'issuedAt'> & {invoiceNumber?:string};
function receiptHtml(receipt:ReceiptDocument) {
  const {business,resident,bill}=receipt;
  const addressLine=[business.address1,business.address2].filter(Boolean).map(escapeHtml).join(' · ');
  const cityLine=[business.city,business.state].filter(Boolean).map(escapeHtml).join(', ');
  const chargeItems:[string,number][]=[['Rent',bill.rent],['Electricity',bill.electricity],...bill.customCharges.map(charge=>[charge.title,charge.amount] as [string,number])];
  const adjustment=bill.payable-chargeItems.reduce((sum,[,value])=>sum+value,0);
  if(adjustment) chargeItems.push(['Adjustments',adjustment]);
  const balanceEdit=bill.balance-(bill.payable-bill.collected-bill.advanceApplied);
  const charges=chargeItems.map(([title,amount])=>`<tr><td>${escapeHtml(title)}</td><td class="money">${escapeHtml(receiptMoney(amount))}</td></tr>`).join('');
  const dateLabel=(date:string)=>new Intl.DateTimeFormat('en-IN',{dateStyle:'medium',timeZone:'UTC'}).format(new Date(date+'T00:00:00Z'));
  const payments=bill.entries.map(entry=>`<tr><td>${escapeHtml(dateLabel(entry.date))}</td><td>${escapeHtml(entry.method ?? (entry.kind==='reversal'?'Reversed':'Recorded'))}</td><td class="money">${entry.kind==='reversal'?'−':''}${escapeHtml(receiptMoney(entry.amount))}</td></tr>`).join('');
  const hasPayment=bill.collected>0;
  const monthTitle=new Intl.DateTimeFormat('en-IN',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(receipt.month+'-01T00:00:00Z'));
  const issuedDate=new Intl.DateTimeFormat('en-IN',{dateStyle:'medium',timeZone:'Asia/Kolkata'}).format(new Date(receipt.issuedAt));
  const title=hasPayment?'RENT RECEIPT':'RENT STATEMENT';
  const acknowledgement=hasPayment
    ? `Received with thanks from <strong>${escapeHtml(resident.name)}</strong> for <strong>${escapeHtml(monthTitle)}</strong>. Total received: <strong>${escapeHtml(receiptMoney(bill.collected))}</strong>.`
    : `Monthly rent statement for <strong>${escapeHtml(resident.name)}</strong> for <strong>${escapeHtml(monthTitle)}</strong>.`;
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="application-name" content="PgPos"><meta name="author" content="Innosify"><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=4,user-scalable=yes"><title>${escapeHtml(business.businessName)} · ${escapeHtml(receipt.invoiceNumber ?? monthTitle)}</title>
    <style>
      *{box-sizing:border-box}
      body{margin:0;background:#fff;color:#222;font:15px/1.5 Arial,Helvetica,sans-serif}
      .actions{max-width:780px;margin:0 auto;padding:12px 24px;text-align:left}
      .actions button{border:0;border-radius:6px;background:#222;color:#fff;font-size:14px;font-weight:600;padding:9px 15px}
      .page{max-width:780px;margin:0 auto;padding:32px 40px}
      .receipt{padding:0}
      header{display:flex;justify-content:space-between;align-items:flex-start;gap:28px;margin-bottom:30px}
      .business-name{font-size:21px;line-height:1.3;font-weight:700;margin:0 0 5px}
      .business-details{color:#444;font-size:14px;margin:1px 0}
      .receipt-title{text-align:right;white-space:nowrap}
      .receipt-title h2{font-size:18px;margin:0 0 5px;letter-spacing:.02em}
      .period{font-size:14px;color:#444}
      .document-meta{font-size:13px;color:#444;margin-top:5px}
      .acknowledgement{margin:0 0 24px;font-size:15px}
      h3{font-size:14px;font-weight:700;margin:22px 0 7px}
      table{width:100%;border-collapse:collapse}
      th{font-size:12px;font-weight:600;color:#444;text-align:left;padding:7px 4px;border-bottom:1px solid #aaa}
      td{font-size:14px;padding:8px 4px}
      .money{text-align:right;white-space:nowrap;font-size:15px;font-weight:600;font-variant-numeric:tabular-nums}
      .total{display:flex;justify-content:space-between;gap:16px;padding:10px 4px;border-top:1px solid #aaa;font-weight:700}
      .total strong{font-size:16px;font-variant-numeric:tabular-nums;white-space:nowrap}
      .summary{width:330px;margin:16px 0 0 auto}
      .summary-row{display:flex;justify-content:space-between;gap:16px;padding:4px 0;font-size:14px}
      .summary-row strong{font-size:14px;font-variant-numeric:tabular-nums;white-space:nowrap}
      .summary-balance{margin-top:5px;padding-top:8px;border-top:1px solid #aaa;font-weight:700}
      .credit{color:#216044}.due{color:#a73530}
      .signatures{display:grid;grid-template-columns:1fr 1fr;gap:72px;margin-top:28px}
      .signature{padding-top:48px}
      .signature-line{height:1px;background:#555}
      .signature-label{font-size:13px;color:#444;margin:7px 0 0}
      footer{margin-top:24px;font-size:12px;color:#555}
      @media screen and (max-width:560px){
        .page,.actions{padding:14px 18px}
        header{flex-wrap:wrap;gap:14px;margin-bottom:18px}
        .receipt-title{text-align:left;white-space:normal}
        .business,td{overflow-wrap:anywhere}
        .summary{width:100%}.signatures{gap:24px}
        .money{font-size:14px}
      }
      @media print{body{background:#fff}.actions{display:none}.page{margin:0;padding:0}.receipt{padding:0}}
    </style></head><body>
      <div class="actions"><button onclick="downloadReceipt()">Download PDF</button></div>
      <main class="page"><article class="receipt">
        <header><div class="business">
          <h1 class="business-name">${escapeHtml(business.businessName)}</h1>
          ${addressLine?`<p class="business-details">${addressLine}</p>`:''}
          ${cityLine?`<p class="business-details">${cityLine}</p>`:''}
          ${business.phoneNumber?`<p class="business-details">${escapeHtml(business.phoneNumber)}</p>`:''}
        </div><div class="receipt-title"><h2>${title}</h2><div class="period">${escapeHtml(monthTitle)}</div>${receipt.invoiceNumber ? `<div class="document-meta">Receipt no. ${escapeHtml(receipt.invoiceNumber)}</div>` : ''}<div class="document-meta">Date: ${escapeHtml(issuedDate)}</div></div></header>
        <p class="acknowledgement">${acknowledgement}</p>
        <p class="document-meta">Resident ID: ${escapeHtml(resident.residentCode ?? '')} · Room ${escapeHtml(resident.room)} · Floor ${escapeHtml(resident.floor)} · ${escapeHtml(resident.phone)}</p>
        <h3>Monthly charges</h3><table><thead><tr><th>Description</th><th class="money">Amount</th></tr></thead><tbody>${charges}</tbody></table>
        <div class="total"><span>Total payable</span><strong>${escapeHtml(receiptMoney(bill.payable))}</strong></div>
        <h3>Payments received</h3><table><thead><tr><th>Date</th><th>Method</th><th class="money">Amount</th></tr></thead><tbody>${payments||'<tr><td colspan="3">No payments recorded for this month.</td></tr>'}</tbody></table>
        <section class="summary"><div class="summary-row"><span>Total received</span><strong>${escapeHtml(receiptMoney(bill.collected))}</strong></div>
          ${bill.advanceApplied?`<div class="summary-row"><span>Advance applied</span><strong>${escapeHtml(receiptMoney(bill.advanceApplied))}</strong></div>`:''}
          ${balanceEdit?`<div class="summary-row"><span>Balance adjustment</span><strong>${escapeHtml(receiptMoney(balanceEdit))}</strong></div>`:''}
          <div class="summary-row summary-balance"><span>${bill.balance<0?'Credit balance':bill.balance>0?'Balance due':'Status'}</span><strong class="${bill.balance<0?'credit':bill.balance>0?'due':''}">${bill.balance===0?escapeHtml(bill.status):escapeHtml(receiptMoney(Math.abs(bill.balance)))}</strong></div></section>
        <section class="signatures"><div class="signature"><div class="signature-line"></div><p class="signature-label">Resident signature</p></div><div class="signature"><div class="signature-line"></div><p class="signature-label">Owner / authorised signatory</p></div></section>
        <footer>${escapeHtml(business.businessName)} · ${escapeHtml(monthTitle)}</footer>
      </article></main><script>function downloadReceipt(){if(window.ReactNativeWebView){window.ReactNativeWebView.postMessage('download-receipt');return;}window.print();}</script>
    </body></html>`;
}
app.get(['/receipt/:id','/api/receipt/:id'],async(req,res)=>{
  const receipt=required(await root.receipts.findOne({_id:req.params.id}),'Receipt unavailable.');
  res.type('html').send(receiptHtml(receipt));
});
type Login = {_id:string;phone:string;account?:string;residentId?:string;moveOut?:string};
const logins=root.client.db(root.accounts.dbName).collection<Login>('phoneLogins');
await logins.createIndex({phone:1});
const activePhone=(phone:string)=>({phone,moveOut:{$not:{$lte:today()}}});
async function setLogin(session:ClientSession,account?:string,person?:Resident,ownerPhone?:string,backfill=false) {
  const _id=JSON.stringify([account,person?._id]);
  const parsed=loginPhone.safeParse(person?.phone ?? ownerPhone);
  if(!parsed.success || (person?.moveOut && person.moveOut<=today())) {
    await logins.deleteOne({_id},{session});
    return;
  }
  const phone=parsed.data;
  // Existing profiles may share a number from before phone sign-in.
  // Only a new claim or reactivation needs to reserve the number.
  const existing=!backfill && await logins.findOne({_id,...activePhone(phone)},{session});
  if(existing && existing.moveOut===person?.moveOut) return;
  if(!backfill && !existing) {
    // Serialize concurrent claims across collections and property workspaces.
    await root.counters.updateOne({_id:'phone:'+phone},{$inc:{value:1}},{upsert:true,session});
    if(await logins.findOne({...activePhone(phone),_id:{$ne:_id}},{session}))
      throw new Problem(409,'That phone number is already in use.');
  }
  await logins.replaceOne({_id},{phone,...(account && {account}),...(person && {residentId:person._id,...(person.moveOut && {moveOut:person.moveOut})})},{session,upsert:true});
}
async function indexWorkspace(data:typeof root,account?:string) {
  await root.client.withSession(session=>session.withTransaction(async()=>{
    const owner=account ? await root.accounts.findOne({_id:account},{session}) : await root.owners.findOne({_id:'owner'},{session});
    await setLogin(session,account,undefined,owner?.phoneNumber,true);
    const marker='phoneIndex:'+JSON.stringify(account ?? null);
    if(await root.counters.findOne({_id:marker},{session})) return;
    for await(const person of data.residents.find({},{session,projection:{phone:1,moveOut:1}}))
      await setLogin(session,account,person,undefined,true);
    await root.counters.insertOne({_id:marker,value:1},{session});
  }));
}
// Older owner records used a BSON Int32 PIN. Convert once before serving requests.
for (const collection of [root.owners, root.accounts]) {
  const records = root.client.db(collection.dbName).collection<{_id:string;password?:number|string;passwordHash?:string;username?:string}>(collection.collectionName);
  for await (const row of records.find({password:{$type:'int'},passwordHash:{$exists:false}},
    {projection:{password:1}})) {
    const value=row.password;
    if(typeof value!=='number' || value<0 || value>9999) continue;
    await records.updateOne({_id:row._id,password:value,passwordHash:{$exists:false}},
      {$set:{passwordHash:passwordHash(String(value).padStart(4,'0'))},$unset:{password:'',username:''}});
  }
  await records.updateMany({username:{$exists:true}},{$unset:{username:''}});
  await records.updateMany({passwordHash:{$type:'string'},password:''},{$unset:{password:''}});
}
await indexWorkspace(root);
for await(const account of root.accounts.find({},{projection:{profileImage:0,passwordHash:0}}))
  if(await root.counters.findOne({_id:'phoneIndex:'+JSON.stringify(account._id)})) {
    await root.client.withSession(session=>session.withTransaction(()=>setLogin(session,account._id,undefined,account.phoneNumber,true)));
  } else await indexWorkspace(await workspaceFor(account),account._id);

app.post('/owners/register',async (req,res)=>{
  const {phoneNumber,password,...details}=z.object({ownerName:label,businessName:label,phoneNumber:loginPhone,password:pin}).parse(req.body);
  const _id=randomUUID();
  const hash=passwordHash(password);
  await root.client.withSession(session=>session.withTransaction(async()=>{
    await setLogin(session,_id,undefined,phoneNumber);
    await root.accounts.insertOne({_id,phoneNumber,...details,passwordHash:hash,workspace:randomUUID().replaceAll('-','')},{session});
  }));
  res.status(201).json({phoneNumber});
});
app.post('/login', async (req,res) => {
  const body = z.object({phoneNumber:loginPhone,password:pin}).parse(req.body);
  const key = req.ip ?? 'local';
  const phoneKey='phone:'+body.phoneNumber;
  const now = Date.now();
  for (const [address, attempt] of loginAttempts) if (attempt.until <= now) loginAttempts.delete(address);
  for(const bucket of [key,phoneKey]) {
    const attempt = loginAttempts.get(bucket) ?? {count:0,until:now + 60_000};
    if (attempt.count >= 10) throw new Problem(429,'Too many sign-in attempts. Try again in a minute.');
    attempt.count++;
    loginAttempts.set(bucket,attempt);
  }
  const matches=await logins.find(activePhone(body.phoneNumber)).limit(3).toArray();
  const denied=new Problem(401,'Check your phone number and PIN.');
  const [login,other]=matches;
  // Legacy owners and residents can share a phone within one property.
  // Never choose between properties, duplicate roles or identical credentials.
  if(!login || matches.length>2 || (other && (login.account!==other.account ||
    Boolean(login.residentId)===Boolean(other.residentId)))) throw denied;
  const account=login.account ? await root.accounts.findOne({_id:login.account},{projection:{profileImage:0}}) : null;
  if(login.account && !account) throw denied;
  const data=account ? await workspaceFor(account) : root;
  const owner=matches.some(row=>!row.residentId) ? account ?? await root.owners.findOne({_id:'owner'}) : null;
  const ownerLogin=Boolean(owner?.passwordHash && loginPhone.safeParse(owner.phoneNumber).data===body.phoneNumber && verifyPassword(body.password,owner.passwordHash));
  const residentId=matches.find(row=>row.residentId)?.residentId;
  const candidate=residentId ? await data.residents.findOne({_id:residentId,moveIn:{$lte:today()},moveOut:{$not:{$lte:today()}}},{projection:{phone:1,aadhaar:1,aadhaarLast4:1,pinHash:1}}) : null;
  const resident=candidate && loginPhone.safeParse(candidate.phone).data===body.phoneNumber &&
    (candidate.aadhaar ? candidate.aadhaar.slice(-4)===body.password :
      candidate.pinHash ? verifyPassword(body.password,candidate.pinHash) : candidate.aadhaarLast4===body.password)
    ? candidate : null;
  if(ownerLogin===Boolean(resident)) throw denied;
  if(ownerLogin) await migrateLegacyPayments(data.bills);
  loginAttempts.delete(phoneKey);
  const ipAttempts=loginAttempts.get(key);
  if(ipAttempts) ipAttempts.count--;
  const token = randomBytes(32).toString('hex');
  const firstLogin=await root.client.withSession(session=>session.withTransaction(async()=>{
    const marker=await data.firstLogins.updateOne({_id:resident ? 'resident:'+resident._id : 'owner'},
      {$setOnInsert:{at:new Date(now)}},{upsert:true,session});
    await root.sessions.insertOne({_id:tokenHash(token),...(account ? {account:account._id} : {}),
      ...(resident ? {residentId:resident._id} : {expires:new Date(now + 30 * 86_400_000)})},{session});
    return marker.upsertedCount===1;
  }));
  res.json({token,role:resident ? 'resident' : 'owner',firstLogin});
});
app.use(async (req,res,next) => {
  const token = req.get('authorization')?.match(/^Bearer ([a-f0-9]{64})$/)?.[1];
  const session = token && await db.sessions.findOne({_id:tokenHash(token),$or:[{expires:{$gt:new Date()}},{residentId:{$exists:true},expires:{$exists:false}}]});
  if (!session) throw new Problem(401,'Sign in to continue.');
  res.locals.session = session._id;
  const account=session.account ? await root.accounts.findOne({_id:session.account},{projection:{profileImage:0,passwordHash:0}}) : null;
  if(session.account && !account) throw new Problem(401,'Sign in to continue.');
  res.locals.account=account?._id;
  return context.run(account ? await workspaceFor(account) : root,async()=>{
  if (session.residentId) {
    const active = await db.residents.findOne({_id:session.residentId,moveIn:{$lte:today()},moveOut:{$not:{$lte:today()}}},{projection:{_id:1}});
    const access = !session.generation || await db.residentAccess.findOne({_id:session.residentId,generation:session.generation},{projection:{_id:1}});
    if (!active || !access) throw new Problem(401,'Resident access has ended.');
    res.locals.residentId = session.residentId;
    const allowed = (req.path === '/meal-absences' && ['GET','POST'].includes(req.method))
      || (req.method === 'GET' && ['/property','/me/profile','/me/payments','/me/receipt','/me/weekly-menu'].includes(req.path))
      || (req.method === 'GET' && /^\/menu\/\d{4}-\d{2}-\d{2}$/.test(req.path))
      || (req.method === 'POST' && req.path === '/logout');
    if (!allowed) throw new Problem(403,'Owner access required.');
  }
  next();
  });
});
app.post('/logout', async (_req,res) => {await db.sessions.deleteOne({_id:res.locals.session}); res.json({ok:true});});
function publicProfile({photo,ledger,revision,pinHash,aadhaarLast4,...person}:Resident) {
  return {...person,hasPin:Boolean(person.aadhaar || pinHash || aadhaarLast4),hasPhoto:Boolean(photo)};
}
function page<T>(rows:T[], number:number) {
  return {items:rows.slice((number - 1) * pageSize,number * pageSize),count:rows.length,page:number,pages:Math.max(1,Math.ceil(rows.length/pageSize))};
}
function mutate<T>(id:string, perform:(resident:Resident, bills:Bill[], session:ClientSession)=>Promise<T>) {
  return db.client.withSession(session => session.withTransaction(async () => {
    const resident = required(await db.residents.findOneAndUpdate({_id:id},{$inc:{revision:1}},{session,returnDocument:'after'}),'Resident unavailable.');
    const bills = await db.bills.find({residentId:id},{session}).toArray();
    return perform(resident,bills,session);
  }));
}
app.get('/owner/profile',async (_req,res)=>{
  const accountId=res.locals.account;
  if(accountId) {
    const account=required(await root.accounts.findOne({_id:accountId},{projection:{ownerName:1,businessName:1,address1:1,address2:1,city:1,state:1,phoneNumber:1,profileImage:1}}),'Owner unavailable.');
    return res.json({ownerName:account.ownerName,businessName:account.businessName,...(account.address1!==undefined&&{address1:account.address1} ),...(account.address2!==undefined&&{address2:account.address2}),...(account.city!==undefined&&{city:account.city}),...(account.state!==undefined&&{state:account.state}),phoneNumber:account.phoneNumber,profileImage:account.profileImage});
  }
  const owner=required(await root.owners.findOne({_id:'owner'}),'Owner unavailable.');
  const property=await root.settings.findOne({_id:'property'});
  res.json({ownerName:owner.ownerName ?? '',businessName:property?.name ?? owner.businessName,...(owner.address1!==undefined&&{address1:owner.address1} ),...(owner.address2!==undefined&&{address2:owner.address2}),...(owner.city!==undefined&&{city:owner.city}),...(owner.state!==undefined&&{state:owner.state}),phoneNumber:owner.phoneNumber,profileImage:owner.profileImage});
});
app.put('/owner/profile',async (req,res)=>{
  const address=z.string().trim().max(150).optional();
  const data=z.object({ownerName:label,businessName:label,address1:address,address2:address,city:address,state:address,phoneNumber:loginPhone,profileImage:photo.optional()}).strict().parse(req.body);
  const accountId=res.locals.account;
  await root.client.withSession(session=>session.withTransaction(async()=>{
    await setLogin(session,accountId,undefined,data.phoneNumber);
    const result=accountId ? await root.accounts.updateOne({_id:accountId},{$set:data},{session}) :
      await root.owners.updateOne({_id:'owner'},{$set:data},{session});
    if(!result.matchedCount) throw new Problem(404,'Owner unavailable.');
    await db.settings.updateOne({_id:'property'},{$set:{name:data.businessName}},{session});
  }));
  res.json({ok:true});
});
app.post('/owner/password',async (req,res)=>{
  const {currentPassword,newPassword,confirmPassword}=z.object({
    currentPassword:pin,newPassword:pin,confirmPassword:pin
  }).strict().parse(req.body);
  if(newPassword!==confirmPassword) throw new Problem(400,'New PINs do not match.');
  const accountId=res.locals.account;
  await root.client.withSession(session=>session.withTransaction(async()=>{
    if(accountId) {
      const account=required(await root.accounts.findOne({_id:accountId},{session,projection:{passwordHash:1}}),'Owner unavailable.');
      if(!verifyPassword(currentPassword,account.passwordHash)) throw new Problem(400,'Current PIN is incorrect.');
      await root.accounts.updateOne({_id:accountId},{$set:{passwordHash:passwordHash(newPassword)},$unset:{password:'',username:''}},{session});
    } else {
      const owner=required(await root.owners.findOne({_id:'owner'},{session}),'Owner unavailable.');
      if(!owner.passwordHash || !verifyPassword(currentPassword,owner.passwordHash)) throw new Problem(400,'Current PIN is incorrect.');
      await root.owners.updateOne({_id:'owner'},{$set:{passwordHash:passwordHash(newPassword)},$unset:{password:'',username:''}},{session});
    }
  }));
  res.json({ok:true});
});
app.get('/property',async (_req,res)=>{
  const [settings,owner]=await Promise.all([
    db.settings.findOne({_id:'property'},{projection:{_id:0}}),
    res.locals.account ? root.accounts.findOne({_id:res.locals.account},{projection:{phoneNumber:1,address2:1,city:1}}) :
      root.owners.findOne({_id:'owner'},{projection:{phoneNumber:1,address2:1,city:1}}),
  ]);
  res.json({...settings,contact:owner?.phoneNumber ?? settings?.contact ?? '',address2:owner?.address2 ?? '',city:owner?.city ?? ''});
});
app.put('/property',async (req,res)=>{
  const {contact:raw,...value} = property.parse(req.body);
  const contact=raw===undefined ? undefined : loginPhone.parse(raw);
  const ownerFields={businessName:value.name,...(contact!==undefined && {phoneNumber:contact})};
  const floors = await db.rooms.distinct('floor',{deleted:{$ne:true}});
  if (floors.some(f=>Number(f)>value.floors)) throw new Problem(400,'A room already exists above that floor count.');
  await db.client.withSession(session=>session.withTransaction(async()=>{
    if(contact!==undefined) await setLogin(session,res.locals.account,undefined,contact);
    await db.settings.updateOne({_id:'property'},{$set:value},{session});
    if(res.locals.account) await root.accounts.updateOne({_id:res.locals.account},{$set:ownerFields},{session});
    else await root.owners.updateOne({_id:'owner'},{$set:ownerFields},{session});
  }));
  res.json({...value,contact});
});
app.get('/rooms', async (_req,res) => {
  res.json(await db.rooms.find({deleted:{$ne:true}},{projection:{_id:0,deleted:0}}).sort({floor:1,room:1}).collation({locale:'en',numericOrdering:true}).toArray());
});
async function saveRoom(req:Request,res:Response) {
  const room = z.object({floor:label,room:label,defaultRent:money,ac:z.boolean().optional()}).parse(req.body);
  const settings = await db.settings.findOne({_id:'property'});
  if (!/^(0|[1-9]\d*)$/.test(room.floor) || Number(room.floor)>(settings?.floors ?? 0)) throw new Problem(400,'Choose a configured floor.');
  const _id = JSON.stringify([room.floor,room.room]);
  if (req.method==='POST') {
    try {
      await db.rooms.updateOne({_id,deleted:true},{$set:room,$unset:{deleted:''}},{upsert:true});
    } catch (error) {
      if (error instanceof MongoServerError && error.code===11000) throw new Problem(409,'This room already exists on this floor.');
      throw error;
    }
    res.status(201).json(room);
    return;
  }
  const result = await db.rooms.updateOne({_id,deleted:{$ne:true}},{$set:room});
  if (!result.matchedCount) throw new Problem(404,'This room is no longer in the directory.');
  res.json(room);
}
app.post('/rooms',saveRoom);
app.put('/rooms',saveRoom);
app.delete('/rooms',async (req,res)=>{
  const {floor,room}=z.object({floor:label,room:label}).parse(req.body);
  const result=await db.rooms.updateOne({_id:JSON.stringify([floor,room]),deleted:{$ne:true}},{$set:{deleted:true}});
  if (!result.matchedCount) throw new Problem(404,'This room is no longer in the directory.');
  res.json({ok:true});
});
function residentStatusHistory(resident:Resident) {
  if (resident.statusHistory?.length) return resident.statusHistory.map(period=>({...period}));
  if (resident.moveOut && resident.moveOut<=today()) return [
    {status:'active' as const,start:resident.moveIn,end:resident.moveOut},
    {status:'inactive' as const,start:resident.moveOut},
  ];
  return [{status:'active' as const,start:resident.moveIn}];
}
function applyResidentStatus(resident:Resident,active:boolean) {
  const history=residentStatusHistory(resident);
  const current=history[history.length-1];
  const isActive=!(resident.moveOut && resident.moveOut<=today());
  if (active!==isActive) {
    if (active) {
      if (!current.end) current.end=today();
      history.push({status:'active',start:today()});
      delete resident.moveOut;
    } else {
      if (!current.end) current.end=today();
      history.push({status:'inactive',start:today()});
      resident.moveOut=today();
    }
  }
  resident.statusHistory=history;
}
app.patch('/residents/:id/status', async (req,res) => {
  const {active} = z.object({active:z.boolean()}).parse(req.body);
  const result=await mutate(req.params.id,async(resident,_bills,session)=>{
    applyResidentStatus(resident,active);
    await setLogin(session,res.locals.account,resident);
    await db.residents.updateOne({_id:resident._id},{$set:{statusHistory:resident.statusHistory,...(resident.moveOut?{moveOut:resident.moveOut}:{})},...(!resident.moveOut?{$unset:{moveOut:''}}:{})},{session});
    return {active,statusHistory:resident.statusHistory};
  });
  res.json(result);
});
app.get('/residents', async (req,res) => {
  const {page:number,q,status,floor,room} = pagination.extend({floor:label.optional(),room:label.optional(),q:z.string().trim().max(100).default(''),status:z.enum(['active','moved']).default('active')}).parse(req.query);
  const term = q.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
  const filter:Filter<Resident> = {moveOut:status === 'active' ? {$not:{$lte:today()}} : {$lte:today()}};
  if (floor) filter.floor=floor;
  if (room) filter.room=room;
  if (term) {
    const regex = new RegExp(term,'i');
    filter.$or = [{name:regex},{phone:regex},{floor:regex},{room:regex}];
  }
  const result = await db.client.withSession(session => session.withTransaction(async () => {
    const count = await db.residents.countDocuments(filter,{session});
    const items = await db.residents.find(filter,{session,projection:{photo:0,ledger:0,revision:0,customFields:0,aadhaar:0,aadhaarLast4:0,pinHash:0,emergencyPhone:0}})
      .sort({name:1,_id:1}).skip((number - 1) * pageSize).limit(pageSize).toArray();
    const options=number===1 ? {
      floors:await db.residents.distinct('floor',{}, {session}),
      rooms:await db.residents.distinct('room',floor ? {floor} : {}, {session}),
    } : {};
    return {...options,items,count,page:number,pages:Math.max(1,Math.ceil(count/pageSize))};
  }));
  res.json(result);
});
async function roomRate(floor:string,room:string,session:ClientSession) {
  const record = await db.rooms.findOne({_id:JSON.stringify([floor,room]),deleted:{$ne:true}},{session,projection:{defaultRent:1}});
  return record?.defaultRent;
}
// Keep suggestions independent of resident records. Only labels enter the shared collection.
async function rememberFields(fields:Resident['customFields'],session:ClientSession) {
  if(!fields?.length) return;
  const updatedAt=new Date();
  const operations=fields.map(({name})=>({updateOne:{
    filter:{_id:name.toLowerCase()},update:{$set:{name,updatedAt}},upsert:true,
  }}));
  await db.fieldNames.bulkWrite(operations,{session});
  await root.sharedFieldNames.bulkWrite(operations,{session});
}
app.get('/resident-field-names',async(req,res)=>{
  const q=z.string().trim().max(100).default('').parse(req.query.q).toLowerCase();
  const prefix=new RegExp('^'+q.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'));
  const names=new Map<string,string>();
  for(const source of [db.fieldNames,root.sharedFieldNames]) {
    const rows=await source.find({_id:prefix}).sort({updatedAt:-1,_id:1}).limit(5).toArray();
    for(const row of rows) if(!names.has(row._id)) names.set(row._id,row.name);
    if(names.size===5) break;
  }
  res.json([...names.values()].slice(0,5));
});
app.post('/residents', async (req,res) => {
  const {photo,advance,aadhaar,...fields} = profile.parse(req.body);
  if(!aadhaar) throw new Problem(400,'Enter the 12-digit Aadhaar number.');
  const id = z.string().uuid().parse(req.body.key);
  if (!photo) throw new Problem(400,'Add a profile photo.');
  if (fields.moveIn > today()) throw new Problem(400,'Move-in must be today or earlier.');
  const created = await db.client.withSession(session=>session.withTransaction(async()=>{
    const previous=await db.residents.findOne({_id:id},{session});
    if(previous) return previous;
    const standardRent = await roomRate(fields.floor,fields.room,session);
    const defaultRent=fields.defaultRent ?? standardRent;
    if(defaultRent===undefined) throw new Problem(400,'Enter rent or select a priced room.');
    const resident:Resident = {...fields,aadhaar,defaultRent,_id:id,photo,revision:0,statusHistory:[{status:'active',start:fields.moveIn}],
      ...(standardRent!==undefined ? {standardRent} : {}),
      ledger:advance ? [{id:randomUUID(),kind:'advance',amount:advance,date:fields.moveIn}] : []};
    await rememberFields(fields.customFields,session);
    await setLogin(session,res.locals.account,resident);
    await db.residents.updateOne({_id:id},{$setOnInsert:resident},{upsert:true,session});
    await assignMissingCode(id,session);
    return required(await db.residents.findOne({_id:id},{session}),'Resident unavailable.');
  }));
  res.status(201).json(publicProfile(created));
});
app.get('/residents/:id', async (req,res) => {
  const result = await db.client.withSession(session => session.withTransaction(async () => {
    const resident = required(await db.residents.findOne({_id:req.params.id},{session}),'Resident unavailable.');
    const bills = await db.bills.find({residentId:resident._id},{session}).toArray();
    if (!resident.residentCode) {
      await assignMissingCode(resident._id,session);
      resident.residentCode = (await db.residents.findOne({_id:resident._id},{session,projection:{residentCode:1}}))?.residentCode;
    }
    return {...publicProfile(resident),ledger:resident.ledger,advance:advanceSummary(resident,bills),bills:summarize(bills).reverse()};
  }));
  res.json(result);
});
app.get('/residents/:id/photo', async (req,res) => {
  const resident = required(await db.residents.findOne({_id:req.params.id}),'Resident unavailable.');
  const [header,encoded] = resident.photo.split(',');
  res.type(header.slice(5,header.indexOf(';'))).send(Buffer.from(encoded,'base64'));
});
app.put('/residents/:id', async (req,res) => {
  const {advance,photo,aadhaar,...fields} = profile.parse(req.body);
  if (fields.moveIn > today()) throw new Problem(400,'Move-in must be today or earlier.');
  res.json(await mutate(req.params.id,async (resident,_bills,session) => {
    const sameRoom = resident.floor===fields.floor && resident.room===fields.room;
    const standardRent = (sameRoom ? resident.standardRent : undefined) ?? await roomRate(fields.floor,fields.room,session);
    const defaultRent = fields.defaultRent ?? (sameRoom ? resident.defaultRent : standardRent);
    if(defaultRent===undefined) throw new Problem(400,'Enter rent or select a priced room.');
    const number=aadhaar ?? resident.aadhaar;
    if(!number && !resident.pinHash && !resident.aadhaarLast4) throw new Problem(400,'Enter the 12-digit Aadhaar number.');
    const credentials=number ? {aadhaar:number} : resident.pinHash ? {pinHash:resident.pinHash} : {aadhaarLast4:resident.aadhaarLast4};
    await rememberFields(fields.customFields,session);
    const updated:Resident = {customFields:resident.customFields ?? [],...fields,...credentials,defaultRent,statusHistory:resident.statusHistory,...(standardRent!==undefined ? {standardRent} : {}),
      ...(resident.residentCode ? {residentCode:resident.residentCode} : {}),
      photo:photo ?? resident.photo,_id:resident._id,ledger:resident.ledger,revision:resident.revision};
    await setLogin(session,res.locals.account,updated);
    await db.residents.replaceOne({_id:resident._id},updated,{session});
    return publicProfile(updated);
  }));
});
app.delete('/residents/:id', async (req,res) => {
  res.json(await mutate(req.params.id,async (resident,bills,session) => {
    await logins.deleteOne({_id:JSON.stringify([res.locals.account,resident._id])},{session});
    if (bills.length || resident.ledger.length) {
      applyResidentStatus(resident,false);
      await db.residents.updateOne({_id:resident._id},{$set:{moveOut:resident.moveOut,statusHistory:resident.statusHistory}},{session});
      return {movedOut:true};
    }
    await db.residents.deleteOne({_id:resident._id},{session});
    return {movedOut:false};
  }));
});

async function report(billingMonth:string) {
  return db.client.withSession(session => session.withTransaction(async () => {
    const allBills = await db.bills.find({month:billingMonth},{session}).toArray();
    const ids = [...new Set(allBills.filter(b => b.month === billingMonth).map(b => b.residentId))];
    const people = await db.residents.find(billingMonth === monthNow() ? {$or:[
      {_id:{$in:ids}},{moveOut:{$not:{$lte:today()}},moveIn:{$lte:today()}},
    ]} : {_id:{$in:ids}},{session}).project<Pick<Resident,'_id'|'name'|'floor'|'room'|'defaultRent'>>({name:1,floor:1,room:1,defaultRent:1}).sort({name:1,_id:1}).toArray();
    const byResident = new Map<string,Bill[]>();
    for (const bill of allBills) {
      const list = byResident.get(bill.residentId) ?? [];
      list.push(bill);
      byResident.set(bill.residentId,list);
    }
    return people.map(person => {
      const history = summarize(byResident.get(person._id) ?? []);
      const bill = history.find(b => b.month === billingMonth);
      const {floor,room} = bill ?? person;
      return {person,floor,room,bill,status:bill?.status ?? 'Rent entry missing',opening:0};
    });
  }));
}
app.get('/rent', async (req,res) => {
  const query = pagination.extend({month,floor:label.optional(),room:label.optional()}).parse(req.query);
  const all = await report(query.month);
  const onFloor = all.filter(row => !query.floor || row.floor === query.floor);
  const rows = onFloor.filter(row => !query.room || row.room === query.room);
  const totals = rows.reduce((a,{bill}) => {
    if (!bill) a.missing++;
    else {
      if (bill.status === 'Paid') a.paid++;
      if (bill.status === 'Partly paid') a.partial++;
      if (bill.status === 'Unpaid') a.unpaid++;
      a.collected += bill.collected;
      a.due += Math.max(0,bill.balance);
    }
    return a;
  },{paid:0,partial:0,unpaid:0,missing:0,collected:0,due:0});
  res.json({...page(rows,query.page),totals,floors:[...new Set(all.map(r=>r.floor))].sort(),rooms:[...new Set(onFloor.map(r=>r.room))].sort()});
});
app.put('/residents/:id/bills/:month', async (req,res) => {
  const billingMonth = month.parse(req.params.month);
  const input = z.object({floor:label,room:label,rent:money.optional(),electricity:money,customCharges:z.array(z.object({id:z.string().uuid(),title:label,amount:money})).optional(),payable:money.optional()}).parse(req.body);
  if (billingMonth > monthNow()) throw new Problem(400,'Select this month or an earlier month.');
  res.json(await mutate(req.params.id,async (resident,bills,session) => {
    const existing = bills.find(b=>b.month === billingMonth);
    if (!existing && !eligible(resident,billingMonth)) throw new Problem(400,'The resident did not live here in that month.');
    const sameBillRoom = existing?.floor===input.floor && existing.room===input.room;
    const sameResidentRoom = resident.floor===input.floor && resident.room===input.room;
    const standardRent = sameBillRoom ? existing.standardRent : await roomRate(input.floor,input.room,session);
    const hasAgreement = resident.standardRent===undefined || resident.defaultRent!==resident.standardRent;
    const rent = input.rent ?? (sameBillRoom ? existing.rent : sameResidentRoom && hasAgreement ? resident.defaultRent : standardRent);
    if (rent===undefined) throw new Problem(400,'Enter rent or choose a room with a configured price.');
    const bill:Bill = existing ?? {_id:randomUUID(),residentId:resident._id,month:billingMonth,entries:[],floor:input.floor,room:input.room,rent,electricity:input.electricity};
    Object.assign(bill,{floor:input.floor,room:input.room,rent,electricity:input.electricity,customCharges:input.customCharges ?? existing?.customCharges ?? []});
    if (standardRent!==undefined) bill.standardRent=standardRent;
    else delete bill.standardRent;
    const totals = summarize([bill])[0];
    const payableDifference=(input.payable ?? totals.payable)-totals.payable;
    if(payableDifference) bill.entries.push({id:randomUUID(),kind:'adjustment',amount:payableDifference,date:today(),recordedAt:new Date().toISOString(),note:'Owner edited monthly payable'});
    if (existing) await db.bills.replaceOne({_id:bill._id},bill,{session});
    else await db.bills.insertOne(bill,{session});
    return summarize([bill])[0];
  }));
});
async function receiptDetails(person:Resident,bill:Bill,accountId?:string,session?:ClientSession) {
  const summary=summarize([bill])[0];
  const account=accountId ? await root.accounts.findOne({_id:accountId},{session}) : null;
  const legacyOwner=accountId ? null : await root.owners.findOne({_id:'owner'},{session});
  const property=await db.settings.findOne({_id:'property'},{session});
  const businessName=account?.businessName ?? property?.name ?? legacyOwner?.businessName ?? 'PgPos';
  return {
    business:{ownerName:account?.ownerName ?? legacyOwner?.ownerName,businessName,address1:account?.address1 ?? legacyOwner?.address1,address2:account?.address2 ?? legacyOwner?.address2,city:account?.city ?? legacyOwner?.city,state:account?.state ?? legacyOwner?.state,phoneNumber:account?.phoneNumber ?? legacyOwner?.phoneNumber ?? property?.contact,profileImage:account?.profileImage ?? legacyOwner?.profileImage},
    resident:{residentCode:person.residentCode,name:person.name,phone:person.phone,room:bill.room,floor:bill.floor},
    bill:{rent:bill.rent,electricity:bill.electricity,customCharges:(bill.customCharges ?? []).map(({title,amount})=>({title,amount})),payable:summary.payable,collected:summary.collected,advanceApplied:summary.advanceApplied,balance:summary.balance,status:summary.status,
      entries:bill.entries.filter(entry=>['payment','paidEdit','reversal'].includes(entry.kind)).map(({id,kind,amount,date,method})=>({id,kind,amount,date,method}))}};
}

// A resident preview reads the current bill without creating or replacing a public share.
app.get('/me/receipt',async(req,res)=>{
  const residentId=res.locals.residentId;
  if(!residentId) throw new Problem(403,'Sign in as a resident.');
  const {month:billingMonth}=z.object({month}).strict().parse(req.query);
  const person=required(await db.residents.findOne({_id:residentId}),'Resident unavailable.');
  if(billingMonth<person.moveIn.slice(0,7) || billingMonth>monthNow()) throw new Problem(404,'Receipt unavailable.');
  const bill=required(await db.bills.findOne({residentId,month:billingMonth}),'No bill for this month.');
  const existing=await root.receipts.findOne({workspace:res.locals.account ?? 'owner',residentId,month:billingMonth},
    {projection:{invoiceNumber:1,issuedAt:1}});
  const details=await receiptDetails(person,bill,res.locals.account);
  const html=receiptHtml({...details,month:billingMonth,invoiceNumber:existing?.invoiceNumber,
    issuedAt:existing?.issuedAt ?? new Date().toISOString()});
  res.json({html,statement:details.bill.collected<=0});
});

app.post('/residents/:id/bills/:month/receipt',async(req,res)=>{
  const billingMonth=month.parse(req.params.month);
  const workspace=res.locals.account ?? 'owner';
  let created:Receipt;
  try {
    created=await db.client.withSession(session=>session.withTransaction(async()=>{
      const existing=await root.receipts.findOne({workspace,residentId:req.params.id,month:billingMonth},{session});
      const person=required(await db.residents.findOne({_id:req.params.id},{session}),'Resident unavailable.');
      const bill=required(await db.bills.findOne({residentId:person._id,month:billingMonth},{session}),'Add the monthly rent entry before generating a receipt.');
      const counter=existing ? null : await root.counters.findOneAndUpdate({_id:'receiptInvoice'},{$inc:{value:1}},{session,upsert:true,returnDocument:'after'});
      const id=existing?existing._id:randomBytes(24).toString('hex');
      const origin = process.env.RENDER_EXTERNAL_URL || (process.env.VERCEL ? `https://${req.get('host')}` : `${req.protocol}://${req.get('host')}`);
      const receipt:Receipt={_id:id,workspace,residentId:person._id,month:billingMonth,invoiceNumber:existing?.invoiceNumber ?? 'PGP-'+String(counter!.value).padStart(6,'0'),issuedAt:existing?.issuedAt ?? new Date().toISOString(),shareUrl:existing?.shareUrl ?? `${origin}/api/receipt/${id}`,
        ...await receiptDetails(person,bill,res.locals.account,session)};
      if(existing) await root.receipts.replaceOne({_id:existing._id},receipt,{session});
      else await root.receipts.insertOne(receipt,{session});
      return receipt;
    }));
  } catch(error) {
    if (!(error instanceof MongoServerError && error.code===11000)) throw error;
    created=required(await root.receipts.findOne({workspace,residentId:req.params.id,month:billingMonth}),'Could not generate this receipt.');
  }
  res.status(201).json(created);
});
app.get('/receipts/:id',async(req,res)=>{
  res.json(required(await root.receipts.findOne({_id:req.params.id,workspace:res.locals.account ?? 'owner'}),'Receipt unavailable.'));
});
app.delete('/residents/:id/bills/:month',async (req,res) => {
  const billingMonth = month.parse(req.params.month);
  res.json(await mutate(req.params.id,async (_resident,bills,session) => {
    const bill = bills.find(b=>b.month === billingMonth);
    if (bill?.entries.length) throw new Problem(409,'This bill has activity. Use a charge adjustment to make a correction.');
    if (bill) await db.bills.deleteOne({_id:bill._id},{session});
    return {ok:true};
  }));
});
const paymentMethod = z.enum(['Cash','Bank','Hybrid','UPI','Bank transfer','Other']);
const entryInput = z.discriminatedUnion('kind',[
  z.object({kind:z.literal('payment'),amount:money.min(1),date,method:paymentMethod,note:note.optional()}),
  z.object({kind:z.literal('reversal'),reverses:z.string().uuid(),note:reason}),
  z.object({kind:z.literal('apply'),amount:money.min(1),note:note.optional()}),
  z.object({kind:z.literal('adjustment'),amount:z.number().int().min(-100_000_000).max(100_000_000).refine(n=>n !== 0),note:reason}),
]);
app.patch('/residents/:id/bills/:month/entries/:entryId',async(req,res)=>{
  const input=z.object({amount:money.min(1),date,method:paymentMethod}).strict().parse(req.body);
  if(input.date>today())throw new Problem(400,'Payment date cannot be in the future.');
  res.json(await mutate(req.params.id,async(_resident,bills,session)=>{
    const bill=required(bills.find(b=>b.month===month.parse(req.params.month)),'Rent entry unavailable.');
    const entry=required(bill.entries.find(e=>e.id===req.params.entryId && e.kind==='payment'),'Payment entry unavailable.');
    Object.assign(entry,input,{recordedAt:new Date().toISOString()});
    await db.bills.replaceOne({_id:bill._id},bill,{session});
    return entry;
  }));
});
app.delete('/residents/:id/bills/:month/entries/:entryId',async(req,res)=>{
  res.json(await mutate(req.params.id,async(_resident,bills,session)=>{
    const bill=required(bills.find(b=>b.month===month.parse(req.params.month)),'Rent entry unavailable.');
    const payment=required(bill.entries.find(e=>e.id===req.params.entryId && e.kind==='payment'),'Payment entry unavailable.');
    bill.entries=bill.entries.filter(e=>e.id!==payment.id && e.reverses!==payment.id);
    await db.bills.replaceOne({_id:bill._id},bill,{session});
    return {ok:true};
  }));
});
app.post('/residents/:id/bills/:month/entries', async (req,res) => {
  const billingMonth = month.parse(req.params.month);
  const key = z.string().uuid().parse(req.body.key);
  const input = entryInput.parse(req.body);
  res.json(await mutate(req.params.id,async (resident,bills,session) => {
    const bill = required(bills.find(b=>b.month === billingMonth),'Save a rent bill first.');
    const retry = bills.flatMap(b=>b.entries).find(e=>e.id === key);
    if (retry) {
      const expected = {...input,...(input.kind === 'reversal' ? {amount:retry.amount} : {})};
      if (!bill.entries.includes(retry) || Object.entries(expected).some(([field,value]) => retry[field as keyof Entry] !== value)) {
        throw new Problem(409,'This save key is already used by another transaction.');
      }
      return retry;
    }
    let entry:Entry;
    if (input.kind === 'reversal') {
      const payment = required(bill.entries.find(e=>e.kind === 'payment' && e.id === input.reverses),'Receipt unavailable.');
      if (bill.entries.some(e=>e.reverses === payment.id)) throw new Problem(409,'This receipt was already reversed.');
      entry = {...input,id:key,amount:payment.amount,date:today()};
    } else {
      if (input.kind === 'payment' && input.date > today()) throw new Problem(400,'Payment date cannot be in the future.');
      if (input.kind === 'apply') {
        const {available} = advanceSummary(resident,bills);
        const balance = summarize(bills).find(b=>b._id === bill._id)?.balance ?? 0;
        if (input.amount > Math.min(available,balance)) throw new Problem(400,'Advance applied must fit the available advance and bill balance.');
      }
      entry = {date:today(),...input,id:key};
    }
    entry.recordedAt=new Date().toISOString();
    await db.bills.updateOne({_id:bill._id},{$push:{entries:entry}},{session});
    return entry;
  }));
});
app.post('/residents/:id/refund', async (req,res) => {
  const input = z.object({key:z.string().uuid(),amount:money.min(1),note:reason}).parse(req.body);
  res.json(await mutate(req.params.id,async (resident,bills,session) => {
    const retry = resident.ledger.find(e=>e.id === input.key);
    if (retry) {
      if (retry.kind !== 'refund' || retry.amount !== input.amount || retry.note !== input.note) throw new Problem(409,'This save key is already used.');
      return retry;
    }
    if (input.amount > advanceSummary(resident,bills).available) throw new Problem(400,'Refund exceeds the available advance.');
    const entry:Entry = {id:input.key,kind:'refund',date:today(),amount:input.amount,note:input.note};
    await db.residents.updateOne({_id:resident._id},{$push:{ledger:entry}},{session});
    return entry;
  }));
});

const mealKey = z.enum(['breakfast','lunch','dinner']);
app.get('/me/profile',async (_req,res)=>{
  const id=res.locals.residentId;
  if (!id) throw new Problem(403,'Sign in as a resident.');
  const person=required(await db.residents.findOne({_id:id},{projection:{
    name:1,photo:1,residentCode:1,floor:1,room:1,bed:1,moveIn:1,defaultRent:1,phone:1,address:1,emergencyPhone:1,occupation:1,
  }}),'Resident unavailable.');
  res.json(person);
});
app.get('/me/payments',async (req,res)=>{
  const id=res.locals.residentId;
  if (!id) throw new Problem(403,'Sign in as a resident.');
  const resident=required(await db.residents.findOne({_id:id},{projection:{moveIn:1}}),'Resident unavailable.');
  const joiningMonth=resident.moveIn.slice(0,7);
  const selected=req.query.month===undefined ? undefined : month.parse(req.query.month);
  const bills=selected && (selected<joiningMonth || selected>monthNow()) ? [] :
    await db.bills.find({residentId:id,month:selected ?? {$gte:joiningMonth}}).toArray();
  const items=summarize(bills).reverse().map(({month,payable,collected,balance,advanceApplied,entries})=>
    ({month,payable,collected,balance,advanceApplied,entries:entries.filter(e=>['payment','paidEdit','reversal'].includes(e.kind)).map(({id,kind,amount,date,method,recordedAt})=>({id,kind,amount,date,method,recordedAt}))}));
  res.json(selected ? {joiningMonth,bill:items[0] ?? null} : items);
});
app.get('/meal-headcount',async (req,res)=>{
  const day = date.parse(req.query.day);
  const meal = mealKey.parse(req.query.meal);
  const totals = await db.residents.aggregate<{residents:number;skipping:number}>([
    {$match:{moveIn:{$lte:day},$or:[{moveOut:{$exists:false}},{moveOut:{$gt:day}}]}},
    {$lookup:{from:db.absences.collectionName,let:{requestId:{$concat:['$_id','/',day]}},
      pipeline:[{$match:{$expr:{$eq:['$_id','$$requestId']},meals:meal}},{$project:{_id:1}}],as:'absence'}},
    {$group:{_id:null,residents:{$sum:1},skipping:{$sum:{$size:'$absence'}}}},
  ]).next();
  const residents = totals?.residents ?? 0;
  const skipping = totals?.skipping ?? 0;
  res.json({residents,skipping,expected:residents-skipping});
});
app.get('/meal-absence-report',async (req,res)=>{
  const day=date.parse(req.query.day);
  const rows=await db.absences.aggregate([
    {$match:{day,"meals.0":{$exists:true}}},
    {$lookup:{from:db.residents.collectionName,localField:'residentId',foreignField:'_id',
      pipeline:[{$project:{name:1,residentCode:1,floor:1,room:1}}],as:'profile'}},
    {$set:{person:{$ifNull:['$resident',{$first:'$profile'}]}}},
    {$project:{_id:0,residentId:1,meals:1,reasons:1,name:'$person.name',code:'$person.residentCode',floor:'$person.floor',room:'$person.room'}},
    {$sort:{name:1,residentId:1}},
  ]).toArray();
  res.json(rows);
});
app.get('/meal-absences',async (_req,res)=>{
  if (!res.locals.residentId) throw new Problem(403,'Sign in as a resident.');
  res.json(await db.absences.find({residentId:res.locals.residentId,"meals.0":{$exists:true}},{projection:{_id:0,day:1,meals:1}}).sort({day:-1}).toArray());
});
app.post('/meal-absences', async (req,res) => {
  const residentId = res.locals.residentId as string|undefined;
  if (!residentId) throw new Problem(403,'Sign in as a resident.');
  const request = z.object({day:date,meals:z.array(mealKey).max(3),attending:z.array(mealKey).max(3).optional(),reason:z.string().trim().max(300).optional()}).strict().parse(req.body);
  const settings=required(await db.settings.findOne({_id:'property'}),'Property settings unavailable.');
  const now=Date.now();
  const calendarDay=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Kolkata'}).format(now);
  const dinnerEnd=Date.parse(calendarDay+'T'+settings.times.dinner.end+':00+05:30');
  const midnight=Date.parse(calendarDay+'T00:00:00Z');
  const firstDay=midnight+(now>=dinnerEnd ? 86400000 : 0);
  const first=new Date(firstDay).toISOString().slice(0,10);
  const last=new Date(firstDay+2*86400000).toISOString().slice(0,10);
  if (request.day<first || request.day>last) throw new Problem(400,'Choose one of the three available meal dates.');
  const person = required(await db.residents.findOne({_id:residentId},{projection:{moveIn:1,moveOut:1,name:1,residentCode:1,floor:1,room:1}}),'Resident unavailable.');
  if (person.moveIn > request.day || (person.moveOut && person.moveOut <= request.day)) throw new Problem(400,'Choose a day during the resident’s stay.');
  const attending=request.attending ?? [];
  const changed=[...request.meals,...attending];
  if (!changed.length || new Set(changed).size!==changed.length) throw new Problem(400,'Choose a change for each meal once.');
  for (const meal of changed) {
    const start=Date.parse(request.day+'T'+settings.times[meal].start+':00+05:30');
    if (!(start-now>=4*60*60*1000)) throw new Problem(409,'The four-hour deadline has passed. Review the remaining meals.');
  }
  // Apply only touched meals so independent edits from other devices survive.
  await db.absences.updateOne({_id:residentId+'/'+request.day},[{$set:{
    residentId:{$literal:residentId},day:request.day,
    resident:{$literal:{name:person.name,residentCode:person.residentCode,floor:person.floor,room:person.room}},
    ...Object.fromEntries(changed.map(meal=>['reasons.'+meal,request.reason ? {$literal:request.reason} : '$$REMOVE'])),
    meals:{$setDifference:[{$setUnion:[{$ifNull:['$meals',[]]},request.meals]},attending]},
  }}],{upsert:true});
  res.json({ok:true});
});
app.get('/foods',async (_req,res)=>{
  res.json(await db.foods.find().sort({text:1,_id:1}).toArray());
});
app.put('/foods/:id',async (req,res)=>{
  const id=z.string().uuid().parse(req.params.id);
  const food=z.object({text:z.string().trim().min(1).max(200),photoId:z.string().regex(/^[a-f0-9]{64}$/)}).parse(req.body);
  required(await db.mealPhotos.findOne({_id:food.photoId},{projection:{_id:1}}),'Choose an available photo.');
  await db.foods.updateOne({_id:id},{$set:food},{upsert:true});
  res.json({_id:id,...food});
});
app.delete('/foods/:id',async(req,res)=>{
  const id=z.string().uuid().parse(req.params.id);
  await db.foods.deleteOne({_id:id});
  res.json({ok:true});
});
app.post('/meal-photos',async (req,res)=>{
  const image = photo.parse(req.body.image);
  const id = tokenHash(image);
  await db.mealPhotos.updateOne({_id:id},{$setOnInsert:{image}},{upsert:true});
  res.json({id});
});
app.get('/meal-photos/:id',async (req,res)=>{
  const item = required(await db.mealPhotos.findOne({_id:req.params.id}),'Photo unavailable.');
  res.json({image:item.image});
});
function offsetDay(day:string,offset:number) {
  return new Date(Date.parse(day+'T00:00:00Z')+offset*86400000).toISOString().slice(0,10);
}
async function resolveDay(day:string,session?:ClientSession) {
  const version=await db.menus.find({_id:{$lte:day}},{session}).sort({_id:-1}).limit(1).next();
  const override=await db.overrides.findOne({_id:day},{session});
  const weekday=(new Date(day+'T00:00:00Z').getUTCDay()+6)%7;
  const details={...version?.details?.[weekday],...override?.details};
  const types:Partial<Record<keyof Menu,string>>={};
  for (const meal of ['breakfast','lunch','dinner'] as const) {
    if (details[meal]?.type) types[meal]=details[meal]?.type;
  }
  return {_id:day,meals:resolveMenu(day,version ? [{effective:version._id,week:version.week}] : [],override?.meals),
    details,types:{...types,...override?.types},override:override?.meals ?? {}};
}
function menuTransaction<T>(work:(session:ClientSession)=>Promise<T>) {
  return db.client.withSession(session=>session.withTransaction(async()=>{
    await db.counters.updateOne({_id:'menuRevision'},{$inc:{value:1}},{session,upsert:true});
    return work(session);
  }));
}
async function storeDay(day:string,session:ClientSession) {
  const snapshot=await resolveDay(day,session);
  await db.dailyMenus.replaceOne({_id:day},snapshot,{upsert:true,session});
  return snapshot;
}
async function menuForDay(day:string) {
  const existing=await db.dailyMenus.findOne({_id:day});
  if(existing) return existing;
  if(day>offsetDay(today(),1)) return resolveDay(day);
  return menuTransaction(async session=>(await db.dailyMenus.findOne({_id:day},{session})) ?? await storeDay(day,session));
}
app.get('/me/weekly-menu',async (req,res)=>{
  const first=today();
  const days=await Promise.all(Array.from({length:7},async (_,index)=>{
    const day=offsetDay(first,index);
    const {meals,types,override,details}=await menuForDay(day);
    const photoIds=Object.fromEntries(Object.entries(details).map(([key,info])=>[key,info.photoId]));
    return {day,meals,types,override,photoIds};
  }));
  if(req.query.includePhotos==='1') {
    const ids=[...new Set(days.flatMap(day=>Object.values(day.photoIds).filter((id):id is string=>Boolean(id))))];
    const photos=await db.mealPhotos.find({_id:{$in:ids}}).toArray();
    res.json({days,photos:Object.fromEntries(photos.map(row=>[row._id,row.image]))});return;
  }
  res.json(days);
});
app.get('/menu/:date', async (req,res) => {
  const day=date.parse(req.params.date);
  const {meals,details,override,types}=await menuForDay(day);
  const photos:Partial<Record<keyof Menu,string>> = {};
  const images = await db.mealPhotos.find({_id:{$in:Object.values(details).flatMap(item=>item.photoId ? [item.photoId] : [])}}).toArray();
  for (const meal of ['breakfast','lunch','dinner'] as const) {
    const info = details[meal];
    const image = images.find(row=>row._id===info?.photoId);
    if (image) photos[meal] = image.image;
  }
  res.json({date:day,meals,foodIds:Object.fromEntries(Object.entries(details).map(([meal,info])=>[meal,info.foodId])),types,photos,override});
});
app.patch('/menu/:date', async (req,res) => {
  const day = date.parse(req.params.date);
  if (day < today()) throw new Problem(400,'Past menus are read-only.');
  const update = menu.partial().parse(req.body);
  const fields:Record<string,unknown> = Object.fromEntries(Object.entries(update).map(([key,value])=>['meals.' + key,value]));
  const types = z.record(mealKey,z.enum(['Veg','Non-veg','Both'])).optional().parse(req.body.types);
  Object.assign(fields,Object.fromEntries(Object.entries(types ?? {}).map(([key,value])=>['types.'+key,value])));
  const foods=z.record(mealKey,z.string().uuid().nullable()).optional().parse(req.body.foodIds);
  for (const [meal,id] of Object.entries(foods ?? {})) {
    const food=id ? required(await db.foods.findOne({_id:id}),'Choose an available food.') : null;
    fields['meals.'+meal]=food?.text ?? null;
    fields['details.'+meal]=food ? {foodId:food._id,photoId:food.photoId} : {};
  }
  if (!Object.keys(fields).length) throw new Problem(400,'Choose a meal to change.');
  await menuTransaction(async session=>{
    await db.overrides.updateOne({_id:day},{$set:fields},{upsert:true,session});
    await storeDay(day,session);
  });
  res.json({ok:true});
});
app.get('/weekly', async (req,res) => {
  const day = date.parse(req.query.date ?? today());
  const version = await db.menus.find({_id:{$lte:day}}).sort({_id:-1}).limit(1).next();
  const scheduled = await db.menus.find({_id:{$gt:today()}},{projection:{_id:1}}).sort({_id:1}).toArray();
  const week=(version?.week ?? Array.from({length:7},()=>({breakfast:null,lunch:null,dinner:null}))).map(row=>({...row}));
  const details:Partial<Record<keyof Menu,{type?:string;photoId?:string;foodId?:string}>>[]=(version?.details ?? Array.from({length:7},()=>({}))).map(row=>({...row}));
  const foodIds=details.flatMap(row=>Object.values(row).flatMap(info=>info?.foodId ? [info.foodId] : []));
  const foods=await db.foods.find({_id:{$in:foodIds}}).toArray();
  for (const [index,row] of details.entries()) {
    for (const meal of ['breakfast','lunch','dinner'] as const) {
      const info=row[meal];
      if (!info?.foodId) continue;
      const food=foods.find(item=>item._id===info.foodId);
      if (food) week[index][meal]=food.text;
      else {
        week[index][meal]=null;
        delete row[meal];
      }
    }
  }
  res.json({effective:version?._id,details,scheduled:scheduled.map(v=>v._id),week});
});
app.put('/weekly/:date', async (req,res) => {
  const day = date.parse(req.params.date);
  if (day < today()) throw new Problem(400,'Use today or a future effective date.');
  const week = z.array(menu).length(7).parse(req.body.week);
  const details = z.array(z.record(mealKey,z.object({
    foodId:z.string().uuid().optional(),type:z.enum(['Veg','Non-veg','Both']).optional(),photoId:z.string().regex(/^[a-f0-9]{64}$/).optional(),
  }))).length(7).optional().parse(req.body.details);
  if (details) {
    const foodIds=details.flatMap(row=>Object.values(row).flatMap(info=>info.foodId ? [info.foodId] : []));
    const foods=await db.foods.find({_id:{$in:foodIds}}).toArray();
    for (const [dayIndex,row] of details.entries()) {
      for (const meal of ['breakfast','lunch','dinner'] as const) {
        const info=row[meal];
        if (!info?.foodId) continue;
        const food=required(foods.find(item=>item._id===info.foodId),'Choose an available food.');
        week[dayIndex][meal]=food.text;
        info.photoId=food.photoId;
      }
    }
    const ids = [...new Set(details.flatMap(row=>Object.values(row).flatMap(info=>info.photoId ? [info.photoId] : [])))];
    if (await db.mealPhotos.countDocuments({_id:{$in:ids}})!==ids.length) throw new Problem(400,'Choose an available meal photo.');
  }
  await menuTransaction(async session=>{
    await db.menus.updateOne({_id:day},{$set:{week,...(details ? {details} : {})}},{upsert:true,session});
    const nextVersion=await db.menus.find({_id:{$gt:day}},{session}).sort({_id:1}).limit(1).next();
    const affected=await db.dailyMenus.distinct('_id',{_id:{$gte:day,...(nextVersion ? {$lt:nextVersion._id} : {})}},{session});
    for(const date of new Set([...affected,today(),offsetDay(today(),1),day])) await storeDay(date,session);
  });
  res.json({ok:true});
});
app.get('/notifications', async (_req,res) => {
  const current = await report(monthNow());
  const bills = await db.bills.find().toArray();
  const people = await db.residents.find().project<Resident>({photo:0}).sort({name:1}).toArray();
  const items = current.filter(r=>!r.bill).map(r=>({kind:'missing',id:r.person._id,name:r.person.name,month:monthNow(),balance:0}));
  for (const resident of people) {
    const ownBills = bills.filter(b=>b.residentId === resident._id);
    const months = summarize(ownBills);
    for (const bill of months) {
      if (bill.balance>0) items.push({kind:'due',id:resident._id,name:resident.name,month:bill.month,balance:bill.balance});
    }
    const balance = months.reduce((total,b)=>total+b.balance,0);
    if (resident.moveOut && resident.moveOut <= today() && (months.some(b=>b.balance!==0) || advanceSummary(resident,ownBills).available > 0)) {
      items.push({kind:'move-out',id:resident._id,name:resident.name,month:'',balance});
    }
  }
  res.json(items);
});
app.use((_req,res) => res.status(404).json({error:'Page unavailable.'}));
app.use((error:unknown,_req:Request,res:Response,_next:NextFunction) => {
  if (error instanceof Problem) return res.status(error.status).json({error:error.message});
  if (error instanceof ZodError) return res.status(400).json({error:error.issues.map(i=>[i.path.join('.'),i.message].filter(Boolean).join(' — ')).join('. ')});
  if (typeof error === 'object' && error && 'status' in error && (error.status === 413 || error.status === 400)) {
    return res.status(error.status).json({error:error.status === 413 ? 'Photo or request is too large.' : 'Invalid request body.'});
  }
  console.error('Request failed',error instanceof Error ? error.name : 'UnknownError');
  return res.status(500).json({error:'Unable to save or load data. Try again.'});
});
export default app;

if (!process.env.VERCEL) {
  const port = Number(process.env.PORT ?? 4000);
  const site = express();
  site.disable('x-powered-by');
  site.use('/api', app);
  const webRoot = fileURLToPath(new URL('../../mobile/dist/', import.meta.url));
  if (existsSync(webRoot + 'index.html')) {
    site.use(express.static(webRoot, {index:false}));
    // Browser navigation can share paths such as /rooms with the native API.
    site.get('/{*path}', (req,res,next) => {
      if (req.path === '/health' || req.path.startsWith('/receipt/') ||
          (req.path !== '/' && !req.get('accept')?.includes('text/html'))) return next();
      res.sendFile(webRoot + 'index.html');
    });
  }
  site.use(app);
  site.listen(port,'0.0.0.0',()=>console.log('Innosify PgPos API listening on port',port));
}
