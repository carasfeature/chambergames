export const SKINS=[
 {id:'christina',name:'Christina',file:'christina-main',price:0,starter:true},
 {id:'amber',name:'Amber',file:'amber-main',price:0,starter:true},
 {id:'ChristinaNovember',name:'Turkey Christina',file:'christina-turkey',photo:'store/turkey',price:0},
 {id:'AmberNovember',name:'Pumpkin Amber',file:'amber-pumpkin',photo:'store/pumpkin',price:0},
 {id:'ElfChristina',name:'Elf Christina',file:'elf-christina',photo:'store/elf-christina',price:0},
 {id:'SnowmanAmber',name:'Snowman Amber',file:'snowman-amber',photo:'store/snowman-amber',price:0},
 {id:'ChristmasLizard',name:'Lizard Darcy',file:'christmas-lizard',photo:'store/christmas-lizard',price:0},
 {id:'Ebby',name:'Grinch Ebby',file:'ebby',photo:'store/ebby',price:0},
 {id:'Krispy',name:'Krispy',file:'krispy',photo:'store/krispy',price:0},
 {id:'Eloise',name:'Eloise',file:'eloise',photo:'store/eloise-illustrated',price:0},
 {id:'ChristinaOctober',name:'Halloween Christina',file:'christina-clown',price:0},
 {id:'AmberOctober',name:'Halloween Amber',file:'amber-halloween',price:0}
];
export const skinById=id=>SKINS.find(s=>s.id===id);
