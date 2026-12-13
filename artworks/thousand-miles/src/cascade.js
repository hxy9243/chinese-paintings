import * as THREE from 'three';

// A ravine follows the tip of the long eastern shelf. Stations are ordered
// downstream [z, x, bed elevation, half width]. The same section is used for
// sculpting the ground and for placing the narrow ribbons of flowing water.
const bed=[
 [-36,247,20,1],[-29,240,19,1.4],[-24,234,18.8,1.6],[-19,232,18,1.1],
 [-16,227,15.8,1.25],[-13,226,15.6,1.45],[-11,225,11,1.7],[-8,222,10.6,2],
 [-6,222,7.5,2.3],[-3,221,7.2,2.1],[-1,221,4.7,2.5],[2,220,4.3,2.6],
 [4,218,2,2.8],[8,211,1.3,1.9],[11,206,.9,1.1],[16,201,.66,1.14],
 [22,194,.43,1.18],[28,190,.28,1.26],[34,186,.13,1.4],[39,183,-.4,1.6],
 [46,180,-1,1.5]
];
const {lerp,smoothstep}=THREE.MathUtils;
export function section(z){
 const j=bed.findIndex(p=>p[0]>=z),a=bed[Math.max(0,j-1)],b=bed[j];
 const t=(z-a[0])/(b[0]-a[0]||1);
 const prev=bed[Math.max(0,j-2)],next=bed[Math.min(bed.length-1,j+1)];
 const slope=(p,q)=>(q[1]-p[1])/(q[0]-p[0]||1)*(b[0]-a[0]);
 const center=lerp(a[1],b[1],smoothstep(t,0,1))+t*(1-t)*((1-t)*slope(prev,b)-t*slope(a,next));
 return {center:center+.23*Math.sin(z*.77),width:lerp(a[3],b[3],t),
  height:lerp(a[2],b[2],smoothstep(t,0,1))};
}
export function ravine(x,z,h){
 if(x<157||x>270||z<bed[0][0]||z>bed.at(-1)[0])return h;
 const {center,width,height}=section(z),d=Math.abs(x-center);
 const bank=smoothstep(d,width*.76,width+2.7);
 const ledge=height+bank*(.78+Math.min(5,height*.31)*(.76+.22*Math.cos(z*1.5+x*.6)));
 const range=width+6+Math.max(0,height)*.65;
 return lerp(h,ledge,(1-smoothstep(d,width+1,range))*smoothstep(z,-36,-27));
}
export function cascade(material,ground){
 const positions=[],uv=[],indices=[];
 const n=300,m=15;
 for(let i=0;i<=n;i++){
  const z=lerp(-29,46,i/n),{center,width}=section(z);
  for(let j=0;j<=m;j++){
   const x=center+(2*j/m-1)*width*(1+.08*Math.sin(3*z));
   const y=ground(x,z)+.107+.029*Math.sin(4*x+2*z)-.55*(1-smoothstep(z,-29,-27));
   positions.push(x,y,z);uv.push(j/m,z);
   const a=i*(m+1)+j;
   if(i&&j)indices.push(a-m-2,a-1,a,a-m-2,a,a-m-1);
  }
 }
 const g=new THREE.BufferGeometry();
 g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
 g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
 g.setIndex(indices);g.computeVertexNormals();
 const mesh=new THREE.Mesh(g,material);mesh.name='Stepped brook of the eastern ravine';
 return mesh;
}
