"""Builds the exam hall in Blender and works out its light twice: morning sun, then tube lights.

  pip install bpy OpenEXR pyoidn opencv-python-headless
  G=floor,front,room,near,desks SPP=64 python light/hall.py bake    # light maps and hall.glb, in ~/bake/out
  python light/hall.py pano                                         # the reflections in the bell
  python light/encode.py floor_sun floor_tube ...                   # smooths them and writes assets/*.jpg
"""
import bpy, math, random, sys, os
from mathutils import Vector, Matrix
random.seed(4)
OUT=os.path.expanduser('~/bake/out'); os.makedirs(OUT,exist_ok=True)
Q=float(os.environ.get('Q','1'))      # quality multiplier
bpy.ops.wm.read_factory_settings(use_empty=True)
S=bpy.context.scene; S.render.engine='CYCLES'; S.cycles.device='CPU'
# three.js coords in, Blender coords out
def B(x,y,z): return Vector((x,-z,y))
W,H,ZF,ZB=7.0,5.2,-11.0,6.0
EYE=(0,1.38,0.25)

def mat(name,col,rough=.9,spec=.0,noise=0,scale=3,stretch=(1,1,1),col2=None,bump=0):
    m=bpy.data.materials.new(name); m.use_nodes=True; n=m.node_tree.nodes; l=m.node_tree.links
    p=n['Principled BSDF']; p.inputs['Roughness'].default_value=rough
    p.inputs['Specular IOR Level'].default_value=spec
    c=tuple((v/255/12.92 if v/255<=.04045 else ((v/255+.055)/1.055)**2.4) for v in col)+(1,)
    if noise:
        c2=col2 or tuple(int(v*(1-noise)) for v in col)
        c2=tuple((v/255/12.92 if v/255<=.04045 else ((v/255+.055)/1.055)**2.4) for v in c2)+(1,)
        tc=n.new('ShaderNodeTexCoord'); mp=n.new('ShaderNodeMapping'); nz=n.new('ShaderNodeTexNoise'); mx=n.new('ShaderNodeMix'); mx.data_type='RGBA'
        mp.inputs['Scale'].default_value=stretch; nz.inputs['Scale'].default_value=scale; nz.inputs['Detail'].default_value=6; nz.inputs['Roughness'].default_value=.65
        l.new(tc.outputs['Object'],mp.inputs['Vector']); l.new(mp.outputs['Vector'],nz.inputs['Vector'])
        rr=n.new('ShaderNodeMapRange'); rr.inputs['From Min'].default_value=.35; rr.inputs['From Max'].default_value=.68
        l.new(nz.outputs['Fac'] if 'Fac' in nz.outputs else nz.outputs[0],rr.inputs['Value']); l.new(rr.outputs['Result'],mx.inputs['Factor'])
        a=[i for i in mx.inputs if i.name=='A' and i.type=='RGBA'][0]; b=[i for i in mx.inputs if i.name=='B' and i.type=='RGBA'][0]
        a.default_value=c; b.default_value=c2
        l.new([o for o in mx.outputs if o.type=='RGBA'][0],p.inputs['Base Color'])
    else: p.inputs['Base Color'].default_value=c
    return m
M=dict(
 upper=mat('upper',(214,226,205),noise=.10,scale=1.2),
 dado=mat('dado',(24,104,104),rough=.45,spec=.25,noise=.22,scale=1.6),
 stripe=mat('stripe',(92,24,22)),
 ceil=mat('ceil',(226,228,214),noise=.08,scale=.8),
 floor=mat('floor',(158,58,40),rough=.17,spec=.5,noise=.30,scale=1.1),
 wood=mat('wood',(186,122,66),rough=.5,spec=.2,noise=.30,scale=5,stretch=(1,9,9)),
 wood2=mat('wood2',(120,70,38),rough=.6,spec=.2,noise=.3,scale=4,stretch=(1,8,8)),
 metal=mat('metal',(30,66,60),rough=.5,spec=.3),
 board=mat('board',(26,32,32),rough=.75,spec=.1,noise=.25,scale=2),
 stage=mat('stage',(150,96,56),rough=.4,spec=.3,noise=.3,scale=4,stretch=(9,1,9)),
 cloth=mat('cloth',(196,40,96),noise=.12,scale=8),
 paper=mat('paper',(240,236,226)),
 frame=mat('frame',(70,96,84),rough=.5,spec=.2),
)
groups={}
def add(group,me,m):
    ob=bpy.data.objects.new(me.name,me); S.collection.objects.link(ob); me.materials.append(M[m]); groups.setdefault(group,[]).append(ob); return ob
