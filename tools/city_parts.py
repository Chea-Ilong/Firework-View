# Modelling kit and landmarks for the 3D Phnom Penh. 1 unit is roughly 2.4 m; x right, y away from the river, z up.
import bpy, math, random
from mathutils import Matrix, Vector
R = random.Random(2027)
u = R.uniform
# colour r g b, roughness, metalness
WHITE=(.80,.76,.68,.7,0); CREAM=(.80,.66,.42,.75,0); OCHRE=(.80,.47,.12,.75,0); GOLD=(.95,.58,.16,.28,.85); GOLDP=(.86,.50,.10,.45,.15)
TILE=(.88,.50,.07,.38,0); TILEG=(.05,.26,.10,.4,0); TILEB=(.05,.12,.34,.4,0); REDT=(.40,.085,.045,.5,0); TERRA=(.50,.17,.085,.8,0); BRICK=(.52,.23,.13,.8,0)
STONE=(.55,.52,.48,.8,0); DARK=(.06,.06,.075,.5,0); CONC=(.42,.42,.45,.8,0); GLASS=(.035,.05,.075,.12,.2); STEEL=(.35,.37,.4,.35,.7); ROAD=(.05,.05,.055,.6,0); PAVE=(.30,.27,.24,.8,0); RED=(.55,.03,.03,.5,0); BLUE=(.04,.09,.38,.5,0); LEAF=(.09,.19,.05,.8,0); BARK=(.14,.09,.06,.9,0)
WARM=(1.,.60,.26); SOFT=(1.,.74,.44); COOL=(.72,.86,1.); AMBER=(1.,.46,.12)
def mul(c,k): return tuple(v*k for v in c[:3])
def tone(m,k): return (m[0]*k,m[1]*k,m[2]*k,m[3],m[4])
CIRC=lambda n:[(math.cos(i/n*math.tau),math.sin(i/n*math.tau)) for i in range(n)]
def redent(a=.52,b=.70,c=.86):
    q=[(1,a),(c,a),(c,b),(b,b),(b,c),(a,c),(a,1)]; o=[]
    for k in range(4):
        s=[(1,0),(0,1),(-1,0),(0,-1)][k]
        o+=[(x*s[0]-y*s[1],x*s[1]+y*s[0]) for x,y in q]
    return o
RED4=redent()
SQ=[(1,-1),(1,1),(-1,1),(-1,-1)]

class B:
    """Collects faces with their own colour, light and finish, then becomes one mesh."""
    def __init__(s,name): s.n=name; s.v=[];s.f=[];s.c=[];s.e=[];s.p=[];s.s=[]; s.M=Matrix()
    def at(s,x=0,y=0,z=0,rot=0,k=1): s.M=Matrix.Translation((x,y,z))@Matrix.Rotation(rot,4,'Z')@Matrix.Scale(k,4); return s
    def face(s,pts,m,em=(0,0,0),led=0,smooth=False):
        i=len(s.v); M=s.M
        for p in pts: s.v.append((M@Vector(p))[:])
        s.f.append(tuple(range(i,i+len(pts)))); s.c.append((m[0],m[1],m[2],1)); s.e.append((em[0],em[1],em[2],1)); s.p.append((m[3],m[4],led)); s.s.append(smooth)
    def box(s,x,y,z,w,d,h,m,em=(0,0,0),led=0,bottom=False):
        a,b,c,e,f,g=x-w/2,x+w/2,y-d/2,y+d/2,z,z+h
        s.face([(a,c,f),(b,c,f),(b,c,g),(a,c,g)],m,em,led); s.face([(b,e,f),(a,e,f),(a,e,g),(b,e,g)],m,em,led)
        s.face([(a,e,f),(a,c,f),(a,c,g),(a,e,g)],m,em,led); s.face([(b,c,f),(b,e,f),(b,e,g),(b,c,g)],m,em,led); s.face([(a,c,g),(b,c,g),(b,e,g),(a,e,g)],m,em,led)
        if bottom: s.face([(a,e,f),(b,e,f),(b,c,f),(a,c,f)],m,em,led)
    def loft(s,poly,rings,m,cx=0,cy=0,smooth=False,cap=True):
        """rings: (z, scale[, scale_y[, material[, light]]])"""
        n=len(poly); g=lambda r:[(cx+p[0]*r[1],cy+p[1]*(r[2] if len(r)>2 and r[2] is not None else r[1]),r[0]) for p in poly]; M=s.M
        for a,b in zip(rings,rings[1:]):
            mm=b[3] if len(b)>3 and b[3] else m; em=b[4] if len(b)>4 else (0,0,0); i=len(s.v)
            for p in g(a)+g(b): s.v.append((M@Vector(p))[:])
            for k in range(n):
                j=(k+1)%n; s.f.append((i+k,i+j,i+n+j,i+n+k)); s.c.append((*mm[:3],1)); s.e.append((*em,1)); s.p.append((mm[3],mm[4],0)); s.s.append(smooth)
        if cap: s.face(g(rings[-1]),(rings[-1][3] if len(rings[-1])>3 and rings[-1][3] else m))
    def tube(s,path,rad,m,em=(0,0,0),n=5):
        for (a,ra),(b,rb) in zip(zip(path,rad),zip(path[1:],rad[1:])):
            d=(Vector(b)-Vector(a)); 
            if d.length<1e-6: continue
            q=d.to_track_quat('Z','Y'); A=[Vector(a)+q@Vector((c[0]*ra,c[1]*ra,0)) for c in CIRC(n)]; C=[Vector(b)+q@Vector((c[0]*rb,c[1]*rb,0)) for c in CIRC(n)]
            for k in range(n): s.face([A[k],A[(k+1)%n],C[(k+1)%n],C[k]],m,em)
    def ball(s,x,y,z,r,m,em=(0,0,0),n=8,sq=1):
        s.loft(CIRC(n),[(z+r*sq*math.sin(t),max(.001,r*math.cos(t)),None,None,em) for t in [(-.5+i/6)*math.pi for i in range(7)]],m,x,y,True,False)
    def done(s):
        me=bpy.data.meshes.new(s.n); me.from_pydata(s.v,[],s.f); n=len(s.f)
        for name,kind,data in (('col','FLOAT_COLOR',s.c),('em','FLOAT_COLOR',s.e),('pbr','FLOAT_VECTOR',s.p)):
            a=me.attributes.new(name,kind,'FACE'); a.data.foreach_set('color' if kind=='FLOAT_COLOR' else 'vector',[v for t in data for v in t])
        me.polygons.foreach_set('use_smooth',s.s); me.materials.append(bpy.data.materials['CITY']); me.update()
        o=bpy.data.objects.new(s.n,me); bpy.context.collection.objects.link(o); return n

LIGHTS=[]
def flood(x,y,z,tx,ty,tz,power,col=WARM,size=1.2,spread=100): LIGHTS.append((x,y,z,tx,ty,tz,power,col,size,spread))

