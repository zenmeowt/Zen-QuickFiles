"""Generate original, antialiased Zen QuickFiles PNG icons; standard library only."""
import struct
import zlib
from pathlib import Path

def rounded(x,y,l,t,r,b,rad):
    if not (l <= x <= r and t <= y <= b):
        return False
    cx=max(l+rad,min(x,r-rad))
    cy=max(t+rad,min(y,b-rad))
    return (x-cx)**2+(y-cy)**2 <= rad**2

def polygon(x,y,pts):
    inside=False
    j=len(pts)-1
    for i,(a,b) in enumerate(pts):
        c,d=pts[j]
        if (b>y)!=(d>y) and x < (c-a)*(y-b)/(d-b)+a:
            inside=not inside
        j=i
    return inside

def pixel(x,y):
    if not rounded(x,y,3,3,125,125,28):
        return (0,0,0,0)
    t=y/128
    bg=(int(115-38*t),int(75-30*t),int(199-30*t),255)
    # Offset folder, then crisp white document and violet lightning.
    if rounded(x,y,23,35,98,101,12) or rounded(x,y,23,27,59,47,7):
        bg=(182,148,249,255)
    if rounded(x,y,29,46,107,105,12):
        bg=(247,242,255,255)
    if polygon(x,y,[(70,51),(50,79),(65,79),(59,98),(85,70),(70,70)]):
        bg=(106,65,198,255)
    return bg

def chunk(tag,data):
    return struct.pack(">I",len(data))+tag+data+struct.pack(">I",zlib.crc32(tag+data)&0xffffffff)

def icon(n):
    raw=bytearray()
    for y in range(n):
        raw.append(0)
        for x in range(n):
            samples=[pixel((x+(i+.5)/4)*128/n,(y+(j+.5)/4)*128/n) for i in range(4) for j in range(4)]
            alpha=sum(s[3] for s in samples)
            raw.extend([round(sum(s[k]*s[3] for s in samples)/alpha) if alpha else 0 for k in range(3)]+[round(alpha/16)])
    return b"\x89PNG\r\n\x1a\n"+chunk(b"IHDR",struct.pack(">IIBBBBB",n,n,8,6,0,0,0))+chunk(b"IDAT",zlib.compress(raw,9))+chunk(b"IEND",b"")

def generate_icons(folder):
    folder=Path(folder)
    folder.mkdir(parents=True,exist_ok=True)
    for n in (16,32,48,128):
        (folder/f"icon-{n}.png").write_bytes(icon(n))

if __name__=="__main__":
    generate_icons(Path("extension/icons"))