def box(group,m,cx,cy,cz,sx,sy,sz,rx=0,skip=''):
    # faces named by three.js axis: x X y Y z Z (lower=min)
    x,y,z=sx/2,sy/2,sz/2
    v=[(-x,-y,-z),(x,-y,-z),(x,y,-z),(-x,y,-z),(-x,-y,z),(x,-y,z),(x,y,z),(-x,y,z)]
    c,s=math.cos(rx),math.sin(rx)
    v=[(a,b*c-d*s,b*s+d*c) for a,b,d in v]
    V=[B(cx+a,cy+b,cz+d) for a,b,d in v]
    F=dict(z=(0,3,2,1),Z=(4,5,6,7),y=(0,1,5,4),Y=(3,7,6,2),x=(0,4,7,3),X=(1,2,6,5))
    me=bpy.data.meshes.new('b'); me.from_pydata(V,[],[f for k,f in F.items() if k not in skip]); me.update(); return add(group,me,m)
def quad(group,m,pts):
    me=bpy.data.meshes.new('q'); me.from_pydata([B(*p) for p in pts],[],[(0,1,2,3)]); me.update(); return add(group,me,m)

# ---- room shell
D=1.45
quad('floor','floor',[(-W,0,ZB),(W,0,ZB),(W,0,ZF),(-W,0,ZF)])
quad('room','ceil',[(-W,H,ZF),(W,H,ZF),(W,H,ZB),(-W,H,ZB)])
def wallx(x,holes):   # wall at x, holes=(z0,z1,y0,y1), normal inward
    zs=sorted({ZF,ZB,*[h[0] for h in holes],*[h[1] for h in holes]}); ys=sorted({0,D,H,*[h[2] for h in holes],*[h[3] for h in holes]})
    for i in range(len(zs)-1):
        for j in range(len(ys)-1):
            zc,yc=(zs[i]+zs[i+1])/2,(ys[j]+ys[j+1])/2
            if any(h[0]<zc<h[1] and h[2]<yc<h[3] for h in holes): continue
            p=[(x,ys[j],zs[i]),(x,ys[j],zs[i+1]),(x,ys[j+1],zs[i+1]),(x,ys[j+1],zs[i])]
            if x<0: p=p[::-1]
            quad('room','dado' if yc<D else 'upper',p)
wins=[(-9.6+i*3.0,-9.6+i*3.0+1.75,1.25,3.75) for i in range(5)]
wallx(-W,wins)
doors=[(-8.2,-6.8,0,2.7),(1.6,3.0,0,2.7)]; vents=[(-5.6+i*3.0,-5.6+i*3.0+1.2,3.5,4.3) for i in range(4)]
wallx(W,doors+vents)
for z,sgn in ((ZF,1),(ZB,-1)):
    for y0,y1,m in ((0,D,'dado'),(D,H,'upper')):
        p=[(-W,y0,z),(W,y0,z),(W,y1,z),(-W,y1,z)]
        quad('room' if sgn<0 else 'front',m,p if sgn>0 else p[::-1])
for x in(-W+.012,W-.012): 
    for a,b in ([(ZF,ZB)]): 
        segs=[(ZF,ZB)]
        hs=wins if x<0 else doors
        zs=ZF
        for h in hs:
            if h[2]<D: box('room','stripe',x,D,(zs+h[0])/2,.024,.07,h[0]-zs); zs=h[1]
        box('room','stripe',x,D,(zs+ZB)/2,.024,.07,ZB-zs)
box('front','stripe',0,D,ZF+.012,2*W,.07,.024); box('room','stripe',0,D,ZB-.012,2*W,.07,.024)
# reveals, frames, bars
def opening(x,h,bars=True):
    z0,z1,y0,y1=h; s=-1 if x<0 else 1; d=.32; cx=x+s*d/2
    for a in((cx,y0-.02,(z0+z1)/2,d,.04,z1-z0+.08),(cx,y1+.02,(z0+z1)/2,d,.04,z1-z0+.08),(cx,(y0+y1)/2,z0-.02,d,y1-y0,.04),(cx,(y0+y1)/2,z1+.02,d,y1-y0,.04)): box('room','upper',*a)
    f=.07; fx=x+s*.06
    for a in((fx,y0+f/2,(z0+z1)/2,.06,f,z1-z0),(fx,y1-f/2,(z0+z1)/2,.06,f,z1-z0),(fx,(y0+y1)/2,z0+f/2,.06,y1-y0,f),(fx,(y0+y1)/2,z1-f/2,.06,y1-y0,f)): box('room','frame',*a)
    if bars:
        box('room','frame',fx,(y0+y1)/2,(z0+z1)/2,.055,y1-y0,.05)
        if y1-y0>1.5:
            box('room','frame',fx,y0+(y1-y0)*.7,(z0+z1)/2,.055,.05,z1-z0)
            n=9
            for i in range(1,n): box('room','metal',x+s*.13,y0+(y1-y0)*i/n,(z0+z1)/2,.018,.018,z1-z0)
