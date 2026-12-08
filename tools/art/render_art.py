import os, subprocess, sys
import os as _os
sys.path.insert(0, _os.path.dirname(_os.path.abspath(__file__)))
from art import *
HERE = _os.path.dirname(_os.path.abspath(__file__))
# Rye and Bitter (OFL) as local woff2 files: download them into tools/art/fonts with a fonts.css that names them f1.woff2, f2.woff2 ...
CSS = open(_os.path.join(HERE, 'fonts', 'fonts.css')).read().replace('url(f', 'url(' + _os.path.join(HERE, 'fonts', 'f'))
def page(w, h, body):
    return f'<!DOCTYPE html><html><head><style>{CSS}html,body{{margin:0;width:{w}px;height:{h}px;overflow:hidden;background:#1c0f07}}</style></head><body>{body}</body></html>'

def chalkboard(w, h, coms):
    rows = ''.join(f'<div style="display:flex;justify-content:space-between;gap:{w*0.06:.0f}px;padding:{h*0.012:.0f}px 0;border-bottom:{max(1,h*0.004):.0f}px dashed rgba(240,236,220,.35)"><span>{COM[k][0]}</span><span style="color:{c}">{COM[k][1]}</span></div>' for k, c in coms)
    return (f'<div style="width:{w}px;height:{h}px;box-sizing:border-box;padding:{h*0.06:.0f}px {w*0.08:.0f}px;border:{h*0.035:.0f}px solid #5a3418;border-radius:{h*0.02:.0f}px;'
            f'background:radial-gradient(ellipse at 40% 30%,#3b4a40,#1e2a24 75%);box-shadow:0 {h*0.04:.0f}px {h*0.08:.0f}px rgba(0,0,0,.6),inset 0 0 {h*0.1:.0f}px rgba(0,0,0,.6);'
            f'font:400 {h*0.075:.0f}px Rye,serif;color:#efeadb;opacity:.9">'
            f'<div style="text-align:center;font-size:{h*0.085:.0f}px;margin-bottom:{h*0.02:.0f}px;color:#f0cc6a">TODAY’S BOARD</div>{rows}</div>')

def scene(w, h, uid, cx=0.68, cy=0.6, scale=1.0, board=True):
    """Lantern-lit trading pit: plank wall, chalkboard, octagon table with fanned cards and the bell."""
    s = h / 900 * scale
    planks = ''.join(f'<div style="position:absolute;left:{x}px;top:0;width:2px;height:{h*0.62:.0f}px;background:rgba(0,0,0,.45)"></div>' for x in range(0, w, int(120*s)))
    lantern = lambda x, y: (f'<div style="position:absolute;left:{x - 260*s:.0f}px;top:{y - 260*s:.0f}px;width:{520*s:.0f}px;height:{520*s:.0f}px;border-radius:50%;background:radial-gradient(circle,rgba(255,190,90,.55),rgba(255,150,60,.12) 45%,transparent 70%)"></div>'
                            f'<div style="position:absolute;left:{x - 22*s:.0f}px;top:{y - 34*s:.0f}px;width:{44*s:.0f}px;height:{64*s:.0f}px;border-radius:{12*s:.0f}px;background:radial-gradient(circle at 50% 55%,#fff3c2,#ffb547 50%,#a8501a);border:{5*s:.0f}px solid #2b1a0f;box-shadow:0 0 {60*s:.0f}px #ffb547"></div>'
                            f'<div style="position:absolute;left:{x - 2*s:.0f}px;top:0;width:{4*s:.0f}px;height:{y - 34*s:.0f}px;background:#1c0f07"></div>')
    X, Y = w * cx, h * cy
    tw, th = 1500 * s, 900 * s
    fan = [('wheat', -34, -300, 40), ('wheat', -18, -170, 10), ('wheat', -2, -40, -4), ('bull', 14, 90, 6), ('wheat', 30, 220, 36),
           ('coffee', 70, 330, 250), ('corn', 60, 470, 210), ('bear', 80, 560, -60), ('orange', -20, 380, -200)]
    cards = ''
    for k, rot, dx, dy in fan:
        cw = 210 * s
        cards += (f'<div style="position:absolute;left:{tw/2 + dx*s - cw/2:.0f}px;top:{th/2 + dy*s - cw*0.75:.0f}px;width:{cw:.0f}px;transform:rotate({rot}deg) translateZ({4*s:.0f}px);box-shadow:0 {10*s:.0f}px {20*s:.0f}px rgba(0,0,0,.45);border-radius:{14*s:.0f}px">{card(k, int(cw), uid + k + str(dx))}</div>')
    table = (f'<div style="position:absolute;left:{X - tw/2:.0f}px;top:{Y - th/2:.0f}px;width:{tw:.0f}px;height:{th:.0f}px;transform:perspective({1600*s:.0f}px) rotateX(58deg);transform-style:preserve-3d">'
             f'<div style="position:absolute;inset:0;clip-path:polygon(29% 0,71% 0,100% 29%,100% 71%,71% 100%,29% 100%,0 71%,0 29%);background:#2b1a0f"></div>'
             f'<div style="position:absolute;inset:{18*s:.0f}px;clip-path:polygon(29% 0,71% 0,100% 29%,100% 71%,71% 100%,29% 100%,0 71%,0 29%);background:repeating-linear-gradient(90deg,#7a4a26 0 {90*s:.0f}px,#5e3a1f {90*s:.0f}px {92*s:.0f}px),#6b3f1f"></div>'
             f'<div style="position:absolute;inset:{120*s:.0f}px;clip-path:polygon(29% 0,71% 0,100% 29%,100% 71%,71% 100%,29% 100%,0 71%,0 29%);background:radial-gradient(ellipse,#3b5a3a,#24361f 70%);opacity:.95"></div>'
             f'{cards}</div>')
    belld = (f'<div style="position:absolute;left:{X - 120*s:.0f}px;top:{Y - 330*s:.0f}px;width:{240*s:.0f}px;height:{240*s:.0f}px;filter:drop-shadow(0 {20*s:.0f}px {20*s:.0f}px rgba(0,0,0,.6))">'
             f'<svg viewBox="-120 -120 240 240" width="100%" height="100%">{bell(0, -10, 1.15, uid + "bl")}</svg></div>')
    wheat_l = f'<svg viewBox="0 0 300 400" style="position:absolute;left:{X - tw*0.62:.0f}px;top:{Y - 420*s:.0f}px;width:{260*s:.0f}px;height:{360*s:.0f}px">{sheaf(150, 380, 2.0, -12)}</svg>'
    board_html = f'<div style="position:absolute;left:{X - 260*s:.0f}px;top:{30*s:.0f}px;transform:rotate(-1.5deg)">{chalkboard(int(520*s), int(330*s), [("wheat","#f0cc6a"),("barley","#e9e2d0"),("coffee","#f2a77a"),("corn","#f0cc6a"),("sugar","#e9e2d0")])}</div>' if board else ''
    return (f'<div style="position:absolute;inset:0;overflow:hidden;background:linear-gradient(#3a2212,#24140a 62%,#160b05)">'
            f'<div style="position:absolute;left:0;top:0;width:100%;height:{h*0.62:.0f}px;background:repeating-linear-gradient(90deg,#4a2c16 0 {120*s:.0f}px,#3e2412 {120*s:.0f}px {240*s:.0f}px)"></div>{planks}'
            f'<div style="position:absolute;left:0;top:{h*0.6:.0f}px;width:100%;height:{h*0.05:.0f}px;background:#1c0f07"></div>'
            + lantern(w * cx - 520 * s, 210 * s) + lantern(w * cx + 520 * s, 230 * s) + board_html + table + belld +
            f'<div style="position:absolute;inset:0;background:radial-gradient(ellipse at {cx*100:.0f}% {cy*100:.0f}%,transparent 35%,rgba(10,5,2,.75) 85%)"></div></div>')

