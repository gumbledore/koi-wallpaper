#version 300 es
precision highp float;
// Each cell stores a pigment plus the length, thickness, angle and
// squareness of the little stroke that carries that pigment.
layout(location=0) out vec4 colors;
layout(location=1) out vec4 marks;
uniform sampler2D field;
uniform highp sampler2D heights;
uniform vec4 pads[10];
uniform float resolution, time;
uniform vec2 lighting;
const int fishCount=5;
uniform vec4 spine[fishCount*15], traits[fishCount], dragon;
uniform int visitors;
bool traveling(int id){return (visitors & (1<<id))!=0;}
uniform vec2 origin;
const float pi=3.14159265;
const vec2 lightDir=vec2(-.76,-.65);
vec3 ink;
vec4 brush;
float t, warm, dusk, light, sunlight, px, sparkle;
vec2 sun;
vec4 noise4(vec2 x) { return 2.*texture(field,(x+.5)/256.)-1.; }
float sat(float x) { return clamp(x,0.,1.); }
float fade(float lo,float hi,float x){return 1.-smoothstep(lo,hi,x);}
float bell(vec2 v) {return exp(-dot(v,v));}
vec2 rot(vec2 p,float a){return mat2(cos(a),sin(a),-sin(a),cos(a))*p;}
vec4 stroke(float x,float y,float a,float box){return vec4(x,y,fract(a/pi),box);}
void put(vec3 paint,vec4 shape,float alpha) {
    ink=mix(ink,paint,alpha);
    // Angles of line segments are equivalent modulo a half-turn.
    float angle=brush.z+alpha*(fract(shape.z-brush.z+.5)-.5);
    brush=mix(brush,shape,alpha);
    brush.z=fract(angle);
}
void sky(vec2 p) {
    warm=lighting.x;
    dusk=lighting.y;
    sun=vec2(.29+.091*sin(.201*t),.185+.046*sin(.441*t));
    sunlight=bell((p-sun)/vec2(.385,.36));
    light=(.68+.69*sunlight)*(1.-.34*dusk);
}
// Read the tilt of the moving water. The grid contains height only.
// Its effect is visible through refraction and the reflected sky.
vec2 disturbance;
vec2 tilt(vec2 p) {
    vec2 dx=vec2(1./float(textureSize(heights,0).x),0.);
    vec2 g=vec2(texture(heights,p+dx).r-texture(heights,p-dx).r,
                texture(heights,p+dx.yx).r-texture(heights,p-dx.yx).r);
    return g*inversesqrt(.0625+dot(g,g));
}
void pond(vec2 p) {
    vec2 flow=noise4(p*6.+vec2(.18,-.22)*t).rg;
    vec2 bankDistance=min(p,1.-p);
    float interior=smoothstep(0.,.045,min(bankDistance.x,bankDistance.y));
    disturbance=tilt(p+.016*flow*interior);
    vec2 q=p+flow*.023+.043*disturbance;
    vec4 n=noise4(q*vec2(14.,18.)+vec2(.44,-.39)*t);
    vec4 fine=noise4(q*vec2(36.,42.)+vec2(-.53,.48)*t);
    vec2 swell=vec2(cos(dot(q,vec2(14.,9.))-t*.8),sin(dot(q,vec2(-5.,20.))+t*1.12));
    vec2 chop=vec2(sin(dot(q,vec2(33.,-18.))-.99*t),cos(dot(q,vec2(24.,35.))+1.39*t));
    vec2 slope=.42*swell+.33*chop+.61*n.rg+.27*fine.ba;
    slope+=disturbance*.72;
    vec2 ray=slope+(p-sun)*1.55;
    float focus=bell(ray*2.45);
    float glitter=bell(ray*11.);
    float flecks=bell((ray+.49*fine.rg)*8.8);
    sparkle=sat((.61*glitter+flecks)*(.62+1.21*sunlight));
    float caustic=fade(.03,.27,abs(n.g+.42*fine.r));
    float bank=bell((p-vec2(.065,.06))/vec2(.71,.83));
    float shimmer=(.5+.5*sin(q.x*19.+q.y*15.+flow.y*3.-t*.52));
    float sheen=focus*(.27+.68*sunlight)+.15*caustic*shimmer+.16*sunlight*shimmer;
    vec3 deep=vec3(.047,.192,.226);
    vec3 shallows=vec3(.102,.322,.344);
    vec3 water=mix(deep,shallows,sat(bank*.83+.27*shimmer+.14*n.a+.11*flow.x));
    water+=vec3(.06,.285,.235)*sheen;
    water=mix(water,water*vec3(1.35,1.,.89)+vec3(.078,.018,0),warm);
    water=mix(water,water*vec3(.76,.73,1.)+vec3(.008,.01,.045),dusk);
    float flare=sat(.6*focus+.68*sunlight-.16+.13*n.b);
    vec3 refl=mix(vec3(.11,.85,.79),vec3(.81,.94,.51),warm*.67);
    ink=mix(water,refl,flare*flare*.53);
    ink+=mix(vec3(.96,.93,.88),vec3(1.,.78,.42),warm)*glitter*(.63+.85*sunlight);
    float twist=smoothstep(.38,1.05,abs(slope.x))*sin(slope.x*2.5+slope.y);
    float width=sat(.055+sheen*.63+flare*flare*.18+glitter+.11*abs(twist));
    brush=stroke(.57+.17*width+.13*abs(twist),.125+.62*width,
                 1.44*twist+.066*slope.y,.04);
}

