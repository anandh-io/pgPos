import {z} from 'zod';
import {label,money} from './validation.js';

const clock = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/,'Use 24-hour time (HH:MM).');
const period = z.object({start:clock,end:clock});
export const placeholderPhone='0000000000';
export const phoneNumber=z.string().trim().regex(/^(?:\+?\d[\d -]{6,17}\d)?$/,'Enter a valid contact number.');
export const property = z.object({
  name:label,floors:z.number().int().min(1).max(999),advance:money,
  contact:phoneNumber.optional(),
  instructions:z.string().trim().max(500),
  times:z.object({breakfast:period,lunch:period,dinner:period}),
}).refine(({times:t})=>t.breakfast.start<t.breakfast.end && t.breakfast.end<=t.lunch.start &&
  t.lunch.start<t.lunch.end && t.lunch.end<=t.dinner.start && t.dinner.start<t.dinner.end,
  'Enter non-overlapping meal times in order from tiffin through dinner.');
export const defaults = {
  name:'Annapurana PG, Taramani',floors:1,advance:0,contact:'',
  instructions:'Please take only what you’ll eat. If you’ll miss a meal, submit a request so the kitchen can prepare the right amount.',
  times:{breakfast:{start:'07:30',end:'09:30'},lunch:{start:'12:30',end:'14:30'},dinner:{start:'19:30',end:'21:30'}},
};