# ---------------------------------------------------------------- Khmer architecture
def horn(b,x,y,z,dx,dy,size,m=GOLD):                 # the curling finial on every gable end
    P=[];r=[]
    for i in range(9):
        t=i/8; o=.62*math.sin(t*2.7)*(1-.25*t)-.10*t; P.append((x+dx*o*size,y+dy*o*size,z+size*(1.35*t**.85))); r.append(size*(.13*(1-t)**.8+.012))
    b.tube(P,r,m,n=5)
def leafs(b,poly,scale,z,h,m,cx=0,cy=0,per=3,lean=.12,em=(0,0,0)):   # rows of upright lotus leaves along a cornice
    n=len(poly)
    for k in range(n):
        x0,y0=poly[k];x1,y1=poly[(k+1)%n]; L=math.hypot(x1-x0,y1-y0); c=max(1,round(L*per)); nx,ny=(y1-y0)/max(L,1e-6),-(x1-x0)/max(L,1e-6)
        for i in range(c):
            a=(i+.04)/c;d=(i+.96)/c;e=(i+.5)/c; q=lambda t,o,zz:(cx+(x0+(x1-x0)*t)*scale+nx*o,cy+(y0+(y1-y0)*t)*scale+ny*o,zz)
            b.face([q(a,0,z),q(d,0,z),q(d-.06/c,lean*h,z+h*.5),q(e,lean*h*1.6,z+h),q(a+.06/c,lean*h,z+h*.5)],m,em)
def roof(b,y0,y1,w,ze,zr,tile=TILE,edge=TILEG,trim=GOLD,ped=(GOLDP,RED,GOLD),front=True,back=False,horns=1.5,x=0,courses=13,p=1.5):
    """Steep concave roof, ridge along local y; pediment faces -y."""
    prof=[(w*i/courses, ze+(zr-ze)*((1-i/courses)**p)+(.10*(i/courses)**8)*(zr-ze)*.35) for i in range(courses+1)]; bw=min(.75,(y1-y0)*.12)
    for s in (-1,1):
        for i in range(courses):
            (xa,za),(xb,zb)=prof[i],prof[i+1]; zb2=zb+.05
            for ya,yb,isb in ((y0,y0+bw,1),(y0+bw,y1-bw,0),(y1-bw,y1,1)):
                m=edge if (isb or i>=courses-2) else tone(tile,u(.82,1.12)); q=[(x+s*xa,ya,za),(x+s*xa,yb,za),(x+s*xb,yb,zb2),(x+s*xb,ya,zb2)]
                b.face(q if s<0 else q[::-1],m)
                b.face([(x+s*xb,ya,zb2),(x+s*xb,yb,zb2),(x+s*xb,yb,zb-.02),(x+s*xb,ya,zb-.02)],tone(m,.6))
        for ye,dy in ((y0,-1),(y1,1)):                                   # barge boards
            for i in range(courses):
                (xa,za),(xb,zb)=prof[i],prof[i+1]; o=dy*.16
                b.face([(x+s*xa,ye+o,za+.14),(x+s*xb,ye+o,zb+.14),(x+s*xb,ye+o,zb-.30),(x+s*xa,ye+o,za-.34)],trim)
                b.face([(x+s*xa,ye+o,za+.14),(x+s*xb,ye+o,zb+.14),(x+s*xb,ye-o,zb+.14),(x+s*xa,ye-o,za+.14)],trim)
        if horns:
            for ye,dy,on in ((y0,-1,1),(y1,1,1)): horn(b,x+s*(w-.05),ye,ze+.05,s*.9,dy*.35,horns*.55,trim)
    b.box(x,(y0+y1)/2,zr-.08,.28,y1-y0,.26,trim)
    if horns: horn(b,x,y0-.1,zr+.05,0,-1,horns,trim); horn(b,x,y1+.1,zr+.05,0,1,horns,trim)
    for ye,on,dy in ((y0,front,1),(y1,back,-1)):
        if not on: continue
        base=ze+.02
        for j,(k,m) in enumerate(((.97,ped[0]),(.76,ped[1]),(.60,ped[2]),(.42,ped[1]),(.26,ped[2]))):
            pts=[(x-xx*k,ye+dy*(.32-.07*j),base+(zz-ze)*k+j*.10*(zr-ze)*.5) for xx,zz in prof[::-1]]+[(x+xx*k,ye+dy*(.32-.07*j),base+(zz-ze)*k+j*.10*(zr-ze)*.5) for xx,zz in prof[1:]]
            b.face(pts,m)
def spire(b,x,y,z,r,h,m=GOLD,tiers=5,needle=.42,poly=RED4,leaf=True):   # stepped prasat rising into a ringed needle
    body=h*(1-needle); zz=z; rr=r
    for t in range(tiers):
        th=body*(.30-.035*t)/sum(.30-.035*k for k in range(tiers)); n=rr*.755
        b.loft(poly,[(zz,rr*.86),(zz+th*.52,rr*.82),(zz+th*.56,rr*.98),(zz+th*.68,rr*1.04),(zz+th*.74,rr*.90),(zz+th,n*.88)],tone(m,1 if t%2 else .92),x,y)
        if leaf: leafs(b,poly,rr*1.02,zz+th*.68,th*.27,m,x,y,per=6 if t<3 else 4,lean=.05)
        zz+=th; rr=n
    P=[(zz,rr*.9)]; k=11
    for i in range(k):
        t=i/k; q=rr*.86*(1-t)**1.25; dz=h*needle*.62/k; P+=[(zz+dz*.35,q*1.10),(zz+dz*.7,q*.80),(zz+dz,q*.74)]; zz+=dz
    P+=[(zz+h*needle*.38,.015)]; b.loft(CIRC(12),P,m,x,y,True)
def column(b,x,y,z,h,r=.24,m=WHITE,cap=GOLD): b.loft(CIRC(10),[(z,r*1.5),(z+.18,r*1.5),(z+.22,r*1.05),(z+h*.86,r*.88),(z+h*.88,r*1.1,None,cap),(z+h*.95,r*1.7,None,cap),(z+h,r*1.7,None,cap)],m,x,y,True)
def arch(b,x,y,z,w,h,m,em,frame=WHITE,d=.10):       # lit pointed window with a moulded frame, facing -y
    a=[(x-w/2,z),(x+w/2,z),(x+w/2,z+h*.72),(x+w*.30,z+h*.90),(x,z+h),(x-w*.30,z+h*.90),(x-w/2,z+h*.72)]; k=1.28
    o=[(x+(p-x)*k,z-.08+(q-z)*1.12) for p,q in a]
    b.face([(p,y-d,q) for p,q in o],frame); b.face([(p,y-d-.015,q) for p,q in a],DARK,em)
    b.box(x,y-d-.03,z,.05,.02,h*.92,frame); b.box(x,y-d-.03,z+h*.45,w,.02,.05,frame)
def balustrade(b,x0,x1,y,z,h=.6,m=WHITE,step=.32):
    n=max(1,int((x1-x0)/step)); b.box((x0+x1)/2,y,z+h*.84,x1-x0,.2,h*.16,m); b.box((x0+x1)/2,y,z,x1-x0,.2,h*.14,m)
    for i in range(n+1): b.box(x0+(x1-x0)*i/n,y,z+h*.12,.11,.11,h*.74,m)