// Project a point onto a fish's spine. u measures distance from nose to
// tail, v measures signed distance across the body, both in body lengths.
vec3 bodyFrame(int base,vec2 p,float len) {
    float best=10.,u=0.;
    vec2 tangent=vec2(1,0),offset=vec2(0);
    for(int j=0;j<14;j++) {
        vec4 joint=spine[base+j];
        vec2 d=(p-joint.xy)/len;
        float z=dot(d,joint.zw);
        float h=clamp(z,0.,1./14.);
        vec2 away=d-joint.zw*h;
        float ds=dot(away,away);
        if(ds<best) {
            best=ds;
            offset=away;
            tangent=joint.zw;
            u=float(j)/14.+h;
            if((j==0 && z<0.) || (j==13 && z>1./14.))u=float(j)/14.+z;
        }
    }
    float side=dot(offset,vec2(-tangent.y,tangent.x));
    return vec3(u,sign(side)*sqrt(best),atan(tangent.y,tangent.x));
}

void fish(vec2 p,int id) {
    vec4 f=traits[id];
    int base=15*id;
    vec2 center=spine[base+7].xy;
    if(distance(p,center)>.61*f.x) return;
    vec3 frame=bodyFrame(base,p,f.x);
    float u=frame.x,v=frame.y,ang=frame.z;
    float y=abs(v),s=sign(v),aa=.68*px/f.x;
    float girth=(id==0?.115:id==1||id==3?.103:.091);
    float taper=1.-.83*smoothstep(.26,.78,u);
    float radius=girth*taper*sqrt(sat(1.-pow(max(0.,1.-u/.195),2.)));
    float dist=max(max(-u,u-.755),y-radius);
    float core=fade(-aa,aa,dist);
    float side=y/max(.012,radius);
    float depth=f.y;
    float sunlightOnScales=.78+.33*sunlight+.11*sin(29.*p.y+17.*p.x-.9*t);
    float brightness=sunlightOnScales*(1.-.32*depth)*(1.-.24*dusk);
    if(traveling(id))brightness=max(.91,brightness);
    float flick=sin(f.z+1.+.65*s);
    // Flexible translucent fork, with fine rays and a scalloped margin.
    float x=sat((u-.72)/.28);
    float span=.022+x*(.19+.038*sin(f.z+1.)-.021*f.w);
    float tip=1.-.119*exp(-y*y/.003)-.061*smoothstep(.125,.19,y);
    float tail=fade(-aa,aa,max(max(.708-u,u-tip),y-span));
    float heading=ang+atan(v,max(.02,u-.697));
    float rays=.5+.5*cos(34.*atan(v,max(.02,u-.68)));
    // Two pectoral fans sweep back from the gills. Pelvic fins sit aft.
    vec2 fan=rot(vec2(u-.327,y-.11-.011*flick),-.62-.31*flick+.24*f.w);
    float fins=fade(.78,1.15,length(fan/vec2(.134,.058)));
    fins+=.72*fade(.75,1.15,length((vec2(u,y)-vec2(.544,.067))/vec2(.071,.032)));
    float shadow=fade(0.,.084,dist)*fade(.74,.86,u);
    ink*=1.-.43*shadow;
    vec3 pearl=vec3(.99,.92,.8);
    vec3 fin=mix(pearl,vec3(1.,.58,.17),id==1?.75:.05);
    if(id==2)fin=vec3(.73,.84,.93);
    if(id==3)fin=mix(vec3(.38,.45,.52),pearl,rays);
    if(id==4)fin=vec3(1.,.87,.43);
    put(fin*brightness*(.64+.25*rays),stroke(.89,.39,heading,.04),tail*.84);
    put(fin*brightness*.72,stroke(.84,.38,ang+s*(.82+.26*flick),.05),sat(fins)*.8);
    if(core<.002)return;
    vec2 uv=vec2(u,v);
    float scale=noise4(uv*vec2(39.,34.)).x;
    float mottle=noise4(uv*vec2(11.,15.)).y;
    vec3 coat;
    if(id==0) {
        float marking=max(bell((uv-vec2(.139,-.027))/vec2(.079,.074)),
                    max(bell((uv-vec2(.319,.039))/vec2(.131,.071)),
                        bell((uv-vec2(.497,-.034))/vec2(.091,.055))));
        float red=smoothstep(.27,.46,marking+.15*mottle+.065*scale);
        coat=mix(pearl,vec3(1.,.334,.16),red);
    } else if(id==1) {
        coat=mix(vec3(1.,.38,.081),vec3(1.,.766,.18),sat(.78-.54*side+.26*mottle));
    } else if(id==2) {
        coat=mix(vec3(.48,.61,.68),vec3(.96,.98,.99),sat(.96-.68*side+.22*mottle));
    } else if(id==3) {
        // A red crown and staggered ink patches along a white back.
        float patches=max(bell((uv-vec2(.32,-.04))/vec2(.10,.092)),
                          bell((uv-vec2(.58,.02))/vec2(.073,.066)));
        coat=mix(pearl,vec3(.082,.098,.14),smoothstep(.27,.50,patches+.18*mottle));
        float crown=length((uv-vec2(.139,0.))/vec2(.093,.074));
        coat=mix(coat,vec3(.96,.14,.065),fade(.81,1.18,crown));
    } else {
        // Pale yellow scales with a light dorsal stripe.
        coat=mix(vec3(.91,.58,.087),vec3(1.,.96,.55),sat(.94-.74*side+.13*scale));
        coat+=vec3(.05,.08,.23)*fade(.0,.032,y);
    }
    vec2 normal=vec2(-sin(ang),cos(ang));
    float shine=dot(normal,lightDir)*v/max(.015,radius);
    coat*=brightness*(1.04-.36*side*side+.16*shine+.064*scale);
    coat+=vec3(.22,.2,.17)*bell(vec2((v-.014)/.017,(u-.26)/.241));
    // Eyes and a pale crescent along the gills.
    float eye=length(vec2(u-.109,y-.075));
    coat*=1.-.81*fade(.012,.028,eye);
    coat+=vec3(.19,.164,.134)*fade(.002,.016,abs(u-.224+.39*y));
    coat=mix(coat,vec3(.09,.29,.31),depth*.21);
    put(coat,stroke(.927,.79+.08*scale,ang,.12),core);
}

