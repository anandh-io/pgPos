import 'dotenv/config';
import {readFile} from 'node:fs/promises';
import type {Resident} from './domain.js';
import {randomUUID} from 'node:crypto';
import {connect,openWorkspace} from './db.js';
import {loginPhone,pin} from './validation.js';
import {passwordHash} from './auth.js';
import {monthNow, today} from './domain.js';

const action = process.argv[2];
if (action === 'seed') {
  const uri = process.env.MONGODB_URI ?? '';
  const local = /^mongodb:\/\/(localhost|127\.0\.0\.1)(:\d+)?(?:[/?]|$)/.test(uri);
  const atlasDemo = process.argv.includes('--atlas-demo') && uri.startsWith('mongodb+srv://') &&
    new URL(uri).hostname.endsWith('.mongodb.net');
  if ((!local && !atlasDemo) || !['pgpos_demo','annapurana_demo'].includes(process.env.MONGODB_DB ?? '')) {
    throw new Error('Use the dedicated pgpos_demo database. Atlas demo seeding requires --atlas-demo.');
  }
}
const db = await connect();
try {
  if (action === 'owner' || action === 'reset-owner') {
    const phoneNumber=loginPhone.parse(process.env.OWNER_PHONE);
    const credentials={phoneNumber,passwordHash:passwordHash(pin.parse(process.env.OWNER_PASSWORD))};
    if(action==='owner') {
      const result=await db.owners.updateOne({_id:'owner'},{$setOnInsert:{...credentials,password:''}},{upsert:true});
      console.log(result.upsertedCount ? 'Owner created.' : 'Owner already exists.');
    } else {
      const id=process.argv[3];
      const result=id ? await db.accounts.updateOne({_id:id},{$set:credentials}) :
        await db.owners.updateOne({_id:'owner'},{$set:{...credentials,password:''}});
      if(!result.matchedCount) throw new Error('Owner unavailable.');
      await db.sessions.deleteMany({account:id ?? {$exists:false},residentId:{$exists:false}});
      console.log('Owner PIN reset. Restart the API to refresh phone sign-in.');
    }
  } else if (action === 'seed') {
    const demoPhoto = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+XWioAAAAASUVORK5CYII=';
    const names = ['Kavya Raman','Nila Kumar','Maya Das','Asha Nair','Tara Rao',
      'Arun Mani','Meera Iyer','Kiran Sethi','Priya Dev','Vikram Sen',
      'Isha Balan','Ravi Anand','Anu Menon','Deepak Roy','Leela Shah',
      'Sanjay Raj','Divya Paul','Hari Nath','Riya Bose','Naveen Das',
      'Sana Ali','Gopal Ravi','Pooja Suri','Dev Arora','Neha Gill',
      'Ajay Soman','Reva Jain','Vivek Lal','Anika Ram','Surya Vinod'];
    const portraits = await Promise.all(names.map(async (_,i)=>{
      const bytes = await readFile(new URL('../demo-portraits/'+i+'.jpg',import.meta.url));
      return 'data:image/jpeg;base64,'+bytes.toString('base64');
    }));
    await db.client.withSession(session => session.withTransaction(async () => {
      await db.counters.deleteOne({_id:'phoneIndex:null'},{session});
      for (const [i,name] of names.entries()) {
        const id = 'demo-' + i;
        const floor = String(2+Math.floor(i/10));
        const room = String(Number(floor)*100+1+i%10);
        const moveIn = new Date(Date.now()-(30+i)*86400000).toISOString().slice(0,10);
        const number = (prefix:string)=>prefix+String(i).padStart(3,'0');
        const details = {aadhaarLast4:number('0'),bed:i%2 ? 'B' : 'A',alternatePhone:number('0000001'),
          emergency:'Family contact · '+number('0000002'),workplace:['Marina Demo College','Coral Demo Labs','Lotus Demo Studio'][i%3],
          notes:'Fictional resident for directory testing.'};
        const profile:Resident = {_id:id,name,phone:number('0000000'),photo:portraits[i],
          address:(i+1)+' Sample Lane, Demo Nagar, Chennai',idType:'Voter ID',idStatus:'Verified',verifiedOn:moveIn,
          floor,room,moveIn,defaultRent:850000+(i%4)*25000,revision:0,...details,
          ledger:[{id:randomUUID(),kind:'advance',amount:100000,date:moveIn}]};
        const existing = await db.residents.findOne({_id:id},{session});
        if (!existing) await db.residents.insertOne(profile,{session});
        else {
          const updates:Partial<Resident> = {};
          if (existing.photo===demoPhoto) updates.photo=portraits[i];
          for (const key of Object.keys(details) as (keyof typeof details)[]) {
            if (existing[key]===undefined) updates[key]=details[key];
          }
          if (Object.keys(updates).length) await db.residents.updateOne({_id:id},{$set:updates},{session});
        }
        if (i < 2) await db.bills.updateOne({residentId:id,month:monthNow()},{$setOnInsert:{_id:randomUUID(),floor:'2',room,rent:850000,electricity:30000,entries:i === 0 ? [{id:randomUUID(),kind:'payment',amount:500000,date:today(),method:'UPI'}] : []}},{upsert:true,session});
        if (i >= 2 && i < 22) {
          const resident = existing ?? profile;
          const monthStart = new Date(monthNow()+'-01T00:00:00Z');
          for (let offset=2;offset>=0;offset--) {
            const date = new Date(monthStart);
            date.setUTCMonth(date.getUTCMonth()-offset);
            const month = date.toISOString().slice(0,7);
            if (month < resident.moveIn.slice(0,7) || (resident.moveOut && month > resident.moveOut.slice(0,7))) continue;
            const rent = resident.defaultRent;
            const payable = rent + 20000;
            // Historical bills settle in full. Current examples cover each payment state.
            const amounts = [payable,0,Math.floor(payable/2),payable+50000];
            const received = offset ? payable : amounts[i%4];
            const paidOn = offset ? [month+'-05',resident.moveIn].sort().at(-1)! : today();
            await db.bills.updateOne({residentId:id,month},{$setOnInsert:{
              _id:randomUUID(),floor:resident.floor,room:resident.room,rent,electricity:20000,
              entries:received ? [{id:randomUUID(),kind:'payment',amount:received,date:paidOn,method:'UPI',note:'Demo rent receipt'}] : [],
            }},{upsert:true,session});
          }
        }
      }
    }));
    console.log('Fictional demo data ready.');
  } else if (action === 'clear-menus' && process.argv.includes('--confirm')) {
    const accounts=await db.accounts.find({},{projection:{workspace:1,businessName:1}}).toArray();
    const workspaces=[db,...await Promise.all(accounts.map(account=>openWorkspace(db.client,account.workspace,account.businessName)))];
    const totals={weekly:0,overrides:0,daily:0};
    for (const workspace of workspaces) {
      const [weekly,overrides,daily]=await Promise.all([
        workspace.menus.deleteMany({}),workspace.overrides.deleteMany({}),workspace.dailyMenus.deleteMany({}),
      ]);
      totals.weekly+=weekly.deletedCount;
      totals.overrides+=overrides.deletedCount;
      totals.daily+=daily.deletedCount;
    }
    console.log('Cleared menu setup data: '+JSON.stringify(totals));
  } else throw new Error('Choose owner, seed, or clear-menus --confirm.');
} finally {
  await db.client.close();
}
