// One encounter can contain several beats. A gap shorter than two samples
// during a hand-off is not a second encounter.
export function summarize(frames,seconds) {
  const sample=frames.filter(row=>row.at<=seconds*1000);
  let last,firstMs=null,quiet=0,longest=0,since=null,repeats=0,adjacent=0;
  let links=0,blocked=0,overlap=0,prev=0,largestGap=0;
  const events=[];
  for(const {at,key,who,links:n,blocked:b,overlap:m} of sample) {
    largestGap=Math.max(largestGap,at-prev);
    prev=at;
    links+=n; blocked+=b; overlap+=Number(m);
    if(!key) {
      quiet++;
      since??=at;
      continue;
    }
    if (since!==null) longest=Math.max(longest,at-since);
    if(!last || (since!==null && at-since>=200)) {
      firstMs??=at;
      if(last && last.who===who && who) {
        adjacent++;
        if(last.key===key)repeats++;
      }
      last={at,who,key};
      events.push(last);
    }
    since=null;
  }
  const end=seconds*1000;
  largestGap=Math.max(largestGap,end-prev);
  if (since!==null) longest=Math.max(longest,end-since);
  return {seconds,firstMs,count:events.length,repeats,adjacent,quietPct:Math.round(1000*quiet/Math.max(sample.length,1))/10,
    longest,largestGap,overlap,blocked,links,events};
}
