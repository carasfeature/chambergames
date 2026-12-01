import * as T from './vendor/three.module.js';
const posterImages=new Map();
export function drawChristmasPoster(c,w,h,index,onUpdate=()=>{}){
 const designs=[
  {asset:'store/turkey',bg:'#6b2831',accent:'#dca354',lines:['TURKEY','ON TOUR'],tag:'CANAL ST / CHAMBER GAMES'},
  {asset:'store/pumpkin',bg:'#243e38',accent:'#dc8c49',lines:['PUMPKIN','PAST SEASON'],tag:'CANAL ST / CHAMBER GAMES'},
  {asset:'store/krispy',bg:'#6b2831',accent:'#e6b54f',lines:['ALL I WANT','IS FRIES'],tag:'CANAL ST / CHAMBER GAMES'},
  {asset:'store/eloise-illustrated',bg:'#303b48',accent:'#c5a377',lines:['NO SLEEP','TILL CANAL'],tag:'CANAL ST / CHAMBER GAMES'},
  {asset:'christina-clown',bg:'#37302b',accent:'#dca354',lines:['SLEIGH','ALL DAY'],tag:'SUBWAY HOPPERS / CHAMBER GAMES'},
  {asset:'amber-halloween',bg:'#403348',accent:'#d3a96b',lines:['NAUGHTY','LIST EXPRESS'],tag:'SUBWAY HOPPERS / CHAMBER GAMES'}
 ];
 const d=designs[index];
 function paint(){
  c.clearRect(0,0,w,h);c.save();c.scale(w/1024,h/512);
  c.fillStyle='#302c27';c.fillRect(22,20,980,480);c.fillStyle=d.bg;c.fillRect(30,28,964,456);
  // Screen-printed stripes and halftone give these the feel of subway campaign posters.
  c.save();c.beginPath();c.rect(30,28,964,456);c.clip();
  c.fillStyle=d.accent;c.beginPath();c.moveTo(700,28);c.lineTo(994,28);c.lineTo(994,484);c.lineTo(490,484);c.closePath();c.fill();
  c.globalAlpha=.16;c.fillStyle='#261b18';for(let y=40;y<490;y+=15)for(let x=515;x<1000;x+=15){c.beginPath();c.arc(x,y,2.4,0,Math.PI*2);c.fill();}c.globalAlpha=1;
  c.strokeStyle=d.accent;c.lineWidth=2;c.beginPath();c.moveTo(63,103);c.lineTo(485,103);c.stroke();
  c.fillStyle='#f4e3c0';c.textAlign='left';c.font='bold 21px Arial';c.fillText(d.tag,63,78);
  c.font='900 68px Arial';d.lines.forEach((line,i)=>c.fillText(line,62,210+i*79,495));
  c.fillStyle=d.accent;c.fillRect(62,332,300,51);c.fillStyle=d.bg;c.font='900 28px Arial';c.fillText('CHRISTMAS EXPRESS',76,366,273);
  c.fillStyle='#f4e3c0';c.font='bold 19px Arial';c.fillText('CHRISTINA + AMBER',63,452);
  const img=posterImages.get(d.asset);
  if(img?.complete&&img.naturalWidth){const scale=Math.min(490/img.naturalWidth,429/img.naturalHeight);const iw=img.naturalWidth*scale,ih=img.naturalHeight*scale;c.drawImage(img,756-iw/2,484-ih,iw,ih);}
  c.restore();c.restore();onUpdate();
 }
 let img=posterImages.get(d.asset);
 if(!img){img=new Image();posterImages.set(d.asset,img);img.src=new URL('./assets/'+d.asset+'.png',import.meta.url).href;}
 if(!img.complete)img.addEventListener('load',paint,{once:true});
 paint();
}

