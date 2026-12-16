export const mealKeys = ['breakfast','lunch','dinner'] as const;
export const dayNames = ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
export type Food = {_id:string;text:string;photoId:string};
export type Menu = Record<typeof mealKeys[number],string|null>;
export type DayMenu = {date:string;meals:Menu;foodIds?:Partial<Record<keyof Menu,string>>;photos?:Partial<Record<keyof Menu,string>>;types?:Partial<Record<keyof Menu,string>>;override:Partial<Menu>};
export type WeeklyMenu = {details?:Partial<Record<keyof Menu,{type?:string;photoId?:string;foodId?:string}>>[];effective?:string;scheduled:string[];week:Menu[]};
export type Person = {
  standardRent?:number;
  customFields?:{name:string;value:string}[];
  residentCode?:string;
  _id:string;name:string;phone:string;address:string;idType:string;idStatus:string;aadhaar?:string;hasPin?:boolean; occupation?:string; emergencyPhone?:string; verifiedOn?:string;
  floor:string;room:string;moveIn:string;defaultRent:number;moveOut?:string;bed?:string;
  alternatePhone?:string;emergency?:string;workplace?:string;notes?:string;hasPhoto?:boolean;
  statusHistory?:{status:'active'|'inactive';start:string;end?:string}[];
};
export type Entry = {id:string;kind:'paidEdit'|'balanceEdit'|'payment'|'reversal'|'apply'|'adjustment'|'advance'|'refund';amount:number;date:string;recordedAt?:string;note?:string;method?:string;reverses?:string};
export type Bill = {
  standardRent?:number;
  paymentMode?:'Cash'|'Bank'|'Hybrid';
  _id:string;month:string;floor:string;room:string;rent:number;electricity:number;customCharges?:{id:string;title:string;amount:number}[];entries:Entry[];
  opening:number;adjustments:number;payable:number;collected:number;advanceApplied:number;balance:number;status:string;
};
export type Detail = Person & {ledger:Entry[];advance:{available:number;received:number;refunded:number;applied:number};bills:Bill[]};
export type Paged<T> = {items:T[];count:number;page:number;pages:number};
export type RentRow = {person:Pick<Person,'_id'|'name'|'floor'|'room'|'defaultRent'>;floor:string;room:string;bill?:Bill;status:string;opening:number};
export type Report = Paged<RentRow> & {floors:string[];rooms:string[];totals:{paid:number;partial:number;unpaid:number;missing:number;collected:number;due:number}};

export type PropertySettings = {
  name:string;floors:number;advance:number;contact:string;address2?:string;city?:string;instructions:string;
  times:Record<typeof mealKeys[number],{start:string;end:string}>;
};
