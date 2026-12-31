import {clamp} from './engine.js';

export class Soundscape {
  constructor(){ this.muted=false; this.next=0; }
  select(file) {
    if(this.file===file)return;
    this.file=file;
    if(this.audio){this.audio.pause();this.audio.removeAttribute('src');this.audio.load();}
    const song=this.audio=new Audio();
    song.loop=true;song.preload='auto';song.volume=.67;
    song.addEventListener('error',()=>{if(this.audio===song)this.available=false;});
    song.addEventListener('playing',()=>{if(this.audio===song)this.available=true;});
    song.addEventListener('waiting',()=>{if(this.audio===song)this.available=false;});
    this.available=false;song.src=new URL('../music/'+file,import.meta.url).href;
    this.resumeSong();
  }
  resumeSong(){
    if(this.audio&&this.ctx&&!this.muted&&this.audio.paused&&!this.audio.error&&!document.hidden)
      this.audio.play().catch(()=>{this.available=false;});
  }
  visibility(){
    if(this.muted||document.hidden){this.audio?.pause();this.ctx?.suspend().catch(()=>{});}
    else if(this.ctx)this.unlock();
  }
  unlock() {
    if(this.muted)return;
    this.resumeSong();
    if(this.ctx) {this.ctx.resume().catch(()=>{});return;}
    const Context=window.AudioContext||window.webkitAudioContext;
    if(!Context)return;
    const ctx=this.ctx=new Context();
    const gain=(to,value)=>{
      const node=ctx.createGain();node.gain.value=value;node.connect(to);return node;
    };
    const limiter=ctx.createDynamicsCompressor();limiter.connect(ctx.destination);
    const bus=this.bus=gain(limiter,0);
    const loop=ctx.createBuffer(1,Math.floor(ctx.sampleRate*3.5),ctx.sampleRate);
    const samples=loop.getChannelData(0);
    for(let i=0;i<samples.length;i++) samples[i]=Math.random()*2-1;
    const noise=(type,freq,Q)=>{
      const src=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),volume=gain(bus,0);
      src.buffer=loop;src.loop=true;
      filter.type=type;filter.frequency.value=freq;filter.Q.value=Q;
      src.connect(filter);filter.connect(volume);src.start(0,Math.random()*2);
      return {source:src,frequency:filter.frequency,level:volume.gain};
    };
    this.roll=noise('bandpass',640,.86);this.grit=noise('highpass',2400,.4);
    this.wind=noise('lowpass',320,.24);
    this.hub=gain(bus,0);
    this.motor=gain(bus,0);
    this.voices=[];
    for(const type of ['sawtooth','triangle']){
      const osc=ctx.createOscillator(),tone=ctx.createBiquadFilter();
      tone.type='lowpass';tone.frequency.value=370;
      osc.type=type;osc.connect(tone);tone.connect(this.motor);osc.start();
      this.voices.push({osc,tone});
    }
    this.pad=gain(bus,.08);
    for(const [i,f] of [73.42,110.04,146.91,220.32,293.57].entries()) {
      const voice=ctx.createOscillator(),amp=gain(this.pad,.31);
      voice.frequency.value=f;voice.type=i===0?'triangle':'sine';
      const slow=ctx.createOscillator(),depth=gain(amp.gain,.23);
      slow.frequency.value=.032+i*.009;
      slow.connect(depth);slow.start();voice.connect(amp);voice.start();
    }
    ctx.resume().catch(()=>{});this.resumeSong();
  }
  tick(bike,active) {
    const ctx=this.ctx;if(!ctx)return;
    const t=ctx.currentTime,id=bike.v.id,v=active?clamp(Math.abs(bike.speed)/bike.v.top):0,coasting=id===0&&!bike.pedal&&v>.075;
    const ramp=(param,value)=>param.setTargetAtTime(value,t,.069);
    ramp(this.bus.gain,this.muted?0:.84);
    ramp(this.pad.gain,this.available&&!this.audio.paused?0:.095);
    ramp(this.motor.gain,id&&active?[0,.147,.066,.158][id]*(.34+.66*v):0);
    for(const [j,voice] of this.voices.entries()){
      const rpm=[0,57,82,38][id]*(1+v*(id===2?1.56:2.65)+(bike.pedal?.32:0));
      ramp(voice.osc.frequency,Math.max(1,rpm*(j?2.023:1)));
      ramp(voice.tone.frequency,[100,585,214,394][id]*(.55+v));
    }
    if(this.muted)return;
    ramp(this.wind.frequency,170+v*565);ramp(this.wind.level,1.16*v*v);
    ramp(this.roll.frequency,206+v*647);
    ramp(this.roll.level,(.16+.36*v+.07*Math.sin(bike.s*6.2))*Math.min(1,v*5));
    ramp(this.roll.source.playbackRate,.3+v*1.9);
    ramp(this.grit.level,v*(bike.brake||Math.abs(bike.slip)>.18?.137:.022)+.009*v*Math.sin(bike.s*7));
    ramp(this.hub.gain,coasting?.16:0);
    if(coasting) {
      this.next=Math.max(t,this.next);
      while(this.next<t+.055) {
        const click=ctx.createOscillator(),env=ctx.createGain(),start=this.next;
        click.frequency.setValueAtTime(3140+Math.random()*350,start);
        click.frequency.exponentialRampToValueAtTime(1220,start+.009);
        env.gain.setValueAtTime(.32,start);env.gain.exponentialRampToValueAtTime(.0001,start+.017);
        click.connect(env);env.connect(this.hub);click.start(start);click.stop(start+.018);
        this.next+=1/(6+v*46);
      }
    }
  }
}
