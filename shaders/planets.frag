#version 300 es
precision highp float;
// A body and its satellites in the same stroke format as the pond: Saturn
// and Jupiter with their moons, the Sun with its planets, and the Milky Way
// with its dwarf galaxies.
layout(location=0) out vec4 colors;
layout(location=1) out vec4 marks;
uniform sampler2D field;
uniform float resolution, time;
uniform vec2 lighting, origin;
// view holds planet radius, sine of elevation, roll and sine of sun elevation
uniform vec4 view, moons[8];
uniform float orbits[8];
uniform int body, count; // body 0 is Saturn, 1 Jupiter, 2 the Sun, 3 the Milky Way
const float pi=3.14159265;
vec3 ink;
vec4 brush;
float t, px, warm, dusk, R, sinB, cosB, sr, cr, polar;
// Ring coordinates: x right, y away from the viewer, z north.
vec3 sun, sunView;
vec4 noise4(vec2 x) { return 2.*texture(field,(x+.5)/256.)-1.; }
float sat(float x) { return clamp(x,0.,1.); }
float fade(float lo,float hi,float x){return 1.-smoothstep(lo,hi,x);}
float bell(vec2 v) {return exp(-dot(v,v));}
float bump(float x) {return exp(-x*x);}
vec4 stroke(float x,float y,float a,float box){return vec4(x,y,fract(a/pi),box);}
void put(vec3 paint,vec4 shape,float alpha) {
    ink=mix(ink,paint,alpha);
    float angle=brush.z+alpha*(fract(shape.z-brush.z+.5)-.5);
    brush=mix(brush,shape,alpha);
    brush.z=fract(angle);
}
// Screen offsets become view coordinates with the rings level and y up.
vec2 toView(vec2 c){return vec2(c.x*cr+c.y*sr,c.x*sr-c.y*cr);}
float screenAngle(vec2 d){return atan(d.x*sr-d.y*cr,d.x*cr+d.y*sr);}
// Moons and rings share the plane z=0. Find a screen point on that plane.
vec2 onPlane(vec2 q){return vec2(q.x,q.y/sinB);}
// How deep a point of that plane sits in the planet's shadow.
float eclipse(vec2 plane,float soft) {
    vec3 away=normalize(vec3(sun.xy,sun.z/polar));
    float along=dot(plane,away.xy);
    float miss=sqrt(max(0.,dot(plane,plane)-along*along));
    return fade(R-soft,R+soft,miss)*step(along,0.);
}