def tag(size, color='#f3e6c4'):
    return f'<div style="font:800 {size}px Bitter,serif;letter-spacing:{size*0.32:.0f}px;color:{color};text-transform:uppercase;text-shadow:0 2px 6px rgba(0,0,0,.7)">Shout · Swap · Corner the market</div>'

def cover(w, h):
    return page(w, h, f'''<div style="position:relative;width:{w}px;height:{h}px">{scene(w, h, 'cv', 0.72, 0.66)}
<div style="position:absolute;inset:0;background:linear-gradient(90deg,rgba(20,10,4,.8),rgba(20,10,4,.1) 50%,transparent)"></div>
<div style="position:absolute;left:{w*0.04}px;top:{h*0.06}px;display:flex;flex-direction:column;align-items:center;gap:{h*0.02}px">
{crest('cv1', int(h*0.5), True)}{wordmark('cvw', int(h*0.62))}{tag(int(h*0.026))}</div></div>''')

def banner(w, h):
    return page(w, h, f'''<div style="position:relative;width:{w}px;height:{h}px">{scene(w, h, 'bn', 0.74, 0.74, 1.15, False)}
<div style="position:absolute;inset:0;background:linear-gradient(90deg,rgba(20,10,4,.85),rgba(20,10,4,.2) 55%,transparent)"></div>
<div style="position:absolute;left:{w*0.035}px;top:0;height:{h}px;display:flex;align-items:center;gap:{w*0.02}px">
{crest('bn1', int(h*0.82), True)}<div style="display:flex;flex-direction:column;gap:{h*0.05}px">{wordmark('bnw', int(h*1.25))}{tag(int(h*0.045))}</div></div></div>''')

def icon(s):
    return page(s, s, f'''<div style="width:{s}px;height:{s}px;border-radius:{s*0.18}px;overflow:hidden;position:relative;background:radial-gradient(circle at 50% 38%,#c9802a,#6b3410 58%,#2a1206)">
<div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center">{crest('ic1', int(s*0.88), True)}</div></div>''')

def cardpng(k):
    return page(240, 360, card(k, 240, 'p' + k) if k != 'back' else back(240, 'pb'))

if __name__ == '__main__':
    out = _os.path.join(HERE, 'out') + '/'
    os.makedirs(out + 'cards', exist_ok=True)
    jobs = {'library-cover': (cover(1600, 900), 1600, 900), 'banner-wide': (banner(2400, 700), 2400, 700), 'icon-512': (icon(512), 512, 512)}
    if len(sys.argv) > 1 and sys.argv[1] == 'cards':
        jobs = {('cards/' + k): (cardpng(k), 240, 360) for k in list(COM) + ['bull', 'bear', 'back']}
    from PIL import Image
    for name, (html, w, h) in jobs.items():
        p = '/tmp/' + name.replace('/', '_') + '.html'; open(p, 'w').write(html)
        png = p[:-5] + '.png'
        subprocess.run(['node', _os.path.join(HERE, 'shot.js'), p, str(w), str(h), png], check=True)
        if name in ('library-cover', 'banner-wide'):
            Image.open(png).convert('RGB').save(out + name + '.jpg', quality=90)
        else:
            if name.startswith('cards/'):
                im = Image.open(png).convert('RGBA')
                # round the white page corners off
                from PIL import ImageDraw
                m = Image.new('L', im.size, 0); ImageDraw.Draw(m).rounded_rectangle([0, 0, w - 1, h - 1], radius=16, fill=255); im.putalpha(m); im.save(out + name + '.png')
            else:
                subprocess.run(['cp', png, out + name + '.png'], check=True)
    print('done')