void lily(vec2 p,int i) {
    vec4 pad=pads[i];
    // The stems anchor the pads while the surface rocks them slightly.
    float bob=t*(.69+.037*float(i))+3.*float(i);
    pad.xy+=.0022*vec2(sin(bob),cos(.81*bob))+.0035*disturbance;
    pad.w+=.031*sin(bob);
    vec2 v=(p-pad.xy)/pad.z;
    if(dot(v,v)>1.94)return;
    v.y*=1.09;
    float a=atan(v.y,v.x);
    float r=length(v)+.019*sin(7.*a+pad.w)+.012*sin(12.*a+1.);
    float angle=abs(atan(sin(a-pad.w),cos(a-pad.w)));
    float edge=px/pad.z*.61;
    float mask=fade(1.-edge,1.+edge,r)*smoothstep(-.017,.066,(angle-.174)*r);
    ink*=1.-.56*fade(.84,1.32,length(v-vec2(.07,.16)));
    if(mask<.005)return;
    float veins=pow(.5+.5*cos(15.*a+.82*sin(5.*r)+pad.w),5.);
    float glint=sat(dot(v,lightDir)*.75+.35);
    float dapple=noise4(p*31.).b;
    float lit=(.43+.49*glint+.14*dapple)*light*(1.+.098*sin(bob+v.x));
    if(i==4||i==2||i==3)lit*=1.39;
    if(i>=6 || i==0)lit*=.68;
    vec3 leaf=mix(vec3(.112,.273,.159),vec3(.494,.74,.33),sat(lit));
    leaf+=vec3(.28,.285,.26)*glint*glint*lit;
    leaf*=mix(.68,1.,sat(lit+.08))*(1.-.42*veins-.26*smoothstep(.88,1.,r));
    leaf*=1.-.18*dusk;
    put(leaf,stroke(.876,.842-.40*veins,veins>.3?a:0.,.83),mask);
}
void lotus(vec2 p,vec2 center,float radius,float opening,float phase) {
    vec2 v=(p-center)/radius;
    if(dot(v,v)>1.65)return;
    v.y*=1.09;
    float r=length(v),a=atan(v.y,v.x);
    float reach=mix(.32,1.,opening);
    ink*=1.-.43*fade(.37,1.23,r/reach);
    for(int layer=0;layer<2;layer++){
        float count=layer==0?7.:6.;
        float k=layer==0?1.:.684;
        float x=(a+phase+float(layer)*.44)*count/(2.*pi);
        float petal=fract(x+.5)-.5;
        float l=reach*k*(1.-.36*abs(2.*petal)+.055*cos(4.*a));
        float dist=r/max(.05,l);
        float mask=fade(-px,.63*px,(r-l)*radius);
        vec3 rose=mix(vec3(.35,.099,.168),vec3(.891,.408,.503),sat(.56+.4*cos(petal*5.)-.54*dist));
        rose+=vec3(.27,.31,.26)*sat(dot(v,lightDir)+.24)*smoothstep(.35,.88,dist);
        rose*=.77+.26*noise4(p*51.).a+.19*float(layer);
        rose+=vec3(.4,.38,.32)*smoothstep(.32,.78,noise4(p*64.).r)*max(0.,1.-dist);
        put(rose*(.57+.56*light),stroke(.91,.79,a,.04),mask);
    }
    float pollen=fade(.155,.271,r)*smoothstep(.32,.94,opening);
    put(vec3(1.,.814,.135)*(.84+.18*sin(24.*a)),stroke(.87,.82,0.,.04),pollen);
}
void willow(vec2 p) {
    if(p.y>.53)return;
    // Suspended fronds. A breeze travels down the stem with a phase lag.
    for(int j=0;j<2;j++) {
        float h=p.y, idx=float(j);
        float span=j==0?20.:17.;
        float drift=.013*sin(13.*p.x+13.*h+.87*t+idx)*h+
                    .012*sin(5.*p.x+1.25*t+idx)*h;
        float x=(p.x-drift)*span+.43*idx;
        float strand=floor(x+.5);
        vec4 n=noise4(vec2(strand,31.+idx));
        float len=(.394+.126*n.x)*fade(.03,.62,p.x)+.04;
        if(p.x>.7)len=.052+.15*abs(n.g);
        if(j==1)len*=.51;
        if(h>len || (p.x>.54 && p.x<.745))continue;
        float delta=(fract(x+.5)-.5)/span+.005*n.a;
        float row=h*64.+n.b;
        float alt=mod(floor(row),2.)*2.-1.;
        float off=abs(delta-.0095*alt);
        float leaf=fade(.0026,.0063,off+.004*abs(fract(row)-.5));
        float stem=fade(.0015,.0043,abs(delta));
        float tint=.54+.37*n.g+.21*sin(h*23.+n.g);
        vec3 yellow=mix(vec3(.184,.455,.174),vec3(.875,.852,.267),sat(tint));
        put(vec3(.33,.56,.18)*light,stroke(.96,.337,1.57,.21),stem);
        put(yellow*(.64+.34*light),stroke(.973,.425,alt*.916,.15),leaf);
    }
    float edge=.062+.039*cos(5.96*p.x-.33)+.012*sin(21.*p.x)+.009*noise4(p*32.).a;
    float layer=fade(edge-.009,edge+.009,p.y);
    vec4 cloud=noise4(p*vec2(13.,7.)+vec2(.09*t,0));
    vec3 green=mix(vec3(.023,.215,.131),vec3(.49,.667,.249),
                   sat(.48+.41*cos(p.x*4.)+.31*cloud.r-.33*p.y/edge));
    float a=1.57+.46*sin(53.*p.x+.67*t)+.27*cloud.b;
    put(green*(.72+.31*light),stroke(.99,.51,a,.13),layer);
}

