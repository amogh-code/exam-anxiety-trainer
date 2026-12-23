# EXR light maps -> denoised, square-root coded JPEGs (value/4, then sqrt), so 0..4 of light fits in 8 bits.
import os,sys; os.environ['OPENCV_IO_ENABLE_OPENEXR']='1'
import cv2,numpy as np
from pyoidn import denoise
import OpenEXR
def load(p):
    c=OpenEXR.File(p).channels(); k='RGB' if 'RGB' in c else 'RGBA' if 'RGBA' in c else None
    return (c[k].pixels[...,:3] if k else np.stack([c[x].pixels for x in 'RGB'],-1)).astype(np.float32)
OUT='assets/'
for f in sys.argv[1:]:
    a=load(os.path.expanduser(f'~/bake/out/{f}.exr')); a=np.nan_to_num(a).clip(0,60)
    print(f,a.shape,'mean',a.mean().round(3),'p99',np.percentile(a,99).round(2),'max',a.max().round(2))
    rgb=np.ascontiguousarray(a)
    d=denoise(rgb,hdr=True)
    d=np.asarray(d)[...,::-1]
    v=np.sqrt((d/4).clip(0,1)); v=(v*255+np.random.default_rng(1).random(v.shape)*.9).clip(0,255).astype(np.uint8)
    cv2.imwrite(OUT+f+'.jpg',v,[cv2.IMWRITE_JPEG_QUALITY,84,cv2.IMWRITE_JPEG_PROGRESSIVE,1])
    print(os.path.getsize(OUT+f+'.jpg')//1024,'KB')
