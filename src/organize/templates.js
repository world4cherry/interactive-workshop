// Authored level documents. These templates share the same player and authoring UI.
const surface = (id,label,x,z,w,d,y) => ({id,label,x,z,w,d,y});
const item = (id,kind,x,z,angle,support) => ({id,kind,x,z,angle,support});
const level = (title,surfaces,items,goals) => ({version:1,kind:'organize',title,surfaces,items,goals});

export const SHELF = level('层板整理', [
  surface('upper','上层',0,0,102,40,68),
  surface('lower','下层',0,0,102,40,34),
], [
  item('book-a','book',-31,1,6,'upper'),
  item('book-b','book',0,-6,-8,'upper'),
  item('book-c','book',30,4,11,'lower'),
  item('box-a','box',-24,1,5,'lower'),
  item('box-b','box',4,-1,-3,'lower'),
], [
  {id:'collect-books',type:'group',items:['book-a','book-b','book-c'],surface:'upper'},
  {id:'align-books',type:'align',items:['book-a','book-b','book-c'],surface:'upper',edge:'front',tolerance:2},
  {id:'stack-boxes',type:'stack',items:['box-a','box-b'],surface:'lower'},
]);

export const DESK = level('在家办公桌', [
  surface('desk','桌面',0,10,108,60,72),
  surface('side','侧架',72,0,34,34,56),
], [
  item('notes-a','card',-29,9,15,'desk'),
  item('notes-b','card',-12,13,-9,'desk'),
  item('notes-c','card',72,2,9,'side'),
  item('notebook','book',8,22,-7,'desk'),
  item('pen','pencil',-8,-7,21,'desk'),
  item('cup','cup',41,-9,0,'desk'),
  item('tray','tray',-34,-8,-6,'desk'),
], [
  {id:'collect-notes',type:'group',items:['notes-a','notes-b','notes-c'],surface:'desk'},
  {id:'align-notes',type:'align',items:['notes-a','notes-b','notes-c'],surface:'desk',edge:'left',tolerance:2},
]);

export const BLANK = level('空白关卡',[surface('worktop','工作台',0,0,100,60,64)],[],[]);