// A loose petal spirals down and drifts away.
// Independent, slightly varying intervals keep it out of sync with the fish.
void petal(vec2 p) {
    float a=mod(t+1.8*sin(t*.115),24.)-9.1;
    if(a<0. || a>9.)return;
    float travel=sat(a/3.4);
    float drift=max(0.,a-3.4);
    vec2 pos=mix(vec2(.817,.178),vec2(.50,.417),travel);
    pos+=vec2(.035,.025)*sin(vec2(5.3,8.9)*travel)*sin(pi*travel);
    pos+=vec2(-.024*drift,.023*drift+.011*sin(drift*2.));
    vec2 q=rot(p-pos,1.22+2.9*travel+.46*sin(4.3*a));
    float d=length(q/vec2(.025,.010));
    float alpha=fade(.74,1.34,d)*fade(6.,9.,a)*smoothstep(0.,.35,a);
    put(mix(vec3(1.,.71,.675),vec3(.76,.26,.37),sat(d)),stroke(.81,.68,0.,.03),alpha);
}
void dragonfly(vec2 p) {
    vec2 q=rot(p-dragon.xy,dragon.z);
    if(length(q)>.082)return;
    float flit=dragon.w;
    vec2 wing=vec2(abs(q.x),q.y);
    wing.y+=.48*flit*wing.x;
    float end=length((wing-vec2(.026,.0))/vec2(.024,.009));
    float fore=length((wing-vec2(.024,-.013))/vec2(.022,.007));
    float wings=fade(.72,1.42,min(end,fore));
    put(vec3(.89,.92,1.),stroke(.92,.39,-.21-dragon.z,.04),wings*(.76-.16*abs(flit)));
    float body=fade(.0025,.007,abs(q.x))*fade(.031,.042,abs(q.y-.009));
    put(vec3(.19,.69,.98),stroke(.87,.59,1.57-dragon.z,.19),body);
}