def side(b,x,y,rot=math.pi/2): b.at(x,y,0,rot)

def palace(x,y):
    b=B('palace'); b.at(x,y)
    for w,d,z,h,m in ((41,17,0,.7,STONE),(40,16,.7,.5,WHITE),(39,15,1.2,3.9,OCHRE),(40,16,5.1,.28,WHITE),(39.4,15.4,5.38,.3,GOLDP)): b.box(0,0,z,w,d,h,m)
    for i in range(-8,9):
        if abs(i)>1: arch(b,i*2.2,-7.5,1.9,.95,2.2,OCHRE,mul(WARM,u(.9,1.7)))
        b.box(i*2.2+1.1,-7.56,1.2,.34,.16,3.9,WHITE)
    balustrade(b,-19.6,-4.2,-7.7,5.68); balustrade(b,4.2,19.6,-7.7,5.68)
    # the open audience hall: glowing back wall behind a colonnade
    for x0,x1 in ((-18.6,18.6),):
        n=34
        for i in range(n):
            a=x0+(x1-x0)*i/n;c=x0+(x1-x0)*(i+1)/n; k=.55+.45*((i%2)); b.face([(a,-3.4,5.7),(c,-3.4,5.7),(c,-3.4,7.6),(a,-3.4,7.6)],OCHRE,mul(WARM,.16*k)); b.face([(a,-3.4,7.6),(c,-3.4,7.6),(c,-3.4,10.4),(a,-3.4,10.4)],OCHRE,mul(WARM,.34*k))
    for i in range(-9,10):
        if abs(i)>=2: column(b,i*2.05,-7.2,5.68,4.9)
        if abs(i)>=2 and i%2: b.ball(i*2.05+1,-5.5,9.2,.17,WHITE,mul(SOFT,14))
    b.box(0,-7.2,10.5,38.6,.7,.45,WHITE); b.box(0,-7.25,10.95,39,.9,.3,GOLD)
    # five telescoping roofs, ridge along x
    b.M=b.M@Matrix.Rotation(math.pi/2,4,'Z')
    for L,w,ze,zr in ((20.6,8.6,10.9,14.6),(16.4,7.6,12.3,16.4),(12.0,6.6,13.8,18.2),(7.8,5.6,15.2,19.8)): roof(b,-L,L,w,ze,zr,front=True,back=True,horns=1.9)
    b.at(x,y)
    # central porch: three stacked gables looking at the river
    for i in (-1,1):
        for j in (0,1): column(b,i*(3.2-j*1.25),-9.4,1.2+.0,9.0,.30)
    b.box(0,-9.0,0,8.6,4,1.2,STONE)
    for k in range(7): b.box(0,-11.4-k*.34,0,6.2,.36,1.2-k*.17,WHITE)
    b.face([(-2.4,-7.62,1.3),(2.4,-7.62,1.3),(2.4,-7.62,6.6),(-2.4,-7.62,6.6)],DARK,mul(WARM,1.5)); arch(b,0,-7.6,1.3,2.2,6.2,GOLD,mul(SOFT,2.4),GOLD)
    roof(b,-7.4,2,6.0,13.2,20.4,horns=2.2); roof(b,-9.2,0,4.9,11.6,17.4,horns=2.0); roof(b,-10.8,0,3.9,10.2,14.6,horns=1.7)
    # stepped base of the great spire, with a small gable on each face
    b.loft(RED4,[(16.6,4.3),(18.0,4.2),(18.1,4.5),(18.5,4.6),(18.7,3.9),(19.6,3.8),(19.7,4.1),(20.1,4.2),(20.3,3.4)],GOLDP); leafs(b,RED4,4.55,18.5,.32,GOLD,per=6,lean=.05); leafs(b,RED4,4.15,20.1,.3,GOLD,per=6,lean=.05)
    roof(b,-4.9,0,1.9,18.2,21.6,horns=1.0,courses=8); spire(b,0,0,20.2,3.3,14.6,GOLD,6,.46)
    for sx in (-1,1):                                    # small corner spires
        spire(b,sx*13.8,-1,16.2,1.0,4.6,GOLD,3,.5,leaf=False)
    f=b.done()
    for i in range(-4,5):
        if i: flood(x+i*4.6,y-10.6,1.4,x+i*4.6,y-6,13,38,WARM,1.0)
        flood(x+i*4.4,y-24,9,x+i*4.0,y-1,18,190,SOFT,2.5,46)      # washes the roofs from the lawn
    for i in (-1,1): flood(x+i*5,y-12.5,1.6,x,y-6,16,120,SOFT,1.2); flood(x+i*7.5,y-6.5,15.5,x,y,27,420,WARM,1); flood(x+i*15,y-9.5,11.4,x+i*12,y-1,16.5,230,WARM,2)
    flood(x,y-7.5,18.6,x,y,29,420,SOFT,.8); flood(x,y-26,16,x,y,28,520,SOFT,2,30); return f

def sala(x,y,k=1.,tile=TILE,edge=TILEG,wall=WHITE):     # small open pavilion with crossed roofs
    b=B('sala'); b.at(x,y,0,0,k); b.box(0,0,0,7,6,1,STONE); b.box(0,0,1,6.4,5.4,.3,WHITE)
    for i in (-1,-.36,.36,1):
        for j in (-1,1): column(b,i*2.8,j*2.3,1.3,4,.2,wall)
    b.box(0,1.2,1.3,5,.2,4,wall,mul(WARM,.9)); b.box(0,0,5.3,6.8,5.8,.3,GOLD); b.ball(0,-.8,4.7,.2,WHITE,mul(SOFT,14))
    b.M=b.M@Matrix.Rotation(math.pi/2,4,'Z'); roof(b,-4.2,4.2,3.3,5.5,8.4,tile,edge,horns=1.1,back=True); b.at(x,y,0,0,k)
    roof(b,-3.8,3.8,2.7,5.7,8.8,tile,edge,horns=1.1); spire(b,0,0,8.2,1.15,6.2,GOLD,4,.5,leaf=False); b.done()
    for i in (-1,1): flood(x+i*3.8*k,y-4.6*k,.5,x,y,7*k,70*k*k,WARM,.8)
    flood(x,y-15*k,8,x,y,9*k,230*k*k,SOFT,1.5,50)

def wall(x0,x1,y,h=2.5):                                # palace wall with lotus-leaf battlements
    b=B('wall'); n=int((x1-x0)/4); b.box((x0+x1)/2,y,0,x1-x0,.6,.5,STONE); b.box((x0+x1)/2,y,.5,x1-x0,.45,h-.5,OCHRE); b.box((x0+x1)/2,y,h,x1-x0,.75,.2,WHITE)
    m=int((x1-x0)/.62)
    for i in range(m): 
        X=x0+(i+.5)*(x1-x0)/m; b.face([(X-.24,y-.2,h+.2),(X+.24,y-.2,h+.2),(X+.27,y-.2,h+.5),(X,y-.2,h+.98),(X-.27,y-.2,h+.5)],WHITE)
    for i in range(n+1): X=x0+(x1-x0)*i/n; b.box(X,y-.1,0,.62,.8,h+.5,WHITE); b.ball(X,y-.1,h+.85,.3,GOLDP,mul(SOFT,2.2))
    for i in range(n): X=x0+(x1-x0)*(i+.5)/n; b.box(X,y-.30,.8,2.4,.06,1.1,tone(OCHRE,1.12)); flood(X,y-1.5,.15,X,y,2.2,16,WARM,.5,140)
    b.done()

