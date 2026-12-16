export const today = () => new Intl.DateTimeFormat('sv-SE', {timeZone:'Asia/Kolkata'}).format(new Date());
export const monthNow = () => today().slice(0, 7);
export const days = ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'] as const;
export const meals = ['breakfast','lunch','dinner'] as const;
export type Menu = Record<typeof meals[number], string | null>;
export type Profile = {
  standardRent?:number;
  customFields?:{name:string;value:string}[];
  residentCode?:string;
  name:string; phone:string; photo:string; address:string; idType:string; idStatus:string;
  aadhaar?:string; aadhaarLast4?:string; pinHash?:string; occupation?:string; emergencyPhone?:string; verifiedOn?:string; floor:string; room:string; moveIn:string; defaultRent:number;
  advance:number; bed?:string; alternatePhone?:string; emergency?:string;
  workplace?:string; notes?:string; moveOut?:string;
  statusHistory?:{status:'active'|'inactive';start:string;end?:string}[];
};
export type Entry = {
  id:string; kind:'paidEdit'|'balanceEdit'|'payment'|'reversal'|'apply'|'adjustment'|'refund'|'advance';
  amount:number; date:string; recordedAt?:string; method?:string; note?:string; reverses?:string;
};
export type Resident = Omit<Profile,'photo'|'advance'> & {
  _id:string; photo:string; ledger:Entry[]; revision:number;
};
export type Bill = {
  standardRent?:number;
  paymentMode?:'Cash'|'Bank'|'Hybrid';
  _id:string; residentId:string; month:string; floor:string; room:string;
  rent:number; electricity:number; customCharges?:{id:string;title:string;amount:number}[]; entries:Entry[];
};
export type Receipt = {
  _id:string;workspace:string;residentId:string;month:string;invoiceNumber:string;issuedAt:string;shareUrl:string;
  business:{ownerName?:string;businessName:string;address1?:string;address2?:string;city?:string;state?:string;phoneNumber?:string;profileImage?:string};
  resident:{residentCode?:string;name:string;phone:string;room:string;floor:string};
  bill:{rent:number;electricity:number;customCharges:{title:string;amount:number}[];payable:number;collected:number;advanceApplied:number;balance:number;status:string;
    entries:{id:string;kind:string;amount:number;date:string;method?:string}[]};
};
export function summarize(bills: Bill[]) {
  return [...bills].sort((a,b) => a.month.localeCompare(b.month)).map(bill => {
    const sum = (kind:Entry['kind']) => bill.entries.filter(e => e.kind === kind).reduce((n,e) => n + e.amount, 0);
    const collected = sum('payment') - sum('reversal') + sum('paidEdit');
    const advanceApplied = sum('apply');
    const adjustments = sum('adjustment');
    const customCharges = (bill.customCharges ?? []).reduce((n,charge)=>n+charge.amount,0);
    const charges = bill.rent + bill.electricity + customCharges + adjustments;
    const payable = charges;
    const balance = payable - collected - advanceApplied + sum('balanceEdit');
    const status = balance <= 0 ? 'Paid' : collected + advanceApplied > 0 ? 'Partly paid' : 'Unpaid';
    return {...bill, opening:0, charges, adjustments, collected, advanceApplied, payable, balance, status};
  });
}
export function advanceSummary(resident: Resident, bills: Bill[]) {
  const received = resident.ledger.filter(e => e.kind === 'advance').reduce((n,e) => n + e.amount,0);
  const refunded = resident.ledger.filter(e => e.kind === 'refund').reduce((n,e) => n + e.amount,0);
  const applied = bills.flatMap(b => b.entries).filter(e => e.kind === 'apply').reduce((n,e) => n + e.amount,0);
  return {received, refunded, applied, available:received - refunded - applied};
}
export function resolveMenu(date:string, versions:{effective:string; week:Menu[]}[], override?:Partial<Menu>):Menu {
  const version = versions.filter(v => v.effective <= date).sort((a,b) => b.effective.localeCompare(a.effective))[0];
  const weekday = (new Date(date + 'T00:00:00Z').getUTCDay() + 6) % 7;
  return {...(version?.week[weekday] ?? {breakfast:null,lunch:null,dinner:null}),...override};
}
export const eligible = (resident:Resident, month:string) =>
  resident.moveIn.slice(0,7) <= month && month <= monthNow();
