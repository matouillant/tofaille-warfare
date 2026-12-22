import numpy as np
def ico(n):
    t=(1+5**.5)/2; V=[(-1,t,0),(1,t,0),(-1,-t,0),(1,-t,0),(0,-1,t),(0,1,t),(0,-1,-t),(0,1,-t),(t,0,-1),(t,0,1),(-t,0,-1),(-t,0,1)]; F=[(0,11,5),(0,5,1),(0,1,7),(0,7,10),(0,10,11),(1,5,9),(5,11,4),(11,10,2),(10,7,6),(7,1,8),(3,9,4),(3,4,2),(3,2,6),(3,6,8),(3,8,9),(4,9,5),(2,4,11),(6,2,10),(8,6,7),(9,8,1)]; V=[np.array(v)/np.linalg.norm(v) for v in V]
    for _ in range(n):
        m={};G=[]
        def mid(a,b):
            k=(min(a,b),max(a,b))
            if k not in m: q=V[a]+V[b]; V.append(q/np.linalg.norm(q)); m[k]=len(V)-1
            return m[k]
        for a,b,c in F: x,y,z=mid(a,b),mid(b,c),mid(c,a); G+=[(a,x,z),(b,y,x),(c,z,y),(x,y,z)]
        F=G
    return np.array(V),np.array(F)