def stupa(x,y,h,m=STONE,gold=True):
    b=B('stupa'); b.at(x,y); r=h*.30
    b.loft(SQ,[(0,r*1.2),(h*.03,r*1.2),(h*.03,r*1.08),(h*.07,r*1.08),(h*.075,r*1.14),(h*.09,r*1.14)],m); balustrade(b,-r*1.1,r*1.1,-r*1.1,h*.09,h*.035,m,.3)
    z=h*.09; q=r*.95
    for i in range(4): th=h*(.062-.006*i); b.loft(RED4,[(z,q),(z+th*.55,q*.95),(z+th*.6,q*1.06),(z+th*.85,q*1.08),(z+th,q*.92)],tone(m,1-.05*(i%2))); leafs(b,RED4,q*1.05,z+th*.85,h*.022,m,per=4); z+=th; q*=.84
    arch(b,0,-r*.98,h*.10,r*.42,h*.12,m,mul(WARM,2.4),GOLD)
    P=[(z,q*1.02)]+[(z+h*.20*t,q*(1.02-.10*t-.52*t**3.2)) for t in [i/10 for i in range(1,11)]]; b.loft(CIRC(28),P,m,smooth=True); z+=h*.20
    b.loft(RED4,[(z,q*.46),(z+h*.03,q*.46),(z+h*.034,q*.54),(z+h*.045,q*.54)],m); z+=h*.045; k=14; top=h-z
    for i in range(k): t=i/k; c=q*.42*(1-t)**1.1+.03; b.loft(CIRC(14),[(z,c*.8),(z+top*.7/k*.4,c),(z+top*.7/k*.8,c*.8)],GOLD if gold and i>k*.35 else m,smooth=True); z+=top*.7/k
    b.loft(CIRC(8),[(z,.1),(h,.012)],GOLD); b.done()
    for i in (-1,1): flood(x+i*r*1.5,y-r*1.7,.4,x,y,h*.45,h*h*.72,SOFT,.8)
    flood(x,y-r*1.25,h*.12,x,y,h*.8,h*h*.4,WARM,.5); flood(x-3,y-16,h*.8,x,y,h*.6,h*h*1.5,SOFT,1.2,40)

def independence(x,y,h=24):                              # sandstone lotus bud on four legs
    b=B('independence'); b.at(x,y); r=h*.215; m=BRICK
    for i in range(5): b.box(0,0,i*.26,r*4.0-i*.9,r*4.0-i*.9,.26,STONE)
    z=1.3; H=h*.235
    for sx in (-1,1):
        for sy in (-1,1):
            b.loft(RED4,[(z,r*.40),(z+.35,r*.40),(z+.45,r*.34),(z+H*.78,r*.33),(z+H*.82,r*.38),(z+H,r*.40)],m,sx*r*.60,sy*r*.60)
            for k in range(3): b.box(sx*r*.60,-r*.95-.03,z+H*(.2+.2*k),r*.36,.06,.10,tone(m,1.3))
    b.box(0,0,z+.05,r*1.0,r*1.0,H*.72,DARK,mul(AMBER,.35)); b.box(0,0,z+H*.80,r*1.62,r*1.62,H*.2,m); z+=H
    W=[1.00,.97,.89,.77,.62,.45]; T=[.135,.118,.100,.083,.066,.052]
    for t,(q,th) in enumerate(zip(W,T)):
        q*=r; th*=h; nx=(W[t+1] if t<5 else .30)*r
        b.loft(RED4,[(z,q*.93),(z+th*.08,q*.97),(z+th*.12,q*.91),(z+th*.58,q*.90),(z+th*.62,q*.97),(z+th*.70,q*1.03),(z+th*.80,q*1.04),(z+th*.84,q*.97),(z+th,nx*.95)],tone(m,1.06-.03*t))
        leafs(b,RED4,q*1.02,z+th*.80,th*.24,tone(m,1.2),per=5,lean=.05)
        for k in range(8):                               # naga heads curl out at every corner
            a=k/8*math.tau; e=1.02 if k%2==0 else 1.10; horn(b,math.cos(a)*q*e,math.sin(a)*q*e,z+th*.62,math.cos(a),math.sin(a),th*.42,tone(m,1.25))
        for c in range(5):                               # false windows and pilasters
            X=(c-2)*q*.24; b.box(X,-q*.91-.03,z+th*.14,q*.05,.08,th*.42,tone(m,1.35))
            if c in (1,2,3): b.face([(X-q*.07,-q*.915,z+th*.18),(X+q*.07,-q*.915,z+th*.18),(X+q*.07,-q*.905,z+th*.46),(X,-q*.905,z+th*.54),(X-q*.07,-q*.905,z+th*.46)],DARK,mul(AMBER,1.1))
        z+=th
    q=r*.30; b.loft(CIRC(18),[(z,q*.8),(z+h*.012,q*1.15),(z+h*.03,q*1.2),(z+h*.055,q*.9),(z+h*.085,q*.45),(z+h*.12,q*.16),(z+h*.17,.02)],GOLD,smooth=True); b.done()
    for i in (-1,1):
        flood(x+i*r*1.9,y-r*3.0,.5,x,y,h*.5,330,WARM,1.2,80); flood(x+i*r*.9,y-r*2.2,1.6,x,y,h*.75,260,WARM,.8,60); flood(x+i*r*2.6,y-r*1,.5,x,y,h*.45,160,AMBER,1)
    flood(x,y-r*3.4,h*.55,x,y,h*.98,130,SOFT,.8,40)
