import sys, json, math, collections
# labelscan.py labels.json [W]: label pops: vanish with alpha, appear with alpha, jumps in alpha or place
d=json.load(open(sys.argv[1])); W=float(sys.argv[2]) if len(sys.argv)>2 else 348; H=float(sys.argv[3]) if len(sys.argv)>3 else 358
keys=sorted(d,key=float)
def inst(frame):
    out=collections.defaultdict(list)
    for rec in frame:
        if len(rec)<5: continue
        k,t,x,y,a=rec
        if k=='f' and x is not None and y is not None and -4<=x<=W+4 and -4<=y<=H+4 and not (y>=H-22 and x<(200 if H<400 else 260)): out[t].append((x,y,a))
    return out
prev=None; events=[]
for i,k in enumerate(keys):
    cur=inst(d[k])
    if prev is not None:
        for t,ps in prev.items():
            if t not in cur:
                a=max(p[2] for p in ps)
                # is it leaving by the edge?
                p=max(ps,key=lambda q:q[2]); edge=p[0]<12 or p[0]>W-12 or p[1]<12 or p[1]>H-12
                if a>=.25: events.append((float(k),'VANISH',t,'alpha %.2f at (%d,%d)%s'%(a,p[0],p[1],' edge' if edge else '')))
            else:
                cs=cur[t]
                for p in ps:
                    q=min(cs,key=lambda c:(c[0]-p[0])**2+(c[1]-p[1])**2)
                    dist=math.hypot(q[0]-p[0],q[1]-p[1])
                    if abs(q[2]-p[2])>.4: events.append((float(k),'ALPHA',t,'%.2f -> %.2f'%(p[2],q[2])))
                    elif dist>90 and p[2]>=.1 and q[2]>=.1: events.append((float(k),'MOVE',t,'%d px (%d,%d)->(%d,%d)'%(dist,p[0],p[1],q[0],q[1])))
        for t,cs in cur.items():
            if t not in prev:
                a=max(c[2] for c in cs); c=max(cs,key=lambda q:q[2]); edge=c[0]<12 or c[0]>W-12 or c[1]<12 or c[1]>H-12
                if a>=.45: events.append((float(k),'APPEAR',t,'alpha %.2f at (%d,%d)%s'%(a,c[0],c[1],' edge' if edge else '')))
    prev=cur
print(len(keys),'steps',keys[0],keys[-1],'events',len(events))
by=collections.Counter(e[1] for e in events); print(dict(by))
last=None
for e in events: print('%7.2f %-6s %-44s %s'%e)
