// Original "Pagi di Lembah" loop. No external melodies, recordings, or samples.
// node scripts/compose-konsep-lama.mjs /tmp/pagi.wav
import {writeFileSync} from 'node:fs';
const hz=32000,beat=60/86,bars=16,frames=Math.round(hz*beat*4*bars);
const l=new Float32Array(frames),r=new Float32Array(frames),tau=2*Math.PI;
const chords=[[50,57,62,64,66],[47,54,59,62,66],[43,50,55,57,59],[45,52,57,62,64],
 [50,57,62,66,69],[47,54,59,61,66],[43,50,55,59,62],[45,52,57,61,64],
 [47,54,59,62,66],[43,50,55,59,62],[50,57,62,64,66],[45,52,57,59,64],
 [43,50,55,57,62],[47,54,59,62,66],[45,52,57,61,64],[50,57,62,66,69]];
const lead=[[62,66,64],[62,59],[57,62,64],[61,57],[66,69,71],[69,66],[62,64,66],[64,61],
 [59,66,64],[62,59,57],[57,62,66],[64,61],[59,62,67],[66,62],[64,61,59],[57,62]];
function note(start,midi,len,amp,pan,kind) {
 const first=Math.round(start*hz*beat),freq=440*2**((midi-69)/12);
 const dur=len*beat,attack=kind===2?.09:.016;
 const left=Math.sqrt((1-pan)/2),right=Math.sqrt((1+pan)/2);
 for(let j=0;j<Math.min(frames,Math.round(hz*dur));j++){
  const t=j/hz,k=(first+j)%frames,f=t*freq*tau;
  const env=Math.min(1,t/attack)*Math.min(1,(dur-t)/.16)*
   Math.exp(-t*(kind===2?1.32:kind===1?2.05:3.7));
  const v=kind===2
   ?Math.sin(f+.18*Math.sin(2.4*tau*t))*.78+.17*Math.sin(f*2)+.06*Math.sin(f*3)
   :kind===1
    ?Math.sin(f)*.76+.18*Math.sin(f*2.007)*Math.exp(-3*t)+.075*Math.sin(f*4.11)*Math.exp(-9*t)
    :.71*Math.sin(f)+.19*Math.sin(f*2.006)+.08*Math.sin(f*3.01)*Math.exp(-4*t)+.08*Math.sin(f*5.71)*Math.exp(-12*t);
  l[k]+=left*v*env*amp;r[k]+=right*v*env*amp;
 }
}
for(let bar=0;bar<bars;bar++){
 const a=bar*4,c=chords[bar],melody=lead[bar];
 note(a,c[0],3.8,.14,-.13,1);
 note(a+2.66,c[1],1.36,.063,.13,1);
 for(const [j,off] of [.19,.79,1.48,2.17,2.84,3.49].entries()){
  if(j===4&&bar%4===3)continue;
  note(a+off,c[[2,3,4,2,3,1][j]],1.3,.071+(j%2)*.015,(j%2?.26:-.30),0);
 }
 for(const [j,p] of melody.entries()){
  const off=[.51,1.67,2.90][j],duration=j===melody.length-1?1.42:.88;
  note(a+off,p,duration,.101,.12,2);
  note(a+off+.31,p,duration*.76,.018,-.4,2);
 }
}
const wav=Buffer.alloc(44+frames*4);
wav.write('RIFF');wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);
wav.writeUInt16LE(1,20);wav.writeUInt16LE(2,22);wav.writeUInt32LE(hz,24);wav.writeUInt32LE(hz*4,28);
wav.writeUInt16LE(4,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(frames*4,40);
for(let i=0;i<frames;i++) {
 wav.writeInt16LE(Math.round(Math.tanh(2.55*l[i])*25000),44+i*4);
 wav.writeInt16LE(Math.round(Math.tanh(2.55*r[i])*25000),46+i*4);
}
writeFileSync(process.argv[2],wav);
