import sys, numpy as np, cv2
src, out = sys.argv[1], sys.argv[2]
def run(path, scale, crop, rects, lines, face, name, maxarea=6000, wlines=()):
    im = cv2.imread(path); S = lambda v: int(round(v*scale))
    gray = cv2.cvtColor(im, cv2.COLOR_BGR2GRAY)
    mask = np.zeros(gray.shape, np.uint8)
    dark = (gray < 170).astype(np.uint8)
    n, lab, st, _ = cv2.connectedComponentsWithStats(dark, 8)
    R = [tuple(map(S,r)) for r in rects]
    bgc = np.median(im[S(crop[1]):S(crop[1])+40, S(crop[0]):S(crop[0])+40].reshape(-1,3), axis=0) if False else None
    for i in range(1,n):
        x,y,w,h,area = st[i]
        if area >= maxarea: continue
        cx, cy = x+w/2, y+h/2
        if not any(r[0]<=cx<=r[2] and r[1]<=cy<=r[3] for r in R): continue
        if w > S(260) or h > S(140): continue
        mask[y:y+h, x:x+w] |= (lab[y:y+h, x:x+w]==i).astype(np.uint8)
    for pts in lines:  # flèche qui passe sur le personnage : tracé manuel
        p = np.array([(S(x),S(y)) for x,y in pts], np.int32)
        band = np.zeros_like(mask); cv2.polylines(band, [p], False, 1, thickness=S(8))
        mask |= band
    for pts in wlines:
        p = np.array([(S(x),S(y)) for x,y in pts], np.int32)
        band = np.zeros_like(mask); cv2.polylines(band, [p], False, 1, thickness=S(14))
        mask |= (band & (gray > 232)).astype(np.uint8)
    mask = cv2.dilate(mask*255, np.ones((3,3),np.uint8), iterations=2)
    im = cv2.inpaint(im, mask, 7, cv2.INPAINT_TELEA)
    x0,y0,x1,y1 = map(S,crop); c = im[y0:y1,x0:x1]
    c = cv2.resize(c, (800, round(800*c.shape[0]/c.shape[1])), interpolation=cv2.INTER_LANCZOS4)
    cv2.imwrite(f'{out}/{name}.jpg', c, [cv2.IMWRITE_JPEG_QUALITY, 82, cv2.IMWRITE_JPEG_PROGRESSIVE, 1])
    raw = cv2.imread(path); x0,y0,x1,y1 = map(S,face)
    cv2.imwrite(f'{out}/{name}-face.jpg', cv2.resize(raw[y0:y1,x0:x1],(320,320),interpolation=cv2.INTER_AREA), [cv2.IMWRITE_JPEG_QUALITY, 82])
    print(name, c.shape[1], c.shape[0])

run(f'{src}/c3ff0f2b-c21a-44f4-87cd-ac0fac397191.png', 2451/2324, (402,325,982,1050),
    [(740,312,975,412),(770,500,975,605),(855,965,975,1060),(365,1005,472,1060)], [],
    (1012,108,1212,308), 'mo-plafond')
# Geoff : flèches tracées à la main, en coordonnées de l'image finale (800 px de large)
cx0,cy0,cw,ch = 515,392,495,631
toD = lambda x,y: (cx0 + x*cw/800, cy0 + y*ch/1019)
L = lambda pts: [toD(*p) for p in pts]
lines = [L([(722,494),(690,510),(655,523),(612,532)]), L([(632,516),(612,532),(634,546)]),
         L([(712,827),(660,824),(625,812),(593,793)]), L([(600,813),(593,793),(616,792)]),
         L([(150,815),(157,809),(186,784)])]
W = [L([(186,784),(225,762),(265,737),(300,724),(334,714)]), L([(305,705),(334,714),(316,733)])]
run(f'{src}/Gemini_Generated_Image_f2f1c40571bc5f8c.jpeg', 2336/2212, (cx0,cy0,cx0+cw,cy0+ch),
    [(815,418,1060,490),(868,528,1075,600),(888,662,1090,760),(875,852,1075,975),(490,878,620,980)], lines,
    (1222,136,1414,328), 'maitre-geoff', wlines=W)