def museum(x,y):
    b=B('museum'); b.at(x,y); t=dict(tile=REDT,edge=tone(REDT,.62),trim=(.62,.24,.10,.5,0),ped=(TERRA,tone(TERRA,.55),GOLDP))
    b.box(0,0,0,31,11,1.4,STONE)
    for k in range(6): b.box(0,-5.7-k*.3,0,7,.32,1.4-k*.23,STONE)
    b.box(0,1,1.4,30,8,5.6,TERRA)
    for i in range(-9,10):
        if abs(i)>1: X=i*1.56; column(b,X,-4.6,1.4,5.2,.2,TERRA,tone(TERRA,1.2)); arch(b,X+.78*(1 if i<0 else -1),-3.02,1.9,.72,3.5,TERRA,mul(WARM,u(.8,1.8)),tone(TERRA,1.25))
    b.box(0,-4.6,6.6,30.6,.8,.4,TERRA)
    b.M=b.M@Matrix.Rotation(math.pi/2,4,'Z')
    for L,w,ze,zr in ((16.4,6.4,6.9,10.3),(11.4,5.6,8.3,12.2)): roof(b,-L,L,w,ze,zr,back=True,horns=1.6,**t)
    for sx in (-1,1): b.at(x+sx*12.4,y); b.box(0,-3,1.4,5.4,5,5.6,TERRA); arch(b,0,-5.55,1.7,2.0,4.8,TERRA,mul(WARM,1.7),tone(TERRA,1.3)); roof(b,-6.6,5,4.0,7.2,11.2,horns=1.6,**t); roof(b,-5.6,5,3.0,9.0,13.0,horns=1.5,**t); spire(b,0,-1,11.8,.9,4.4,tone(BRICK,1.1),4,.5,leaf=False)
    b.at(x,y); b.box(0,-4,1.4,6.4,4,6.4,TERRA); arch(b,0,-6.05,1.6,2.7,5.8,TERRA,mul(SOFT,2.2),GOLDP)
    roof(b,-7.2,5,5.4,8.2,14.2,horns=2,**t); roof(b,-6.0,5,4.2,10.8,16.8,horns=1.9,**t); spire(b,0,0,15.0,1.7,7.6,tone(BRICK,1.15),5,.5); b.done()
    for i in range(-3,4):
        flood(x+i*4.6,y-7.5,.4,x+i*4.6,y-3,8,150 if i else 260,(1.,.52,.24),1.2)
    for i in (-1,1): flood(x+i*4.5,y-6,9,x,y,17,130,WARM,.8)
    for i in range(-3,4): flood(x+i*4.8,y-23,10,x+i*4.4,y,11.5,190,(1.,.66,.40),2,44)
    flood(x,y-24,14,x,y,18,420,SOFT,1.6,30)

def market(x,y):                                       # Phsar Thmei: stepped art-deco dome with four arms
    b=B('market'); b.at(x,y); m=(.84,.60,.24,.7,0); O=CIRC(24)
    for s in (-1,1):
        for k in range(4):
            w=15-k*1.2; h=2.1; z=.0+k*1.75; b.box(s*(9+w/2-1.5),0,z,w,8.6-k*1.7,h,tone(m,1-.04*(k%2))); b.box(s*(9+w/2-1.5),-(4.3-k*.85)-.1,z+h-.32,w+.3,.5,.22,WHITE)
            n=int(w/1.05)
            for i in range(n): X=s*(8+(i+.5)*w/n*1.0); b.face([(X-.34,-(4.3-k*.85)-.02,z+.25),(X+.34,-(4.3-k*.85)-.02,z+.25),(X+.34,-(4.3-k*.85)-.02,z+1.5),(X-.34,-(4.3-k*.85)-.02,z+1.5)],DARK,mul(SOFT,u(.7,2.0)))
        for k in range(4): b.box(s*(24+k*-.1),0,k*1.75,1.2,9.6-k*1.8,2.7,WHITE)
    z=0; q=11.2
    for k,(dq,dh) in enumerate(((0,4.0),(1.2,2.5),(1.4,2.2),(1.5,2.0),(1.6,1.7),(1.6,1.4),(1.4,1.0))):
        q-=dq; b.loft(O,[(z,q),(z+dh*.78,q),(z+dh*.78,q+.32),(z+dh,q+.32),(z+dh,q-.6)],tone(m,1.02-.03*(k%2)))
        n=max(10,int(q*4.4))
        for i in range(n):
            a=i/n*math.tau; 
            if math.sin(a)<.25: c,s=math.cos(a),math.sin(a); w=.27; T=(-s*w,c*w); rr=q*math.cos(math.pi/24)+.06 if True else q; X,Y=c*(q+.03),s*(q+.03); b.face([(X-T[0],Y-T[1],z+dh*.14),(X+T[0],Y+T[1],z+dh*.14),(X+T[0],Y+T[1],z+dh*.68),(X-T[0],Y-T[1],z+dh*.68)],DARK,mul(SOFT,u(1.,2.2)))
        z+=dh
    b.loft(O,[(z,q-.6),(z+.5,q*.62),(z+.9,q*.3),(z+1.1,.15)],m,smooth=True); b.loft(CIRC(8),[(z+1,.14),(z+3.4,.03)],GOLD)
    b.box(0,-11.4,0,9,3,4.4,m); b.box(0,-11.4,4.4,9.6,3.6,.4,WHITE); b.box(0,-11.2,4.8,6.4,2.6,1.6,m); b.box(0,-11.2,6.4,7,3,.3,WHITE)
    for i in (-1,0,1): arch(b,i*2.7,-12.92,.3,1.9,3.6,m,mul(SOFT,2.6),WHITE)
    b.done()
    for i in (-1,1): flood(x+i*7,y-15,.5,x+i*2,y-4,12,260,WARM,1.4); flood(x+i*17,y-9,.4,x+i*16,y-2,6,170,WARM,1.4); flood(x+i*4,y-12,7,x,y,16,130,SOFT,.8); flood(x+i*3,y-13,14,x,y,18,90,SOFT,.6,50)

def watphnom(x,y):
    b=B('watphnom'); b.at(x,y)
    b.loft(CIRC(40),[(0,17,10),(1.2,16.2,9.4),(3.0,13,7.6),(4.8,9.6,6),(5.8,7.6,4.8)],(.045,.07,.03,.95,0),smooth=True)
    for k in range(14): b.box(0,-9.6+k*.36,k*.42,2.6,.4,.42,STONE)
    for s in (-1,1): b.tube([(s*1.6,-10,.6),(s*1.6,-7,3.6),(s*1.6,-4.8,6.2)],[.22,.2,.18],WHITE); horn(b,s*1.6,-10.1,.5,0,-1,1.5,WHITE)
    b.done(); b=B('vihara'); b.at(x,y-1.2,5.8)
    b.box(0,0,0,8.6,5,.5,WHITE); b.box(0,.4,.5,6.4,3.4,3,CREAM)
    for i in range(-3,4): column(b,i*1.3,-2.2,.5,3,.13)
    for i in (-2,-1,1,2): arch(b,i*1.3,-1.32,.8,.55,1.8,CREAM,mul(WARM,1.8),GOLD)
    arch(b,0,-1.33,.6,.9,2.4,CREAM,mul(SOFT,2.4),GOLD); b.M=b.M@Matrix.Rotation(math.pi/2,4,'Z'); roof(b,-5,5,2.9,3.5,5.7,REDT,TILEG,horns=1,back=True); roof(b,-3.4,3.4,2.4,4.3,6.6,REDT,TILEG,horns=1,back=True); b.at(x,y-1.2,5.8); roof(b,-3.1,0,1.8,3.5,6.2,REDT,TILEG,horns=1); b.done()
    b=B('wpstupa'); b.at(x,y+3,5.2); h=19; m=(.74,.73,.70,.7,0)
    P=[(0,5.2),(1,5.2),(1,4.6),(2.2,4.6),(2.2,4.1),(3.4,4.1),(3.6,3.7)]+[(3.6+5.4*t,3.75-.35*t-2.2*t**2.6) for t in [i/12 for i in range(1,13)]]+[(9.0,1.5),(9.9,1.5),(9.9,1.2)]; b.loft(CIRC(32),P,m,smooth=True)
    z=9.9
    for i in range(16): c=1.15*(1-i/16)**1.05+.05; b.loft(CIRC(16),[(z,c*.82),(z+.18,c),(z+.36,c*.82)],m if i<11 else GOLD,smooth=True); z+=.40
    b.loft(CIRC(8),[(z,.08),(h,.012)],GOLD); b.done()
    for i in (-1,1): flood(x+i*5.5,y-3,6.2,x,y+3,13,420,SOFT,.8); flood(x+i*4,y-5.2,6,x,y-1,9,80,WARM,.6); flood(x+i*9,y-11,.5,x+i*5,y-2,4,130,(.75,1.,.55),1.5); flood(x+i*13,y-12,17,x,y+3,15.5,620,SOFT,1.2,34); flood(x+i*4,y-17,13,x,y-1,10.5,190,SOFT,1.2,36)

