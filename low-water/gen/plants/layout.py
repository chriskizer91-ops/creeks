"""Where every tile sits in the 2048 atlas (top-left origin, pixels)."""
S = 2048; GAP = 10
T = dict(
 # opaque skins: blades (root at the bottom), stems
 bl_oat=(56, 700), bl_green=(40, 700), bl_tan=(40, 700), bl_gold=(40, 700), bl_russet=(40, 700), bl_sedge=(40, 700), bl_cattail=(48, 700),
 st_straw=(20, 700), st_green=(20, 700), st_russet=(20, 700), st_horsetail=(32, 700), st_vine=(36, 700), st_twig=(36, 700), st_dark=(16, 700),
 # tall cut-outs
 fern_wood=(250, 720), fern_hair=(270, 620), sw_panicle=(230, 520), bs_plume1=(78, 440), bs_plume2=(78, 440), oat_spray=(200, 380),
 cat_head=(56, 256), cat_fluff=(150, 230),
 ww_leaf1=(44, 380), ww_leaf2=(44, 380), gr_leaf1=(52, 280), gr_leaf2=(52, 280), as_leaf=(28, 130),
 fw_leaf1=(170, 300), fw_leaf2=(170, 300), fw_head=(276, 220), gr_plume1=(170, 380), gr_plume2=(170, 380),
 as_flower1=(124, 124), as_flower2=(124, 124), as_flower3=(110, 110), as_sprig=(170, 290),
 oat_spk1=(84, 190), oat_spk2=(84, 190), oat_spk3=(72, 176),
 cr_leaf1=(276, 276), cr_leaf2=(276, 276), cr_leaf3=(256, 262), gv_leaf1=(276, 280), gv_leaf2=(262, 276), iv_leaf1=(170, 180), iv_leaf2=(150, 160),
 sy_leaf1=(286, 290), sy_leaf2=(270, 276), ro_leaf1=(200, 290), ro_leaf2=(200, 290), po_leaf=(170, 270), el_leaf1=(130, 210), el_leaf2=(120, 200), pe_leaf1=(74, 250), pe_leaf2=(74, 240),
 sd_leaf=(110, 170), ms_top=(230, 230), ms_fuzz=(250, 84),
 # small pictures of whole plants for the far level (filled in by impostors.py)
 im_seaoats_a=(200, 190), im_seaoats_b=(200, 190), im_seaoats_c=(190, 180), im_bunchgrass_a=(200, 190), im_bunchgrass_b=(200, 210), im_shortgrass_a=(150, 96), im_sedge_a=(190, 120),
 im_waterwillow_a=(170, 180), im_waterwillow_b=(170, 180), im_horsetail_a=(150, 190), im_cattail_a=(170, 290), im_fern_a=(190, 180), im_fern_b=(200, 130), im_forb_a=(170, 205), im_forb_b=(170, 205),
 im_aster_a=(190, 170), im_creeper_a=(250, 372), im_grapevine_a=(130, 420), im_ivy_ground_a=(180, 180), im_litter_a=(170, 170), im_litter_b=(170, 170), im_litter_c=(170, 170),
)
def pack(order):
    sky = [[0, 0, S]]; out = {}
    for n in order:
        w, h = T[n][0]+GAP, T[n][1]+GAP; best = None
        for i in range(len(sky)):
            x = sky[i][0]
            if x+w > S: continue
            y = 0; r = x+w; j = i; waste = 0
            while j < len(sky) and sky[j][0] < r: y = max(y, sky[j][1]); j += 1
            for a in sky[i:j]: waste += (y-a[1])*(min(r, a[0]+a[2])-a[0])
            if y+h <= S and (best is None or (y+h+waste/w*1.0, x) < best[0]): best = ((y+h+waste/w*1.0, x), x, y)
        if best is None: return None
        _, x, y = best; out[n] = (x+GAP//2, y+GAP//2, T[n][0], T[n][1])
        new = []
        for a in sky:
            l, r = a[0], a[0]+a[2]
            if r <= x or l >= x+w: new.append(a); continue
            if l < x: new.append([l, a[1], x-l])
            if r > x+w: new.append([x+w, a[1], r-x-w])
        new.append([x, y+h, w]); new.sort(); sky = []
        for a in new:
            if sky and sky[-1][1] == a[1] and sky[-1][0]+sky[-1][2] == a[0]: sky[-1][2] += a[2]
            else: sky.append(a)
    return out
def solve():
    import random; random.seed(1)
    base = sorted(T, key=lambda n: (-T[n][1], -T[n][0])); r = pack(base); k = 0
    while r is None:
        k += 1; o = sorted(base, key=lambda n: -T[n][1]*random.uniform(1-.25, 1)); r = pack(o)
        if k > 6000: raise SystemExit('does not fit')
    return r
if __name__ == '__main__':
    import json; L = solve(); print(len(L), 'fill %.2f' % (sum(w*h for w, h in T.values())/S/S))
    json.dump(L, open('/tmp/plants/layout.json', 'w'))
