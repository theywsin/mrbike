const formatter = new Intl.DateTimeFormat("en-US-u-ca-persian-nu-latn", {year:"numeric", month:"numeric", day:"numeric", timeZone:"UTC"});
export function persianToIso(input) {
  const clean = String(input).trim().replace(/[۰-۹]/g,c=>String(c.charCodeAt(0)-1776)).replace(/[٠-٩]/g,c=>String(c.charCodeAt(0)-1632));
  if (!/^1[34]\d{2}[/-]\d{1,2}[/-]\d{1,2}$/.test(clean)) return null;
  const [year,month,day]=clean.split(/[/-]/).map(Number);
  const approx=Date.UTC(year+621,2,20)+(Math.min(month-1,6)*31+Math.max(month-7,0)*30+day-1)*86400000;
  for(let delta=-2;delta<=2;delta++){
    const date=new Date(approx+delta*86400000);
    const parts=Object.fromEntries(formatter.formatToParts(date).map(p=>[p.type,+p.value]));
    if(parts.year===year && parts.month===month && parts.day===day)return date.toISOString().slice(0,10);
  }
  return null;
}
