import {mealKeys,type PropertySettings} from './types';

const formatDay = new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Kolkata'});
const clock = new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Kolkata',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});

export function mealWindow(times:PropertySettings['times'],now = new Date()) {
  const day = formatDay.format(now);
  const tomorrow = formatDay.format(new Date(now.getTime()+86_400_000));
  const time = clock.format(now);
  const next = mealKeys.findIndex(meal=>time<times[meal].end);
  const first = next<0 ? mealKeys.length : next;
  const slots = mealKeys.map((_,index)=>{
    const offset = first+index;
    const isToday = offset < mealKeys.length;
    return {meal:mealKeys[offset % mealKeys.length],day:isToday ? day : tomorrow,isToday};
  });
  return {day,tomorrow,slots};
}

export function skipWindow(day:string, period:{start:string;end:string}, now:number) {
  const start=Date.parse(day+'T'+period.start+':00+05:30');
  const end=Date.parse(day+'T'+period.end+':00+05:30');
  const cutoff=start-4*3600000;
  const status=now<=cutoff ? 'Open' : now<start ? 'Requests closed' : now<end ? 'In progress' : 'Completed';
  const deadline=new Intl.DateTimeFormat('en-IN',{timeZone:'Asia/Kolkata',weekday:'short',hour:'numeric',minute:'2-digit'}).format(cutoff);
  return {status,deadline} as const;
}
