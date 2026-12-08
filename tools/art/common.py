import json, sys
import os as _os
sys.path.insert(0, _os.path.dirname(_os.path.abspath(__file__)))
from art import crest, mark, wordmark, bell, sheaf
INK = '#2b1a0f'; PAPER = '#fbf3dd'; GOLD = '#e2b04a'; RED = '#9e2b1f'
import os
BLOB = {'wheat': '/_blob/17ff8f8548f4b2fc3d152bebb6de4c0d', 'barley': '/_blob/f8c9033c129be2f52076f9c9106220a9', 'coffee': '/_blob/635926944eb7830d77f2a217067302b5',
       'corn': '/_blob/f1c48364490115820711e290f41e6de9', 'sugar': '/_blob/165f627319bcde9f3ac7bae6ea087679', 'oats': '/_blob/dd688067333bdaccfb77a4b68ce4665e',
       'soy': '/_blob/1c04f5f62cf6a7bf3f2d9bc2a9413846', 'orange': '/_blob/61bdbedf636708fd165702f823f1198e', 'rye': '/_blob/cc0d2f2a04d1cafad285ceacfa939482',
       'hay': '/_blob/6ed5211f36ac54c813d613ec43012473', 'flax': '/_blob/1b6205ed1b052c4b0617942d73a6708c', 'bull': '/_blob/c090c1fd421b1f4dc8569d3a7a313e19',
       'bear': '/_blob/6d19e6fd05c506463731b83053f07d89', 'back': '/_blob/4d26c5969c4c46dec3c2b800efb2be65',
       'cover': '/_blob/57cfa7332b44a013be6bd5f2651caaea', 'banner': '/_blob/69ae40e78714847be4dd17a46596cace', 'icon': '/_blob/b6f93a67c80e081533c3dbaaa51d3f4e', 'scene': '/_blob/ab85e254d2857d175b13fcb651659f44'}