void main() {
    t=time;
    px=1./resolution;
    vec2 p=(gl_FragCoord.xy-origin)*px;
    vec2 beyond=max(abs(p-.5)-.5,vec2(0));
    bool outside=any(greaterThan(beyond,vec2(0)));
    sky(p);
    if(outside) {
        // Only the animals can cross the bank.
        ink=vec3(0.);
        brush=vec4(0.);
        for(int i=fishCount-1;i>=0;i--)
            if(traveling(i))fish(p,i);
        dragonfly(p);
        colors=vec4(ink,1.);
        marks=brush;
        return;
    }
    pond(p);
    // Only submerged objects shift beneath the moving surface.
    vec2 refracted=p+.012*disturbance*smoothstep(0.,.04,.5-max(abs(p.x-.5),abs(p.y-.5)));
    for(int i=fishCount-1;i>=0;i--)fish(refracted,i);
    // Sparkles cross the fish but stop at the floating plants.
    put(mix(vec3(1.),vec3(1.,.87,.59),warm),stroke(.85,.79,0.,0.),sparkle*.91);
    for(int i=0;i<10;i++)lily(p,i);
    float cycle=.5-.5*cos(t*.298-.55+.36*sin(.137*t));
    lotus(p,vec2(.861,.152),.095,1.,-.23);
    lotus(p,vec2(.638,.313),.087,smoothstep(.25,.86,cycle),.73);
    lotus(p,vec2(.925,.408),.084,.08,-.44);
    petal(p);
    dragonfly(p);
    willow(p);
    ink*=mix(vec3(1.),vec3(1.08,.986,.85),warm);
    ink*=mix(vec3(1.),vec3(.77,.87,1.1),dusk);
    colors=vec4(ink,1.);
    marks=brush;
}