export function decorateTunnel(sections, performanceMode) {
 const canvas = document.createElement('canvas');
 canvas.width = 512;
 canvas.height = 128;
 const ctx = canvas.getContext('2d');
 for (let x = 0; x < 512; x += 4) {
  const y = 30 + 54 * Math.sin(Math.PI * x / 512);
  ctx.strokeStyle = ['#143425','#28623b','#407344'][x % 3];
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x, y - 10);
  ctx.lineTo(x + 14, y + 9);
  ctx.lineTo(x - 5, y + 12);
  ctx.stroke();
  if (x % 24 === 0) {
   ctx.fillStyle = '#ffdda0';
   ctx.shadowColor = '#ffc76e';
   ctx.shadowBlur = 12;
   ctx.beginPath();
   ctx.arc(x, y + 8, 3.5, 0, Math.PI * 2);
   ctx.fill();
   ctx.shadowBlur = 0;
  }
 }
 const map = new T.CanvasTexture(canvas);
 map.colorSpace = T.SRGBColorSpace;
 const material = new T.MeshBasicMaterial({map, transparent:true, alphaTest:.15});
 const garland = new T.PlaneGeometry(10, 1.15);
 const decoration = document.createElement('canvas');
 decoration.width = decoration.height = 256;
 const art = decoration.getContext('2d');
 for (let i = 0; i < 80; i++) {
  const angle = i * Math.PI / 40;
  art.fillStyle = ['#1a562f','#36783e','#529947'][i % 3];
  art.beginPath();
  art.ellipse(128 + 80 * Math.cos(angle), 128 + 80 * Math.sin(angle), 19, 13, angle, 0, Math.PI * 2);
  art.fill();
 }
 for (let i = 0; i < 12; i++) {
  art.beginPath();
  art.fillStyle = i % 2 ? '#f5cf72' : '#dc3849';
  art.arc(128 + 80 * Math.cos(i * .524),128 + 80 * Math.sin(i * .524),8,0,Math.PI * 2);
  art.fill();
 }
 art.fillStyle = '#d42543';
 for (const side of [-1,1]) {
  art.beginPath();
  art.ellipse(128 + side * 32,62,34,18,side * .33,0,Math.PI * 2);
  art.fill();
 }
 art.fillRect(118,54,20,20);
 const wreathMap = new T.CanvasTexture(decoration);
 wreathMap.colorSpace = T.SRGBColorSpace;
 const wreathMaterial = new T.MeshBasicMaterial({map:wreathMap, transparent:true, alphaTest:.2, side:T.DoubleSide});
 const wreathGeometry = new T.PlaneGeometry(2.4,2.4);
 const stripes = document.createElement('canvas');
 stripes.width = 64;
 stripes.height = 512;
 const ribbon = stripes.getContext('2d');
 ribbon.fillStyle = '#fff0d3';
 ribbon.fillRect(0,0,64,512);
 ribbon.fillStyle = '#b9203b';
 for (let y = -40; y < 512; y += 58) {
  ribbon.beginPath();
  ribbon.moveTo(0,y);
  ribbon.lineTo(64,y+28);
  ribbon.lineTo(64,y+52);
  ribbon.lineTo(0,y+24);
  ribbon.fill();
 }
 const stripeMap = new T.CanvasTexture(stripes);
 stripeMap.colorSpace = T.SRGBColorSpace;
 const stripeMaterial = new T.MeshBasicMaterial({map:stripeMap,side:T.DoubleSide});
 const stripeGeometry = new T.PlaneGeometry(.31,5.1);
 const snow = [];
 const flake = document.createElement('canvas');
 flake.width = flake.height = 128;
 const crystal = flake.getContext('2d');
 crystal.translate(64,64);
 crystal.lineCap = 'round';
 crystal.lineJoin = 'round';
 for (const [color, width] of [['#426477',10], ['#ffffff',5]]) {
  crystal.strokeStyle = color;
  crystal.lineWidth = width;
  for (let arm = 0; arm < 6; arm++) {
   crystal.beginPath();
   crystal.moveTo(0,0);
   crystal.lineTo(0,-55);
   for (const [joint, tip, spread] of [[-21,-34,14],[-36,-47,10]]) {
    crystal.moveTo(-spread,tip);
    crystal.lineTo(0,joint);
    crystal.lineTo(spread,tip);
   }
   crystal.stroke();
   crystal.rotate(Math.PI / 3);
  }
 }
 const snowMaterial = new T.PointsMaterial({
  color:'#ffffff', size:.64, map:new T.CanvasTexture(flake), transparent:true, alphaTest:.25, depthWrite:false
 });
 const driftMaterial = new T.MeshStandardMaterial({color:'#e4eef0', roughness:1, side:T.DoubleSide});
 const driftVertices = [];
 const driftIndices = [];
 for (let step = 0; step <= 24; step++) {
  const edge = .27 + .08 * Math.sin(step * Math.PI / 6) ** 2;
  const height = .08 + .1 * Math.sin(step * Math.PI / 8) ** 2;
  driftVertices.push(5.7-edge,.225,-step, 6.05,.235+height,-step, 6.52,.23,-step);
  if (!step) continue;
  const row = step * 3;
  for (let i = row - 3; i < row - 1; i++) driftIndices.push(i,i+1,i+3,i+1,i+4,i+3);
 }
 const driftGeometry = new T.BufferGeometry();
 driftGeometry.setAttribute('position',new T.Float32BufferAttribute(driftVertices,3));
 driftGeometry.setIndex(driftIndices);
 driftGeometry.computeVertexNormals();
 // One continuous snow bed per section, beneath the rails and sleepers.
 const trackSnow = new T.PlaneGeometry(11, 24);
 trackSnow.rotateX(-Math.PI / 2);
 sections.forEach(section => {
  for (const side of [-1, 1]) {
   const drift = new T.Mesh(driftGeometry, driftMaterial);
   drift.scale.x = side;
   section.add(drift);
   for (const z of [-7, -19]) {
    const mesh = new T.Mesh(garland, material);
    mesh.position.set(side * 6.26, 5.65, z);
    mesh.rotation.y = -side * Math.PI / 2;
    section.add(mesh);
   }
   for (const z of [-1, -13]) {
    const candy = new T.Mesh(stripeGeometry, stripeMaterial);
    candy.position.set(side * 6.21, 3.25, z);
    candy.rotation.y = -side * Math.PI / 2;
    section.add(candy);
    const wreath = new T.Mesh(wreathGeometry, wreathMaterial);
    wreath.position.set(side * 5.65, 5.15, z);
    section.add(wreath);
   }
  }
  const snowBed = new T.Mesh(trackSnow, driftMaterial);
  snowBed.position.set(0, -.085, -12);
  section.add(snowBed);
  const geometry = new T.BufferGeometry();
  const positions = new Float32Array(performanceMode ? 108 : 216);
  geometry.setAttribute('position', new T.BufferAttribute(positions, 3));
  geometry.boundingSphere = new T.Sphere(new T.Vector3(0,3,-12),14);
  section.add(new T.Points(geometry, snowMaterial));
  snow.push(geometry.attributes.position);
 });
 return (time) => {
  for (const [sectionIndex, attribute] of snow.entries()) {
   for (let i = 0; i < attribute.count; i++) {
    const phase = i * 2.399 + sectionIndex;
    const progress = (i * .618 + sectionIndex * .137 + time * (.15 + i % 4 * .025)) % 1;
    const direction = sectionIndex % 2 ? -1 : 1;
    const height = .12 + .48 * Math.sin(Math.PI * progress) + .08 * Math.sin(phase + time * 4);
    attribute.setXYZ(i, direction * (progress * 12 - 6), height, -(i * 3.71 + sectionIndex * 1.73 + time * .42) % 24);
   }
   attribute.needsUpdate = true;
  }
 };
}