// Opacity and brightness of the C ring, B ring, Cassini division and A ring.
vec2 ringProfile(float r) {
    float c=smoothstep(1.22,1.30,r)*fade(1.48,1.54,r);
    float b=smoothstep(1.50,1.57,r)*fade(1.90,1.95,r);
    float a=smoothstep(2.04,2.09,r)*fade(2.24,2.30,r);
    float gap=smoothstep(1.90,1.95,r)*fade(2.04,2.09,r);
    float grooves=.5+.5*sin(r*43.)+.3*noise4(vec2(r*70.,3.)).x;
    return vec2(.2*c+.95*b+.07*gap+.62*a,
                .36*c+(.8+.2*grooves)*b+.2*gap+(.66+.1*grooves)*a);
}
void rings(vec2 q) {
    vec2 plane=onPlane(q);
    float r=length(plane)/R;
    if(r<1.2||r>2.32)return;
    vec2 ring=ringProfile(r);
    // The planet's shadow crosses the far side of the rings.
    float shadow=eclipse(plane,px);
    vec3 ice=mix(vec3(.58,.5,.43),vec3(1.,.9,.72),ring.y);
    ice*=ring.y*(1.-.3*dusk)*(1.-.94*shadow)+.018;
    put(ice,stroke(.95,.16+.5*ring.y,screenAngle(vec2(-plane.y,plane.x*sinB)),.1),sat(ring.x*1.15));
}
void planet(vec2 q) {
    // Stretch the pole to turn the flattened globe into a sphere.
    vec3 from=vec3(q.x,q.y*sinB,q.y*cosB/polar),dir=vec3(0.,-cosB,sinB/polar);
    float a=dot(dir,dir),b=dot(from,dir),disc=b*b-a*(dot(from,from)-R*R);
    if(disc<=0.)return;
    vec3 hit=from+dir*(sqrt(disc)-b)/a;
    hit.z*=polar;
    vec3 normal=normalize(vec3(hit.xy,hit.z/(polar*polar)));
    float lat=asin(normal.z),turn=fract((atan(hit.y,hit.x)+.11*t)/(2.*pi));
    vec2 s=vec2(turn*60.,lat*13.);
    vec4 n=mix(noise4(s),noise4(s-vec2(60.,0.)),turn);
    float band;
    vec3 cloud;
    float lit=pow(sat(dot(normal,sun)),.8);
    if(body==0) {
        band=.5+.5*sin(lat*17.+1.1*n.x+.7*sin(lat*39.+n.y));
        cloud=mix(vec3(.74,.55,.31),vec3(.97,.85,.6),band);
        cloud=mix(cloud,vec3(1.,.92,.7),.55*bump(lat/.13));
        cloud=mix(cloud,vec3(.56,.57,.52),.7*smoothstep(.95,1.4,abs(lat)));
        // Sunlight reaches the southern clouds through the rings.
        float reach=-hit.z/sun.z;
        if(reach>0.)lit*=1.-.8*sat(ringProfile(length(hit.xy+reach*sun.xy)/R).x);
    } else {
        // Two dark equatorial belts, fainter temperate belts and festoons.
        float wave=lat+.04*n.x+.014*sin(turn*56.55+lat*31.);
        float belt=bump((wave-.25)/.085)+bump((wave+.27)/.1)+.55*bump((wave-.64)/.07)
                  +.5*bump((wave+.68)/.08)+.3*bump(wave/.028);
        belt=sat(belt+.22*n.y*belt+.1*n.z);
        cloud=mix(vec3(.96,.88,.72),vec3(.56,.29,.16),belt);
        cloud=mix(cloud,vec3(.5,.46,.45),.75*smoothstep(.9,1.4,abs(lat)));
        // The Great Red Spot turns with the clouds, in a pale hollow.
        vec2 spot=vec2((fract(turn+.2)-.5)*6.283/.3,(lat+.39)/.125);
        cloud=mix(cloud,vec3(.96,.9,.78),.8*fade(.9,1.9,length(spot)));
        cloud=mix(cloud,vec3(.86,.32,.19),fade(.7,1.15,length(spot)));
        band=1.-belt;
    }
    // Moons in front of the sun drop round shadows on the clouds.
    for(int i=0;i<count;i++) {
        vec3 to=vec3(onPlane(toView(moons[i].xy-.5)),0.)-hit;
        float along=dot(to,sun);
        lit*=1.-.85*fade(.75*moons[i].w,1.15*moons[i].w,length(to-along*sun))*step(0.,along);
    }
    cloud*=lit*1.08+vec3(.06,.05,.036)*(.6+.4*normal.z);
    float limb=sat(disc/(a*2.*R*px));
    put(cloud,stroke(.93,.42+.4*band,screenAngle(vec2(-hit.y,hit.x*sinB)),.1),limb);
}
void star(vec2 q) {
    q+=1e-5; // The middle has no direction.
    float r=length(q)/R;
    if(r>3.2)return;
    // Streamers of the corona, then the grainy disc with a darker limb.
    vec4 n=noise4(normalize(q)*5.+.04*t);
    put(vec3(1.,.58,.16),stroke(.7,.22,screenAngle(q),0.),
        sat(.75*exp(-2.4*(r-1.)*(1.-.35*n.x)))*fade(2.4,3.2,r));
    n=noise4(q/R*6.+vec2(.05,.02)*t);
    vec3 fire=mix(vec3(1.,.6,.1),vec3(1.,.95,.62),sat(.55+.6*n.x));
    fire*=1.-.55*smoothstep(.62,.8,n.y)*fade(.3,.5,abs(q.y)/R);
    fire*=.62+.38*sqrt(max(0.,1.-r*r));
    put(fire,stroke(.5,.5,0.,0.),fade(1.-.55*px/R,1.+.55*px/R,r));
}
void galaxy(vec2 q) {
    vec2 plane=onPlane(q+1e-5)/R;
    float r=length(plane);
    if(r>1.1)return;
    // The pattern turns as one piece, with the arms trailing.
    float spin=.02*t,c=cos(spin),s=sin(spin);
    vec2 g=vec2(plane.x*c+plane.y*s,plane.y*c-plane.x*s);
    vec4 n=noise4(g*9.),grain=noise4(g*37.+7.);
    float wind=2.*atan(g.y,g.x)+8.*log((r+.03)/.25)+1.2*n.x;
    float arms=pow(.5+.5*cos(wind),2.)+.4*pow(.5+.5*cos(2.*wind+1.),2.);
    arms*=smoothstep(.14,.3,r);
    // Dust runs along the inner edge of each arm.
    float dust=pow(.5+.5*cos(wind+.9),3.)*smoothstep(.12,.3,r);
    float light=2.2*exp(-r/.45)*(.25+1.1*arms)*(.75+.3*n.y+.35*grain.y)*(1.-.65*dust);
    // A round bulge stands above the disc, around the bar.
    float core=bell(q/(.14*R))+.8*bell(g/vec2(.27,.09));
    vec3 glow=mix(vec3(1.,.8,.58),vec3(.64,.77,1.),sat(1.3*arms));
    glow=mix(glow,vec3(1.,.42,.6),.75*step(.62,grain.x)*sat(arms));
    glow=mix(glow,vec3(1.,.93,.76),sat(core));
    float bright=sat(light+core);
    put(glow,stroke(.9,.22+.5*bright,screenAngle(vec2(-plane.y,plane.x*sinB)),0.),
        bright*fade(.8,1.1,r));
}
void moon(vec2 p,int i) {
    vec4 m=moons[i];
    vec2 d=toView(p-m.xy)/m.w;
    float r=length(d);
    if(r>2.1)return;
    float aa=.55*px/m.w;
    float disk=fade(1.-aa,1.+aa,r);
    if(body==3) {
        // Dwarf galaxies are soft clouds of stars. The Magellanic Clouds are
        // young and blue, and the large one has a bar.
        vec4 n=noise4(d*4.+float(i)*31.);
        float cloud=bell(d/.62)*(.8+.4*n.x);
        if(i==1)cloud+=.6*bell(vec2(.8*d.x+.6*d.y,.8*d.y-.6*d.x)/vec2(.6,.2));
        put(i==1||i==2?vec3(.72,.83,1.):vec3(1.,.84,.66),stroke(.4,.4,0.,0.),
            sat(cloud)*(i<3?1.:.75));
        return;
    }
    vec3 normal=vec3(d,sqrt(max(0.,1.-r*r)));
    vec2 at=onPlane(toView(m.xy-.5));
    // The planets take their light from the Sun in the middle.
    vec3 light=body==2?vec3(-at.x,-at.y*sinB,at.y*cosB)/max(length(at),1e-4):sunView;
    // Wrap the light so a crescent moon stays visible at this size.
    float lit=sat(.34+.76*dot(normal,light));
    if(body<2)lit*=1.-.93*eclipse(at,m.w);
    // A planet between us and the Sun still shows a dim face.
    if(body==2)lit=mix(.3,1.,sat(.5+.62*dot(normal,light)));
    vec3 rock=vec3(.8,.8,.82);
    if(body==2) {
        vec4 n=noise4(d*5.+float(i)*31.);
        rock=vec3(.62,.58,.54)+.1*n.x;
        if(i==1)rock=vec3(.95,.84,.58)+.05*n.x;
        if(i==2)rock=mix(mix(vec3(.13,.33,.8),vec3(.3,.52,.24),smoothstep(.1,.3,n.x)),
                         vec3(1.),smoothstep(.2,.6,n.y));
        if(i==3)rock=mix(vec3(.84,.42,.22)+.08*n.x,vec3(1.),smoothstep(.72,.86,abs(d.y)));
        if(i==4)rock=mix(vec3(.94,.85,.7),vec3(.62,.38,.22),.5+.5*sin(d.y*10.+n.x));
        if(i==5)rock=mix(vec3(.95,.84,.6),vec3(.8,.65,.42),.5+.5*sin(d.y*8.));
        if(i==6)rock=vec3(.62,.86,.88);
        if(i==7)rock=vec3(.25,.4,.92)+.08*n.x;
        // Saturn's rings pass behind the globe and then in front of it.
        float far=length(vec2(d.x,d.y/.42));
        float ring=i==5?.85*smoothstep(1.3,1.42,far)*fade(1.95,2.05,far):0.;
        vec4 arc=stroke(.9,.3,screenAngle(vec2(1.,0.)),0.);
        if(d.y>=0.)put(vec3(.8,.72,.56),arc,ring);
        put(rock*lit,stroke(.9,.9,0.,0.),disk);
        if(d.y<0.)put(vec3(.8,.72,.56),arc,ring);
        return;
    }
    if(body==1) {
        // Sulfur Io, icy Europa, grooved Ganymede and dark Callisto.
        vec4 n=noise4(d*9.+float(i)*31.);
        if(i==0)rock=mix(vec3(1.,.86,.36),vec3(.93,.5,.16),sat(.5+.9*n.x));
        if(i==1)rock=mix(vec3(.96,.93,.86),vec3(.74,.56,.4),sat(.25+.7*n.x));
        if(i==2)rock=mix(vec3(.5,.44,.38),vec3(.82,.8,.76),sat(.5+.9*n.y));
        if(i==3)rock=vec3(.4,.34,.29)+.14*sat(n.z);
        put(rock*lit,stroke(.9,.9,0.,0.),disk);
        return;
    }
    if(i==0)rock=vec3(.7,.7,.73)*(1.-.4*bell((d-vec2(.3,.15))/.34));
    if(i==1) {
        rock=vec3(.97,.99,1.);
        float plume=bell(vec2(d.x/.34,(d.y+1.25)/.42));
        put(vec3(.5,.72,1.),stroke(.3,.6,screenAngle(vec2(0.,1.)),0.),.6*plume*(1.-disk));
    }
    if(i==2)rock=vec3(.88,.88,.85);
    if(i==4)rock=vec3(.8,.77,.74);
    if(i==5) {
        rock=vec3(1.,.66,.22)*(.72+.28*normal.z);
        put(vec3(.36,.4,.86),stroke(.5,.5,0.,0.),.5*fade(1.,1.55,r)*(1.-disk));
    }
    if(i==6)rock=mix(vec3(.9,.88,.84),vec3(.24,.18,.13),smoothstep(-.25,.3,d.x+.3*d.y));
    put(rock*lit,stroke(.9,.9,0.,0.),disk);
}
void space(vec2 p,vec2 q) {
    // Fade to black before the edge so the window has no frame.
    float window=fade(.33,.5,length(p-.5));
    vec4 n=noise4(p*2.6+vec2(.004,-.003)*t);
    ink=(vec3(.011,.015,.036)+vec3(.022,.012,.034)*sat(.5+.6*n.x))*window;
    brush=stroke(.36,.36,0.,0.);
    vec4 star=texelFetch(field,ivec2(mod(floor(p*resolution)+vec2(37.,91.),256.)),0);
    float twinkle=.66+.34*sin(t*(.5+2.2*star.y)+6.28*star.z);
    put(mix(vec3(.72,.84,1.),vec3(1.,.9,.72),star.w)*twinkle*(.3+.7*star.y),
        stroke(.3+.4*star.y,.3+.4*star.y,0.,0.),step(.968,star.x)*window);
    // Each orbit is a circle in the ring plane.
    vec2 plane=onPlane(q);
    float rho=length(plane);
    float slope=length(vec2(plane.x,plane.y/sinB))/max(rho,1e-4);
    float trace=0.;
    for(int i=0;i<count;i++)trace=max(trace,fade(0.,.95*px,abs(rho-orbits[i])/slope));
    put(vec3(.17,.22,.34),stroke(.95,.15,screenAngle(vec2(-plane.y,plane.x*sinB)),0.),
        .6*trace*window);
}