for h in wins: opening(-W,h)
for h in vents: opening(W,h)
for h in doors: opening(W,h,False)
# beams
for z in(-8.4,-4.9,-1.4,2.1): box('room','ceil',0,H-.19,z,2*W,.38,.34,skip='Y')
# stage, table, board
box('front','stage',0,.16,ZF+1.05,9.6,.32,2.1,skip='yz')
box('front','wood2',0,2.12,ZF+.035,5.1,1.62,.07,skip='z'); box('front','board',0,2.12,ZF+.075,4.86,1.38,.03,skip='z')
box('front','wood2',0,1.33,ZF+.12,4.9,.05,.13)
box('front','cloth',-3.35,.32+.40,ZF+1.15,1.5,.80,.72)
for i in range(5): box('front','paper',-3.75+(i%3)*.42,.32+.80+.06+(.0 if i<3 else 0),ZF+1.05+(i//3)*.3,.3,.12,.22)
box('front','wood2',3.35,.32+.42,ZF+1.1,.6,.84,.5)
# desks
cols=[-5.4,-3.6,-1.8,0,1.8,3.6,5.4]; rows=[-8.55,-6.95,-5.35,-3.75,-2.15,-.55,1.05,2.65]
for r,z in enumerate(rows):
    for c,x in enumerate(cols):
        near = z in(-2.15,-.55) and abs(x)<2
        g='near' if near else 'desks'
        if x==0 and z==-.55: j=0;a=0
        else: j=random.uniform(-.04,.04); a=0
        x0=x+j
        box(g,'wood',x0,.745,z,.66,.032,.46)
        box(g,'wood2',x0,.60,z+.02,.58,.02,.36)
        box(g,'wood2',x0,.67,z-.19,.58,.12,.018)
        for sx in(-.29,.29):
            for sz in(-.18,.18): box(g,'metal',x0+sx,.365,z+sz,.032,.73,.032,skip='yY')
            box(g,'metal',x0+sx,.09,z,.028,.028,.34)
        zc=z+.62
        if not(x==0 and z==-.55):
            box(g,'wood',x0,.45,zc,.42,.028,.40); box(g,'wood',x0,.80,zc+.205,.42,.20,.022,rx=.12)
            for sx in(-.18,.18):
                box(g,'metal',x0+sx,.22,zc-.17,.026,.44,.026,skip='yY'); box(g,'metal',x0+sx,.45,zc+.18,.026,.90,.026,skip='yY')
# ---- lights
def light(kind,name,loc,energy,col,size=None,rot=None,sy=None):
    d=bpy.data.lights.new(name,kind); d.energy=energy; d.color=col
    if kind=='AREA': d.shape='RECTANGLE'; d.size=size; d.size_y=sy
    if kind=='SUN': d.angle=math.radians(1.1)
    o=bpy.data.objects.new(name,d); o.location=loc; o.rotation_mode='QUATERNION'; o.rotation_quaternion=rot; S.collection.objects.link(o); return o
def look(d): return Vector(d).to_track_quat('-Z','Y')
sunL=[];tubeL=[]
sd=B(1.0,-.21,-.80)-B(0,0,0)
sunL.append(light('SUN','sun',(0,0,0),34,(1,.78,.48),rot=look(sd)))
for h in wins: sunL.append(light('AREA','sky',B(-W-.36,(h[2]+h[3])/2,(h[0]+h[1])/2),260,(.72,.88,1),size=h[1]-h[0],sy=h[3]-h[2],rot=look(B(1,-.12,0)-B(0,0,0))))
for h in vents: sunL.append(light('AREA','sky2',B(W+.36,(h[2]+h[3])/2,(h[0]+h[1])/2),40,(.8,.92,1),size=h[1]-h[0],sy=h[3]-h[2],rot=look(B(-1,-.1,0)-B(0,0,0))))
for h in doors: sunL.append(light('AREA','door',B(W+.36,1.35,(h[0]+h[1])/2),90,(1,.93,.8),size=1.4,sy=2.7,rot=look(B(-1,-.05,0)-B(0,0,0))))
for z in(-8.4,-4.9,-1.4,2.1):
    for x in(-3.6,3.6): tubeL.append(light('AREA','tube',B(x,H-.46,z),62,(.80,1,.90),size=1.25,sy=.05,rot=look((0,0,-1))))
S.world=bpy.data.worlds.new('w'); S.world.use_nodes=True; S.world.node_tree.nodes['Background'].inputs[0].default_value=(0,0,0,1)
cam=bpy.data.objects.new('cam',bpy.data.cameras.new('cam')); S.collection.objects.link(cam); S.camera=cam
cam.location=B(*EYE); cam.rotation_mode='QUATERNION'; cam.rotation_quaternion=look(B(0,.03,-1)-B(0,0,0)); cam.data.sensor_fit='VERTICAL'; cam.data.angle=math.radians(46)
S.cycles.max_bounces=7; S.cycles.diffuse_bounces=6; S.cycles.glossy_bounces=3; S.cycles.sample_clamp_indirect=6; S.cycles.caustics_reflective=False; S.cycles.caustics_refractive=False
def lights(which):
    for o in sunL: o.hide_render=which!='sun'
    for o in tubeL: o.hide_render=which!='tube'
def render(name,w,h,spp,pano=False,loc=None):
    S.render.resolution_x=w; S.render.resolution_y=h; S.render.resolution_percentage=100; S.cycles.samples=spp; S.cycles.use_denoising=True
    if pano:
        cam.data.type='PANO'; 
        try: cam.data.panorama_type='EQUIRECTANGULAR'
        except Exception: cam.data.cycles.panorama_type='EQUIRECTANGULAR'
        cam.location=B(*loc)
    S.render.image_settings.file_format='OPEN_EXR' if pano else 'PNG'; S.render.filepath=f'{OUT}/{name}'; bpy.ops.render.render(write_still=True)
    if pano: cam.data.type='PERSP'; cam.location=B(*EYE)
mode=sys.argv[-1]
if mode=='look':
    S.view_settings.view_transform='AgX'
    for w in('sun','tube'): lights(w); render('look_'+w,960,540,int(48*Q))
if mode=='pano':
    for w in('sun','tube'): lights(w); render('env_'+w,512,256,64,True,(0.5,1.8,-1.6))
if mode=='bake':
    size=dict(floor=1536,room=1024,front=1536,desks=2048,near=1024); which=os.environ['G'].split(',')
    for g in groups:
        for o in bpy.data.objects: o.select_set(False)
        for o in groups[g]: o.select_set(True)
        bpy.context.view_layer.objects.active=groups[g][0]; bpy.ops.object.join(); ob=bpy.context.view_layer.objects.active; ob.name=g; ob.data.name=g; groups[g]=[ob]
    for g in list(groups):
        ob=groups[g][0]
        for o in bpy.data.objects: o.select_set(False)
        ob.select_set(True); bpy.context.view_layer.objects.active=ob
        bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
        bpy.ops.mesh.remove_doubles(threshold=.0001) if g in('room','front') else None
        bpy.ops.uv.smart_project(angle_limit=math.radians(66),island_margin=(.0012 if g in('desks','near') else .002),area_weight=0,scale_to_bounds=False); bpy.ops.object.mode_set(mode='OBJECT')
    for g in which:
        ob=groups[g][0]
        for w in('sun','tube'):
            lights(w); n=int(size[g]*min(1,Q)); img=bpy.data.images.new(f'{g}_{w}',n,n,float_buffer=True)
            for s in ob.material_slots:
                nt=s.material.node_tree; t=nt.nodes.get('BK') or nt.nodes.new('ShaderNodeTexImage'); t.name='BK'; t.image=img; nt.nodes.active=t
            for o in bpy.data.objects: o.select_set(False)
            ob.select_set(True); bpy.context.view_layer.objects.active=ob
            S.cycles.samples=int(os.environ.get('SPP','160')); S.render.bake.margin=6; S.render.bake.view_from='ACTIVE_CAMERA'; S.render.bake.use_pass_direct=True; S.render.bake.use_pass_indirect=True
            bpy.ops.object.bake(type='COMBINED'); img.filepath_raw=f'{OUT}/{g}_{w}.exr'; img.file_format='OPEN_EXR'; img.save(); print('baked',g,w,flush=True)
    if 'floor' in which:
        for o in bpy.data.objects: o.select_set(o.type=='MESH')
        bpy.ops.export_scene.gltf(filepath=f'{OUT}/hall.glb',use_selection=True,export_materials='NONE',export_normals=False,export_yup=True)