# ---------------------------------------------------------------- modern city
def lit(p=.42,warm=.75):                                # one room: mostly dark, some warm, a few cool or bright
    if R.random()>p: return mul(COOL,u(.004,.03)) if R.random()<.8 else mul(SOFT,u(.05,.16))
    c=WARM if R.random()<.45 else SOFT; c=c if R.random()<warm else COOL
    return mul(c,min(2.6,R.lognormvariate(-.55,.7)))
def facade(b,w,h,z,cols,rows,m,p,style='punch',y=0,seed=0,led=False):
    """A wall in the local x-z plane at depth y, facing -y, with recessed or continuous glazing."""
    cw=w/cols; rh=h/rows; d=.16
    for r in range(rows):
        floor=.35 if R.random()<.25 else 1.; q=p*floor*(1.5 if R.random()<.12 else 1); z0=z+r*rh
        for c in range(cols):
            x0=-w/2+c*cw
            if style=='punch': a,e,f,g=x0+cw*.18,x0+cw*.82,z0+rh*.24,z0+rh*.84
            elif style=='ribbon': a,e,f,g=x0+cw*.02,x0+cw*.98,z0+rh*.34,z0+rh*.92
            elif style=='fin': a,e,f,g=x0+cw*.10,x0+cw*.90,z0+rh*.05,z0+rh*.93
            else: a,e,f,g=x0+cw*.10,x0+cw*.90,z0+rh*.10,z0+rh*.86
            em=lit(min(.95,q)); b.face([(a,y+d,f),(e,y+d,f),(e,y+d,g),(a,y+d,g)],GLASS,em)
            b.face([(a,y,f),(e,y,f),(e,y+d,f),(a,y+d,f)],tone(m,.9)); b.face([(a,y,g),(a,y+d,g),(e,y+d,g),(e,y,g)],tone(m,.7)); b.face([(a,y,f),(a,y+d,f),(a,y+d,g),(a,y,g)],tone(m,.8)); b.face([(e,y,f),(e,y,g),(e,y+d,g),(e,y+d,f)],tone(m,.8))
            b.face([(x0,y,z0),(x0+cw,y,z0),(x0+cw,y,f),(x0,y,f)],m); b.face([(x0,y,g),(x0+cw,y,g),(x0+cw,y,z0+rh),(x0,y,z0+rh)],m); b.face([(x0,y,f),(a,y,f),(a,y,g),(x0,y,g)],m); b.face([(e,y,f),(x0+cw,y,f),(x0+cw,y,g),(e,y,g)],m)
        if style=='balcony' and r:
            b.box(0,y-.35,z0,w,.7,.09,m); b.box(0,y-.68,z0+.09,w,.04,rh*.26,STEEL)
        if style=='ribbon': b.box(0,y-.10,z0,w+.1,.2,rh*.12,m)
    if style=='fin':
        for c in range(0,cols+1,2): b.box(-w/2+c*cw,y-.16,z,.12,.32,h,m)
BEACONS=[]
def tower(x,y,w,d,h,m=CONC,style='punch',p=.42,rot=0,crown=None,cw=.86,rh=.98,z=0,name='tower',mast=0,trim=None):
    b=B(name); cols=max(3,round(w/cw)); rows=max(3,round(h/rh)); dc=max(3,round(d/cw))
    T=Matrix.Translation((x,y,z))@Matrix.Rotation(rot,4,'Z')
    b.M=T@Matrix.Translation((0,-d/2,0)); facade(b,w,h,0,cols,rows,m,p,style)
    b.M=T@Matrix.Rotation(math.pi/2,4,'Z')@Matrix.Translation((0,-w/2,0)); facade(b,d,h,0,dc,rows,tone(m,.92),p,style)
    b.M=T@Matrix.Rotation(-math.pi/2,4,'Z')@Matrix.Translation((0,-w/2,0)); facade(b,d,h,0,dc,rows,tone(m,.92),p,style)
    b.M=T; b.box(0,0,h,w+.3,d+.3,.35,tone(m,1.05)); b.box(-w*.18,0,h+.3,w*.34,d*.5,1.1,tone(m,.8)); b.box(w*.24,.5,h+.3,w*.2,d*.3,.7,STEEL)
    if crown=='step': b.box(0,0,h+.3,w*.74,d*.74,2.2,m); b.box(0,0,h+2.5,w*.48,d*.48,1.8,tone(m,1.1)); b.box(0,-d*.24-.02,h+2.8,w*.40,.05,.9,WHITE,mul(SOFT,2.2)); h+=4.2
    if crown=='frame':
        for i in range(5): b.box(-w*.4+i*w*.2,0,h+.3,.25,d*.6,3,m)
        for i in range(3): b.box(0,0,h+1.0+i*.95,w*.9,d*.62,.16,m)
        b.box(0,0,h+3.3,w*1.06,d*.8,.3,tone(m,1.1)); b.box(0,-d*.40-.02,h+3.3,w*1.04,.05,.22,WHITE,mul(COOL,3)); h+=3.6
    if crown=='slope': b.face([(-w/2,-d/2,h),(w/2,-d/2,h),(w/2,-d/2,h+w*.42)],GLASS,mul(COOL,.05)); b.face([(-w/2,-d/2,h),(w/2,-d/2,h+w*.42),(w/2,d/2,h+w*.42),(-w/2,d/2,h)],m); h+=w*.42
    if crown=='sign': c=R.choice([(1,.12,.08),(.15,.45,1),(1,.7,.2)]); b.box(0,-d/2-.1,h-1.5,w*.72,.1,1.3,DARK); [b.box((i-2)*w*.12,-d/2-.18,h-1.2,w*.07,.04,.72,WHITE,mul(c,4)) for i in range(5)]
    if trim:
        for s in (-1,1): b.box(s*(w/2+.02),-d/2-.03,0,.12,.12,h,WHITE,mul(trim,2.4))
        b.box(0,-d/2-.06,h+.25,w,.1,.12,WHITE,mul(trim,2.4))
    if mast: b.tube([(0,0,h),(0,0,h+mast*.5),(0,0,h+mast)],[.16,.09,.03],STEEL); h+=mast
    b.done(); BEACONS.append((x,y,z+h+.2)); return h