void main() {
    t=time;
    px=1./resolution;
    warm=lighting.x;
    dusk=lighting.y;
    R=view.x;
    sinB=view.y;
    cosB=sqrt(1.-sinB*sinB);
    sr=sin(view.z);
    cr=cos(view.z);
    polar=body==0?.902:body==1?.935:1.;
    // The phase follows the clock, from nearly full by day to a crescent at night.
    float azimuth=mix(.55,2.15,dusk);
    sun=vec3(vec2(-sin(azimuth),-cos(azimuth))*sqrt(1.-view.w*view.w),view.w);
    sunView=vec3(sun.x,sun.y*sinB+sun.z*cosB,sun.z*sinB-sun.y*cosB);
    vec2 p=(gl_FragCoord.xy-origin)*px;
    ink=vec3(0.);
    brush=vec4(0.);
    if(all(greaterThan(p,vec2(0)))&&all(lessThan(p,vec2(1)))) {
        vec2 q=toView(p-.5);
        space(p,q);
        for(int i=0;i<count;i++)if(moons[i].z<0.)moon(p,i);
        if(body==0&&q.y>0.)rings(q);
        if(body<2)planet(q);
        if(body==2)star(q);
        if(body==3)galaxy(q);
        if(body==0&&q.y<=0.)rings(q);
    } else {
        // Only the moons leave the window.
        for(int i=0;i<count;i++)if(moons[i].z<0.)moon(p,i);
    }
    for(int i=0;i<count;i++)if(moons[i].z>=0.)moon(p,i);
    ink*=mix(vec3(1.),vec3(1.07,.985,.86),warm);
    colors=vec4(ink,1.);
    marks=brush;
}
