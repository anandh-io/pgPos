import {z} from 'zod';
import {today} from './domain.js';
export const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(value => {
  const parsed = new Date(value + 'T00:00:00Z');
  return !Number.isNaN(parsed.valueOf()) && parsed.toISOString().slice(0,10) === value;
}, 'Enter a valid date.');
export const month = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/);
export const money = z.number().int().min(0).max(100_000_000);
export const label = z.string().trim().min(1).max(100);
export const note = z.string().trim().max(500);
export const reason = note.min(1);
export const photo = z.string().max(1_500_000).regex(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/)
  .refine(value => {
    const [mime,encoded] = value.split(',');
    if (!encoded || encoded.length % 4 !== 0) return false;
    const header = Buffer.from(encoded.slice(0,16),'base64');
    if (mime === 'data:image/jpeg;base64') return header.subarray(0,3).toString('hex') === 'ffd8ff';
    if (mime === 'data:image/png;base64') return header.subarray(0,8).toString('hex') === '89504e470d0a1a0a';
    return header.toString('ascii',0,4) === 'RIFF' && header.toString('ascii',8,12) === 'WEBP';
  },'Choose a JPEG, PNG or WebP photo.');
const phone = z.string().trim().regex(/^\+?[\d -]{8,19}$/).refine(value=>/^\+?\d{8,15}$/.test(value.replace(/[ -]/g,'')),'Enter a valid mobile number.');
export const pin = z.string().regex(/^\d{4}$/,'Enter exactly four digits.');
export const loginPhone = phone.transform(value=>value.replace(/[+ -]/g,'').replace(/^91(?=\d{10}$)/,''));
export const profile = z.object({
  customFields:z.array(z.object({name:label,value:reason})).refine(fields=>
    new Set(fields.map(field=>field.name.toLowerCase())).size===fields.length,'Use a different name for each custom field.').optional(),
  name:label, phone:loginPhone, photo:photo.optional(),
  aadhaar:z.string().regex(/^\d{12}$/,'Enter the 12-digit Aadhaar number.').optional(), emergencyPhone:phone.optional(), occupation:z.enum(['Work','Student','Others']).optional(),
  address:reason, idType:z.enum(['Aadhaar (voluntary)','Voter ID','Driving licence','Passport','Other']).default('Other'),
  idStatus:z.enum(['Pending','Verified']).default('Pending'), verifiedOn:date.optional(),
  floor:label, room:label, moveIn:date, defaultRent:money.optional(), advance:money,
  bed:label.optional(), alternatePhone:phone.optional(), emergency:note.optional(),
  workplace:note.optional(), notes:note.optional(), moveOut:date.optional(),
}).superRefine((p,ctx) => {
  if (p.idStatus === 'Verified' && !p.verifiedOn) ctx.addIssue({code:'custom',path:['verifiedOn'],message:'Enter the verification date.'});
  if (p.verifiedOn && p.verifiedOn > today()) ctx.addIssue({code:'custom',path:['verifiedOn'],message:'Verification date cannot be in the future.'});
  if (p.moveOut && p.moveOut < p.moveIn) ctx.addIssue({code:'custom',path:['moveOut'],message:'Move-out must follow move-in.'});
});
const meal = z.string().trim().min(1).max(200).nullable();
export const menu = z.object({breakfast:meal,lunch:meal,dinner:meal});
export const pagination = z.object({page:z.coerce.number().int().min(1).max(100000).default(1)});