def vattanac(x,y,H=54):                                 # the sail: glass floors that lean back into a tall fin
    b=B('vattanac'); b.at(x,y); F=58; right=5.2; top=H*.90; left=lambda z:-8.6+13.0*max(0,(z/top-.16)/.84)**2.6; edges=[]
    def plan(z):
        l=left(z); c=(l+right)/2; w=(right-l)/2; dep=3.0+2.6*(w/6.9); o=[]
        for i in range(35): a=math.pi+math.pi*i/34; e=.72; ca,sa=math.cos(a),math.sin(a); o.append((c+w*math.copysign(abs(ca)**e,ca),dep*math.copysign(abs(sa)**.9,sa)*1.0))
        return o
    for k in range(F):
        z0=top*k/F; z1=top*(k+1)/F; A=plan(z0); C=plan(z1); fl=u(.25,.75) if R.random()<.8 else .95
        for i in range(34):
            (x0,y0),(x1,y1)=A[i],A[i+1]; (X0,Y0),(X1,Y1)=C[i],C[i+1]; b.face([(x0,y0,z0+.26),(x1,y1,z0+.26),(X1,Y1,z1),(X0,Y0,z1)],GLASS,lit(fl*.8,.45),0,False)
            q=lambda p,s:((p[0]-(left(z0)+right)/2)*(1+s)+(left(z0)+right)/2,p[1]*(1+s*1.6)); a,c=q((x0,y0),.02),q((x1,y1),.02)
            b.face([(*a,z0),(*c,z0),(*c,z0+.26),(*a,z0+.26)],(.6,.62,.66,.3,.4),(0,0,0),1 if k>4 else 0); b.face([(*a,z0+.26),(*c,z0+.26),(x1,y1,z0+.26),(x0,y0,z0+.26)],STEEL)
        b.face([(right,0,z0),(right,4,z0),(right,4,z1),(right,0,z1)],CONC)
        if k%8==3 and k>8: edges.append((x+left(z0),y,z0))
    b.box(right+.55,-.6,0,1.1,5.0,H,(.30,.32,.36,.3,.5)); b.box(right+.55,-3.16,1,.32,.1,H-1,WHITE,(0,0,0),1); b.tube([(right+.55,-.6,H),(right+.55,-.6,H+4)],[.14,.03],STEEL)
    b.box(-1.5,0,0,17,9,3.2,CONC); b.box(-1.5,-4.55,.4,16,.1,2.2,GLASS,mul(SOFT,1.6)); b.done()
    for i in (-1,1): flood(x+i*7,y-9,3.6,x,y-2,26,900,(.62,.78,1.),2)
    BEACONS.append((x+right+.55,y-.6,H+4.2)); return edges,(x+right+1.1,y,H),(x+right+.55,y-.6,H)

def shops(x0,n,y,seed):                                 # narrow, mismatched four-storey shophouses
    b=B('shops'); x=x0; pal=[(.70,.52,.30),(.62,.62,.56),(.40,.52,.54),(.72,.44,.30),(.66,.60,.36),(.52,.40,.42)]
    for i in range(n):
        w=u(2.2,2.9); f=R.randint(3,5); h=1.6*f+.7; m=(*R.choice(pal),.8,0); b.at(x+w/2,y); b.box(0,2.5,0,w,5,h,m); s=R.choice([(1,.5,.18),(.3,.7,1),(1,.2,.2),(.3,1,.5),(1,.82,.5)])
        b.face([(-w*.42,-.02,.1),(w*.42,-.02,.1),(w*.42,-.02,1.35),(-w*.42,-.02,1.35)],DARK,mul(SOFT,u(1.4,3.4))); b.box(0,-.45,1.5,w*.94,.9,.08,RED if i%3 else BLUE); b.box(0,-.10,1.65,w*.8,.12,.42,DARK,mul(s,u(1.2,2.6)))
        for k in range(1,f):
            z=k*1.6+.7; b.box(0,-.3,z-.1,w*.96,.6,.1,WHITE); balustrade(b,-w*.46,w*.46,-.55,z,.42,WHITE,.26)
            for j in (-1,1): X=j*w*.23; b.face([(X-w*.16,-.02,z+.05),(X+w*.16,-.02,z+.05),(X+w*.16,-.02,z+1.15),(X-w*.16,-.02,z+1.15)],GLASS,lit(.55,.9))
        b.box(0,0,h,w+.1,.3,.5,tone(m,1.15)); b.box(u(-.5,.5),3,h,.9,.9,1.0,STEEL); x+=w
    b.done(); return x
def colonial(x,y,w=24,floors=3,m=CREAM,name='colonial'):   # riverside hotel: arcade, shutters, mansard roof
    b=B(name); b.at(x,y); n=int(w/2); fh=2.7; h=floors*fh; b.box(0,3.5,0,w,7,h,m)
    for f in range(floors):
        z=f*fh; b.box(0,-.16,z+fh-.24,w+.5,.42,.24,WHITE)
        for i in range(n):
            X=-w/2+(i+.5)*w/n; arch(b,X,0,z+.35,.92 if f else 1.3,1.9,m,lit(.7 if f else 1,1) if f else mul(SOFT,u(1.4,2.6)),WHITE); b.box(X+w/n/2,-.06,z,.2,.14,fh,WHITE)
            if f: balustrade(b,X-.62,X+.62,-.36,z+.06,.4,DARK,.18)
    b.loft(SQ,[(h,w/2+.25,3.75),(h+.3,w/2+.25,3.75),(h+2.0,w/2-1.4,2.4),(h+2.1,w/2-1.4,2.4)],(.20,.10,.08,.6,0),0,3.5)
    for i in range(1,n,2): X=-w/2+(i+.5)*w/n; b.box(X,.45,h+.35,1.0,1.2,1.2,WHITE); b.face([(X-.32,-.17,h+.5),(X+.32,-.17,h+.5),(X+.32,-.17,h+1.35),(X-.32,-.17,h+1.35)],DARK,lit(.6,1))
    b.box(0,-.3,h,5.4,1,2.4,WHITE); b.face([(-2.9,-.82,h+2.4),(2.9,-.82,h+2.4),(0,-.82,h+3.9)],m); b.done()
    for i in range(int(w/6)): X=x-w/2+(i+.5)*w/int(w/6); flood(X,y-2.4,.3,X,y,h*.8,75,WARM,1.2)
def crane(x,y,h,arm,s=1):
    b=B('crane'); b.at(x,y); m=(.62,.40,.08,.5,.2)
    for i in range(int(h/1.1)): z=i*1.1; b.tube([(-.35,0,z),(.35,0,z+1.1)],[.05,.05],m,n=3); b.tube([(.35,0,z),(-.35,0,z+1.1)],[.05,.05],m,n=3)
    for q in (-.35,.35): b.tube([(q,0,0),(q,0,h)],[.07,.07],m,n=4)
    for z in (0,.8): b.tube([(-s*arm*.35,0,h+z),(s*arm,0,h+z*.4)],[.07,.05],m,n=4)
    b.tube([(0,0,h),(0,0,h+3.2)],[.1,.06],m); b.tube([(0,0,h+3.2),(s*arm*.8,0,h+.5)],[.03,.03],m,n=3); b.tube([(0,0,h+3.2),(-s*arm*.33,0,h+.8)],[.03,.03],m,n=3); b.box(-s*arm*.3,0,h-.9,1.2,.7,1,CONC); b.done()
    BEACONS.append((x,y,h+3.4)); BEACONS.append((x+s*arm,y,h+.6))

