import sys,glob
from PIL import Image, ImageDraw
files=sorted(glob.glob(sys.argv[1]+'-*.png')); cols=int(sys.argv[3]) if len(sys.argv)>3 else 6
ims=[Image.open(f) for f in files]; w,h=ims[0].width//3,ims[0].height//3
rows=(len(ims)+cols-1)//cols; out=Image.new('RGB',(w*cols,h*rows),'white')
for k,i in enumerate(ims):
    i=i.resize((w,h)); ImageDraw.Draw(i).text((4,h-14),str(k),fill='yellow'); out.paste(i,((k%cols)*w,(k//cols)*h))
out.save(sys.argv[2])