LOCALF = {k: k + '.png' for k in BLOB}; LOCALF.update(cover='library-cover.jpg', banner='banner-wide.jpg', icon='icon-512.png', scene='scene-bg.jpg')
def _data(k):
    import base64, io
    from PIL import Image
    im = Image.open(_os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', '..', 'packages', 'client', 'public', 'art') + '/' + LOCALF[k])
    b = io.BytesIO()
    if LOCALF[k].endswith('.jpg') or k == 'icon':
        im = im.convert('RGB'); im.thumbnail((1000, 1000)); im.save(b, 'JPEG', quality=70); return 'data:image/jpeg;base64,' + base64.b64encode(b.getvalue()).decode()
    im = im.convert('RGBA'); im.thumbnail((160, 240)); im.save(b, 'PNG'); return 'data:image/png;base64,' + base64.b64encode(b.getvalue()).decode()
IMG = {k: os.environ['IMG_BASE'] + LOCALF[k] for k in BLOB} if os.environ.get('IMG_BASE') else {k: _data(k) for k in BLOB} if os.environ.get('LOCAL') else dict(BLOB)
FONTS = '<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Rye&amp;family=Bitter:wght@500;700;800&amp;display=swap" rel="stylesheet">'
KEYF = '''@keyframes bbRise{0%{opacity:0;transform:translateY(16px)}100%{opacity:1;transform:none}}
@keyframes bbPop{0%{opacity:0;transform:scale(.5)}70%{transform:scale(1.06)}100%{opacity:1;transform:scale(1)}}
@keyframes bbDeal{0%{opacity:0;transform:translateY(-220px) rotateY(180deg) scale(.5)}100%{opacity:1}}
@keyframes bbFlip{0%{transform:perspective(800px) rotateY(180deg) translateY(-30px)}100%{transform:perspective(800px) rotateY(0)}}
@keyframes bbRing{0%{transform:rotate(-16deg)}100%{transform:rotate(16deg)}}
@keyframes bbBob{0%,100%{transform:rotate(-1.5deg)}50%{transform:rotate(1.5deg)}}
@keyframes bbWave{0%{opacity:.9;transform:scale(.3)}100%{opacity:0;transform:scale(2.6)}}
@keyframes bbStamp{0%{opacity:0;transform:translate(-50%,-50%) scale(2.4) rotate(-14deg)}60%{opacity:1;transform:translate(-50%,-50%) scale(.94) rotate(-5deg)}100%{opacity:1;transform:translate(-50%,-50%) scale(1) rotate(-5deg)}}
@keyframes bbPulse{0%,100%{filter:brightness(1)}50%{filter:brightness(1.35)}}
@keyframes bbTalk{0%,100%{transform:scaleY(.35)}50%{transform:scaleY(1)}}
@keyframes bbHead{0%,100%{transform:translateY(0) rotate(0)}50%{transform:translateY(-2px) rotate(-1.2deg)}}
@keyframes bbSwing{0%,100%{transform:rotate(-3deg)}50%{transform:rotate(3deg)}}
@keyframes bbFlicker{0%,100%{opacity:.85}45%{opacity:1}60%{opacity:.75}}'''

def page(title, body, js, W, H, props=None):
    props = dict(props or {}); props['$preview'] = {'width': W, 'height': H}
    return f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>{title.replace('&', '&amp;')}</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
{FONTS}
<style>
body{{margin:0;background:#1c0f07}}
a{{color:#f0cc6a}}a:hover{{color:#fff1cf}}
button{{font-family:Bitter,serif}}
{KEYF}
</style>
</helmet>
{body}
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{json.dumps(props).replace("&", "&amp;").replace("'", "&#39;")}'>
{js}
</script>
</body>
</html>'''

def faces(i):
    skin = ['#e8b48f', '#f1c9a5', '#c98b62', '#e3a77f', '#d9a07a', '#a8714e'][i]
    hair = ['#5a3a22', '#d9d2c4', '#3a2a1c', '#b5542b', '#1c140e', '#2b1a0f'][i]
    shirt = ['#2e6fb5', '#7d4fa3', '#3f8a3a', '#d99a1e', '#9e2b1f', '#1f8a8a'][i]
    hat = ['<path d="M18 30 Q50 6 82 30 L90 34 Q50 40 10 34 Z" fill="#c9a25a" stroke="#2b1a0f" stroke-width="2"></path><path d="M30 30 Q50 14 70 30" fill="none" stroke="#7c1f16" stroke-width="4"></path>',
           '<path d="M26 34 Q30 14 50 14 Q70 14 74 34 Q62 26 50 26 Q38 26 26 34 Z" fill="{h}" stroke="#2b1a0f" stroke-width="2"></path><circle cx="50" cy="12" r="8" fill="{h}" stroke="#2b1a0f" stroke-width="2"></circle>',
           '<path d="M22 32 Q50 0 78 32 Z" fill="#2b2b2b" stroke="#111" stroke-width="2"></path><path d="M14 33 L86 33" stroke="#111" stroke-width="5" stroke-linecap="round"></path>',
           '<path d="M24 40 Q22 14 50 14 Q78 14 76 40 Q80 60 70 70 L66 44 Q50 34 34 44 L30 70 Q20 60 24 40 Z" fill="{h}" stroke="#2b1a0f" stroke-width="2"></path>',
           '<path d="M28 30 Q50 18 72 30 L74 24 Q50 8 26 24 Z" fill="#6b4325" stroke="#2b1a0f" stroke-width="2"></path><path d="M20 30 L80 30" stroke="#2b1a0f" stroke-width="4" stroke-linecap="round"></path><path d="M36 54 Q50 64 64 54" fill="none" stroke="{h}" stroke-width="5"></path>',
           '<path d="M28 36 Q26 16 50 16 Q74 16 72 36 Q62 24 50 24 Q38 24 28 36 Z" fill="{h}" stroke="#2b1a0f" stroke-width="2"></path><path d="M26 34 q-6 14 0 24 M74 34 q6 14 0 24" fill="none" stroke="{h}" stroke-width="5"></path>'][i].replace('{h}', hair)
    bg = ['#6b5a44', '#5a6b54', '#4f4a5e', '#6e5446', '#4e5a5e', '#5e4e3e'][i]
    return (f'<svg viewBox="0 0 100 80" width="100%" height="100%" preserveAspectRatio="xMidYMid slice" aria-hidden="true" style="display:block">'
            f'<rect width="100" height="80" fill="{bg}"></rect><path d="M8 20 h20 v26 h-20z M74 12 h18 v30 h-18z" fill="#000" opacity=".12"></path>'
            f'<g style="animation:bbHead 3.{i+2}s ease-in-out infinite;transform-origin:50px 80px">'
            f'<path d="M14 80 Q16 58 50 56 Q84 58 86 80 Z" fill="{shirt}" stroke="#2b1a0f" stroke-width="2"></path>'
            f'<ellipse cx="50" cy="40" rx="17" ry="20" fill="{skin}" stroke="#2b1a0f" stroke-width="2"></ellipse>'
            f'<circle cx="44" cy="40" r="2" fill="#2b1a0f"></circle><circle cx="56" cy="40" r="2" fill="#2b1a0f"></circle>'
            f'<path d="M45 49 Q50 53 55 49" fill="none" stroke="#2b1a0f" stroke-width="2" stroke-linecap="round"></path>{hat}</g>'
            f'<rect width="100" height="80" fill="#3b2213" opacity=".14"></rect></svg>')

MIC_I = '<svg viewBox="0 0 24 24" width="{s}" height="{s}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3a3 3 0 0 1 3 3v6a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM5 11a7 7 0 0 0 14 0M12 18v3"></path></svg>'
MIC_X = '<svg viewBox="0 0 24 24" width="{s}" height="{s}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 9v3a3 3 0 0 0 5.1 2.1M15 9.3V6a3 3 0 0 0-5.7-1.3M5 11a7 7 0 0 0 11.3 5.5M19 11a7 7 0 0 1-.6 2.8M12 18v3M3 3l18 18"></path></svg>'
CAM_I = '<svg viewBox="0 0 24 24" width="{s}" height="{s}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7h12v10H3zM15 10l6-3v10l-6-3"></path></svg>'
CAM_X = '<svg viewBox="0 0 24 24" width="{s}" height="{s}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7h3M10 7h5v5M15 15v2H3V7M15 10l6-3v10l-6-3M3 3l18 18"></path></svg>'
GEAR = '<svg viewBox="0 0 24 24" width="{s}" height="{s}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"></circle><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"></path></svg>'
def ic(t, s): return t.replace('{s}', str(s))

def btn(label, handler, kind='red', extra=''):
    st = {'red': f'background:linear-gradient(#c0392b,#8e1b14);color:#fff4d8;border:3px solid {INK};box-shadow:0 4px 0 {INK}',
          'gold': f'background:linear-gradient(#f0cc6a,#c9952a);color:{INK};border:3px solid {INK};box-shadow:0 4px 0 {INK}',
          'plain': f'background:{PAPER};color:{INK};border:2px solid {INK};box-shadow:0 3px 0 {INK}',
          'off': f'background:#6b5a44;color:#e9d5aa;border:2px dashed #2b1a0f;cursor:not-allowed'}[kind]
    return f'<button onClick="{{{{{handler}}}}}" style="min-height:44px;padding:0 16px;border-radius:10px;cursor:pointer;font:800 15px Bitter,serif;{st};{extra}">{label}</button>'

def room(W, H, lanterns=True, s=1.0):
    """Static lantern-lit plank wall + floor."""
    planks = ''.join(f'<div style="position:absolute;left:{x}px;top:0;width:2px;height:{int(H*0.5)}px;background:rgba(0,0,0,.4)"></div>' for x in range(0, W, int(110 * s)))
    lan = ''
    if lanterns:
        for x in (W * 0.27, W * 0.73):
            lan += (f'<div style="position:absolute;left:{x - 240*s:.0f}px;top:{-120*s:.0f}px;width:{480*s:.0f}px;height:{480*s:.0f}px;border-radius:50%;background:radial-gradient(circle,rgba(255,190,90,.42),rgba(255,150,60,.1) 45%,transparent 70%);animation:bbFlicker 3s ease-in-out infinite"></div>'
                    f'<div style="position:absolute;left:{x - 16*s:.0f}px;top:0;width:{32*s:.0f}px;height:{130*s:.0f}px;transform-origin:50% 0;animation:bbSwing 6s ease-in-out infinite">'
                    f'<div style="position:absolute;left:{14*s:.0f}px;top:0;width:{4*s:.0f}px;height:{80*s:.0f}px;background:#1c0f07"></div>'
                    f'<div style="position:absolute;left:0;top:{80*s:.0f}px;width:{32*s:.0f}px;height:{46*s:.0f}px;border-radius:{9*s:.0f}px;background:radial-gradient(circle at 50% 55%,#fff3c2,#ffb547 50%,#a8501a);border:{4*s:.0f}px solid {INK};box-sizing:border-box;box-shadow:0 0 {50*s:.0f}px #ffb547"></div></div>')
    return (f'<div style="position:absolute;inset:0;overflow:hidden;background:linear-gradient(#3a2212,#24140a 50%,#160b05)">'
            f'<div style="position:absolute;left:0;top:0;width:100%;height:{int(H*0.5)}px;background:repeating-linear-gradient(90deg,#4a2c16 0 {int(110*s)}px,#3e2412 {int(110*s)}px {int(220*s)}px)"></div>{planks}'
            f'<div style="position:absolute;left:0;top:{int(H*0.49)}px;width:100%;height:{int(14*s)}px;background:#1c0f07"></div>'
            f'<div style="position:absolute;left:0;top:{int(H*0.5)}px;width:100%;height:{int(H*0.5)}px;background:repeating-linear-gradient(90deg,#2e1a0c 0 {int(70*s)}px,#26150a {int(70*s)}px {int(72*s)}px)"></div>'
            f'{lan}<div style="position:absolute;inset:0;background:radial-gradient(ellipse at 50% 55%,transparent 40%,rgba(10,5,2,.7) 90%)"></div></div>')

def octagon():
    return 'clip-path:polygon(29% 0,71% 0,100% 29%,100% 71%,71% 100%,29% 100%,0 71%,0 29%)'