# ---------------------------------------------------------------- the riverside
def tree(b,x,y,h,r):
    b.at(x,y); b.tube([(0,0,0),(u(-.1,.1),0,h*.5),(u(-.3,.3),0,h*.8)],[.16,.12,.07],BARK); C=[(u(-.5,.5)*r,u(-.4,.4)*r,h+u(-.25,.35)*r,r*u(.5,.78)) for _ in range(7)]
    for _ in range(int(330*r)):
        cx,cy,cz,cr=R.choice(C); a=u(0,math.tau); t=u(-.9,1); k=math.sqrt(max(0,1-t*t)); n=Vector((math.cos(a)*k,math.sin(a)*k,t)); p=Vector((cx,cy,cz))+n*cr*u(.8,1.05); T=n.orthogonal().normalized(); T.rotate(Matrix.Rotation(u(0,6),3,n)); S=n.cross(T); s=u(.10,.19); g=u(.6,1.5)*(1+.35*t)
        b.face([p+T*s,p+S*s*.7+n*.05,p-T*s,p-S*s*.7-n*.04],(LEAF[0]*g,LEAF[1]*g,LEAF[2]*g,.7,0))
def palm(b,x,y,h):                                      # sugar palm, Cambodia's national tree
    b.at(x,y); q=u(-.4,.4); b.tube([(0,0,0),(q*.3,0,h*.5),(q,0,h)],[.17,.13,.11],BARK)
    for _ in range(58):
        a=u(0,math.tau); t=u(-.55,1); k=math.sqrt(1-t*t); d=Vector((math.cos(a)*k,math.sin(a)*k,t)); o=Vector((q,0,h)); T=d.cross(Vector((0,0,1))).normalized(); L=u(1.0,1.45); g=u(.7,1.5)
        for s in (-.42,-.14,.14,.42): e=(d+T*s).normalized(); b.face([o+d*.25,o+e*L*.72+T*.07,o+e*L-Vector((0,0,.12)),o+e*L*.72-T*.07],(LEAF[0]*g*1.1,LEAF[1]*g,LEAF[2]*g,.6,0))
def quay(W):
    b=B('quay'); b.box(0,40,-.1,W,80,.1,ROAD); b.box(0,2.6,0,W,5.2,1.0,PAVE); b.box(0,.05,-2,W,.5,3.0,STONE); b.box(0,-.15,1.0,W,.9,.14,WHITE)
    b.box(0,-.62,.90,W,.05,.09,WHITE,mul(AMBER,1.5)); b.face([(-W/2,-.215,.1),(W/2,-.215,.1),(W/2,-.215,.9),(-W/2,-.215,.9)],STONE,mul(AMBER,.035))
    n=int(W/1.0)
    for i in range(int(W/3)): b.box(-W/2+i*3,-.25,-2,.3,.16,3.0,tone(STONE,.8))
    b.box(0,.1,1.55,W,.06,.06,STEEL); b.box(0,.1,1.85,W,.07,.07,STEEL)
    for i in range(n): b.box(-W/2+i*1.0,.1,1.14,.06,.06,.72,STEEL)
    b.done()
    b=B('lamps')
    for i in range(int(W/8)+1):
        x=-W/2+i*8; b.at(x,1.0,1.0); b.tube([(0,0,0),(0,0,.4),(0,0,3.2)],[.13,.07,.05],DARK)
        for s in (-1,0,1): b.tube([(0,0,2.8),(s*.3,0,2.9),(s*.42,0,3.1+(.35 if not s else 0))],[.04,.035,.03],DARK); b.ball(s*.42,0,3.28+(.35 if not s else 0),.17,WHITE,mul(SOFT,11))
        LIGHTS.append((x,.6,4.2,x,.6,0,36,WARM,.4,170))
        if i%1==0:                                       # flags along Sisowath Quay
            q=x+4; b.at(q,1.4,1.0); b.tube([(0,0,0),(0,0,4.6)],[.05,.035],WHITE); s=1 if i%2 else -1
            for k,(m,zz,hh) in enumerate(((BLUE,3.5,.25),(RED,3.75,.42),(BLUE,4.17,.25))):
                for j in range(5): a=j*.28; c=(j+1)*.28; w=lambda t:.10*math.sin(t*5+i); b.face([(a,w(a),zz-a*.05),(c,w(c),zz-c*.05),(c,w(c),zz+hh-c*.05),(a,w(a),zz+hh-a*.05)],m,mul(m,.35))
            b.box(.7,-.09,3.86,.26,.02,.2,WHITE,(.3,.3,.3))
    b.done()
def crowd(W,n):                                         # people along the railing, some filming
    b=B('crowd')
    for _ in range(n):
        x=max(-W/2,min(W/2,R.gauss(R.choice([-90,-62,-34,-8,8,34,62,90]),9))); y=u(.6,3.6); h=u(.58,.76); m=(*R.choice([(.5,.1,.1),(.1,.2,.5),(.5,.45,.4),(.08,.08,.1),(.5,.35,.1),(.1,.35,.3)]),.8,0); b.at(x,y,1.0,u(-.4,.4),h/.7)
        b.box(-.06,0,0,.09,.1,.3,DARK); b.box(.06,0,0,.09,.1,.3,DARK); b.loft(CIRC(7),[(.28,.12,.09),(.42,.13,.09),(.56,.15,.09),(.62,.07,.06)],m); b.ball(0,0,.72,.085,(.30,.18,.11,.7,0),n=7)
        if R.random()<.4: s=R.choice((-1,1)); b.tube([(s*.14,0,.55),(s*.17,-.14,.70),(s*.10,-.2,.84)],[.035,.03,.025],m,n=4); b.box(s*.09,-.21,.84,.07,.015,.12,DARK,mul(COOL,3))
    b.done()
def cars(W,n):
    b=B('cars')
    for i in range(n):
        x=u(-W/2,W/2); y=R.choice((6.8,8.6)); s=1 if y>7 else -1; m=(*R.choice([(.5,.5,.52),(.05,.05,.06),(.45,.04,.04),(.6,.6,.6),(.55,.34,.05),(.05,.12,.3)]),.25,.3); b.at(x,y,0,0,1)
        b.box(0,0,.18,2.0,.85,.34,m); b.loft(SQ,[(.5,.68,.40),(.88,.44,.34)],GLASS); b.box(0,0,.86,.86,.66,.05,m)
        for q in (-.62,.62): b.ball(q,-.40,.2,.19,DARK,n=8)
        b.box(s*1.01,-.25,.32,.04,.2,.12,WHITE,mul(SOFT,18)); b.box(-s*1.01,-.25,.34,.04,.2,.1,RED,(6,.2,.1))
    b.done()
