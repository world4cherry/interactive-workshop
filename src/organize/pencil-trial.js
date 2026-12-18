export const PENCIL_TRIAL={
 version:1,kind:'organize',title:'三支笔 · 手感试摆',
 surfaces:[{id:'desk',label:'工作台',x:0,z:0,w:76,d:46,y:68}],
 items:[
  {id:'pencil-a',kind:'pencil',x:-12,z:-6,angle:0,support:'desk'},
  {id:'pencil-b',kind:'pencil',x:-10,z:-2.4,angle:0,support:'desk'},
  {id:'pencil-c',kind:'pencil',x:16,z:9,angle:14,support:'desk'}
 ],
 goals:[
  {id:'line-up',type:'align',items:['pencil-a','pencil-b','pencil-c'],surface:'desk',edge:'left',tolerance:1.8,orientation:true,spacing:true},
  {id:'side-by-side',type:'group',items:['pencil-a','pencil-b','pencil-c'],surface:'desk',tolerance:5}
 ]
};
