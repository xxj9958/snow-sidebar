'use strict';
const PulseCost=(()=>{
  const fields=['normal','read','write','output'];
  const key=(p,m)=>p+' · '+m;
  const defaults={'evai · gpt-6.3-astra':[8,0.4,10,40]};
  function valid(a){return Array.isArray(a)&&a.length===4&&a.every(n=>Number.isFinite(n)&&n>=0&&n<1e7)}
  function sum(rows,rates){
    let dollars=0,missing=0,total=0;
    const counters=fields.map(()=>0),costs=fields.map(()=>0);
    for(const r of rows){
      const prices=rates[key(r.provider,r.model)];
      total+=r.total;
      if(!valid(prices))missing++;
      fields.forEach((k,i)=>{
        counters[i]+=r[k];
        if(valid(prices)){
          const c=r[k]*prices[i]/1e6;
          costs[i]+=c;dollars+=c;
        }
      });
    }
    return {total,dollars,missing,counters,costs};
  }
  return {key,defaults,valid,sum};
})();
if(typeof module!=='undefined')module.exports=PulseCost;
