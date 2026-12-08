# Bushel & Bell art: logo, wordmark, card faces. All original SVG.
import math
INK = '#2b1a0f'

def stalk(x, y, ang, length, grains=7, gw=7, gh=13, col='#e2b04a', dark='#8a5a12', awn=0, droop=0):
    """A grain stalk from (x,y) going up at angle ang (deg, 0 = up)."""
    out = [f'<g transform="translate({x} {y}) rotate({ang})">',
           f'<path d="M0 0 Q{droop*0.3:.1f} {-length*0.5:.1f} {droop:.1f} {-length:.1f}" fill="none" stroke="{dark}" stroke-width="3" stroke-linecap="round"></path>']
    top = length
    for i in range(grains):
        t = 0.45 + 0.55 * i / max(1, grains - 1)
        py = -top * t
        px = droop * t * t
        for side in (-1, 1):
            out.append(f'<ellipse cx="{px + side*gw*0.55:.1f}" cy="{py:.1f}" rx="{gw/2:.1f}" ry="{gh/2:.1f}" transform="rotate({side*28} {px + side*gw*0.55:.1f} {py:.1f})" fill="{col}" stroke="{dark}" stroke-width="1.6"></ellipse>')
            if awn:
                out.append(f'<path d="M{px + side*gw*0.9:.1f} {py - gh*0.3:.1f} l{side*awn*0.45:.1f} {-awn:.1f}" stroke="{dark}" stroke-width="1.1" fill="none"></path>')
    out.append(f'<ellipse cx="{droop:.1f}" cy="{-top - gh*0.35:.1f}" rx="{gw/2:.1f}" ry="{gh/2:.1f}" fill="{col}" stroke="{dark}" stroke-width="1.6"></ellipse>')
    if awn:
        out.append(f'<path d="M{droop:.1f} {-top - gh*0.8:.1f} l0 {-awn:.1f}" stroke="{dark}" stroke-width="1.1"></path>')
    out.append('</g>')
    return ''.join(out)

def bell(cx, cy, s=1.0, uid='b'):
    """Brass trading bell, centred on body. s=1 -> about 150 wide."""
    return f'''<g transform="translate({cx} {cy}) scale({s})">
<defs><linearGradient id="{uid}Br" x1="0" x2="1"><stop offset="0" stop-color="#7a4a10"></stop><stop offset=".28" stop-color="#f6d77e"></stop><stop offset=".5" stop-color="#e0a83a"></stop><stop offset=".78" stop-color="#a8701c"></stop><stop offset="1" stop-color="#5a3608"></stop></linearGradient>
<linearGradient id="{uid}Wd" x1="0" x2="1"><stop offset="0" stop-color="#3b2213"></stop><stop offset=".5" stop-color="#7a4a26"></stop><stop offset="1" stop-color="#3b2213"></stop></linearGradient></defs>
<rect x="-12" y="-104" width="24" height="34" rx="6" fill="url(#{uid}Wd)" stroke="{INK}" stroke-width="5"></rect>
<path d="M0 -76 C-38 -76 -46 -40 -48 -6 C-50 30 -62 46 -76 58 L76 58 C62 46 50 30 48 -6 C46 -40 38 -76 0 -76 Z" fill="url(#{uid}Br)" stroke="{INK}" stroke-width="6" stroke-linejoin="round"></path>
<path d="M-30 -50 C-36 -24 -36 10 -46 40" fill="none" stroke="#fff4c8" stroke-width="7" stroke-linecap="round" opacity=".7"></path>
<path d="M-60 40 Q0 54 60 40" fill="none" stroke="{INK}" stroke-width="3" opacity=".5"></path>
<rect x="-84" y="54" width="168" height="16" rx="8" fill="url(#{uid}Br)" stroke="{INK}" stroke-width="6"></rect>
<circle cx="0" cy="84" r="13" fill="url(#{uid}Br)" stroke="{INK}" stroke-width="5"></circle>
</g>'''

def sheaf(cx, cy, s=1.0, ang=0, col='#e8b84a', dark='#7a4a10', n=5):
    parts = []
    for i in range(n):
        a = (i - (n - 1) / 2) * 9
        parts.append(stalk(0, 0, a, 120 + (6 - abs(i - (n-1)/2) * 6), grains=6, gw=8, gh=15, col=col, dark=dark, awn=12))
    return (f'<g transform="translate({cx} {cy}) rotate({ang}) scale({s})">' + ''.join(parts) +
            f'<path d="M-9 -8 Q0 -2 9 -8 L7 6 Q0 10 -7 6 Z" fill="#9e2b1f" stroke="{INK}" stroke-width="2.5"></path></g>')

def crest(uid, size=360, ribbon=True):
    """Lead logo: octagon trading-pit badge, crossed sheaves, brass bell, red ribbon."""
    oct_pts = lambda r: ' '.join(f'{200 + r*math.cos(math.radians(22.5 + 45*k)):.1f},{200 + r*math.sin(math.radians(22.5 + 45*k)):.1f}' for k in range(8))
    rib = ''
    if ribbon:
        rib = (f'<path d="M14 262 L58 252 L58 312 L14 322 L34 292 Z" fill="#6e1a12" stroke="{INK}" stroke-width="5" stroke-linejoin="round"></path>'
               f'<path d="M386 262 L342 252 L342 312 L386 322 L366 292 Z" fill="#6e1a12" stroke="{INK}" stroke-width="5" stroke-linejoin="round"></path>'
               f'<path d="M44 244 Q200 214 356 244 L356 304 Q200 274 44 304 Z" fill="#b5321f" stroke="{INK}" stroke-width="6" stroke-linejoin="round"></path>'
               f'<path id="{uid}Rp" d="M52 290 Q200 258 348 290" fill="none"></path>'
               f'<text font-family="Rye, serif" font-size="30" fill="#fff1cf" stroke="{INK}" stroke-width="1.2" text-anchor="middle"><textPath href="#{uid}Rp" startOffset="50%">BUSHEL &amp; BELL</textPath></text>')
    rays = ''.join(f'<path d="M200 200 L{200 + 190*math.cos(math.radians(a)):.1f} {200 + 190*math.sin(math.radians(a)):.1f} L{200 + 190*math.cos(math.radians(a+7)):.1f} {200 + 190*math.sin(math.radians(a+7)):.1f} Z" fill="#fff1cf" opacity=".05"></path>' for a in range(0, 360, 15))
    grain = ''.join(f'<path d="M30 {y} Q120 {y + (6 if k%2 else -6)} 200 {y} T370 {y}" fill="none" stroke="#1c0f07" stroke-width="2" opacity=".35"></path>' for k, y in enumerate(range(60, 360, 22)))
    return f'''<svg viewBox="0 0 400 400" width="{size}" height="{size}" role="img" aria-label="Bushel and Bell logo" style="display:block;overflow:visible">
<defs><linearGradient id="{uid}Rim" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f6d77e"></stop><stop offset=".45" stop-color="#c9902a"></stop><stop offset="1" stop-color="#6e420c"></stop></linearGradient>
<radialGradient id="{uid}Wood" cx=".5" cy=".4" r=".7"><stop offset="0" stop-color="#6b3f1f"></stop><stop offset="1" stop-color="#2a170c"></stop></radialGradient>
<clipPath id="{uid}Clip"><polygon points="{oct_pts(160)}"></polygon></clipPath></defs>
<polygon points="{oct_pts(190)}" fill="{INK}"></polygon>
<polygon points="{oct_pts(180)}" fill="url(#{uid}Rim)" stroke="{INK}" stroke-width="5"></polygon>
<polygon points="{oct_pts(160)}" fill="url(#{uid}Wood)" stroke="{INK}" stroke-width="6"></polygon>
<g clip-path="url(#{uid}Clip)">{grain}{rays}</g>
<path id="{uid}Top" d="M88 150 A118 118 0 0 1 312 150" fill="none"></path>
<text font-family="Bitter, serif" font-weight="800" font-size="19" fill="#f0cc6a" letter-spacing="5" text-anchor="middle"><textPath href="#{uid}Top" startOffset="50%">★ OPEN OUTCRY ★</textPath></text>
{sheaf(150, 260, 1.05, -38)}{sheaf(250, 260, 1.05, 38)}
<path d="M106 128 q-14 22 0 44 M88 118 q-22 32 0 64 M294 128 q14 22 0 44 M312 118 q22 32 0 64" fill="none" stroke="#f0cc6a" stroke-width="6" stroke-linecap="round"></path>
{bell(200, 178, 0.82, uid)}
{rib}
<g fill="#f0cc6a" stroke="{INK}" stroke-width="1.5"><circle cx="200" cy="356" r="5"></circle><circle cx="176" cy="352" r="3.5"></circle><circle cx="224" cy="352" r="3.5"></circle></g>
</svg>'''

def mark(uid, size=48):
    """Small top-bar mark: octagon + bell only."""
    oct_pts = lambda r: ' '.join(f'{50 + r*math.cos(math.radians(22.5 + 45*k)):.1f},{50 + r*math.sin(math.radians(22.5 + 45*k)):.1f}' for k in range(8))
    return f'''<svg viewBox="0 0 100 100" width="{size}" height="{size}" aria-hidden="true" style="display:block">
<defs><linearGradient id="{uid}Rm" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f6d77e"></stop><stop offset="1" stop-color="#7a4a10"></stop></linearGradient></defs>
<polygon points="{oct_pts(48)}" fill="url(#{uid}Rm)" stroke="{INK}" stroke-width="3"></polygon><polygon points="{oct_pts(40)}" fill="#3b2213" stroke="{INK}" stroke-width="3"></polygon>
{sheaf(38, 74, .3, -34)}{sheaf(62, 74, .3, 34)}{bell(50, 50, .3, uid)}</svg>'''

def wordmark(uid, w=520, stacked=False):
    fill = f'url(#{uid}Wg)'
    defs = f'<defs><linearGradient id="{uid}Wg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff1c2"></stop><stop offset=".55" stop-color="#e6b448"></stop><stop offset="1" stop-color="#9a6416"></stop></linearGradient></defs>'
    t = lambda x, y, s, txt, anchor='middle': (f'<text x="{x}" y="{y + 5}" font-family="Rye, serif" font-size="{s}" fill="{INK}" text-anchor="{anchor}">{txt}</text>'
                                               f'<text x="{x}" y="{y}" font-family="Rye, serif" font-size="{s}" fill="{fill}" stroke="{INK}" stroke-width="{s/30:.1f}" paint-order="stroke" text-anchor="{anchor}">{txt}</text>')
    rope = lambda x0, x1, y: f'<path d="M{x0} {y} ' + ' '.join(f'q6 -6 12 0' for _ in range(int((x1 - x0) / 12))) + f'" fill="none" stroke="#c9902a" stroke-width="4" stroke-linecap="round"></path>'
    if stacked:
        h = w * 0.62
        return (f'<svg viewBox="0 0 520 322" width="{w}" height="{h:.0f}" role="img" aria-label="Bushel and Bell" style="display:block;overflow:visible">{defs}'
                + t(260, 112, 112, 'Bushel') + rope(120, 210, 160) + t(260, 178, 54, '&amp;') + rope(310, 400, 160) + t(260, 290, 112, 'Bell') + '</svg>')
    return (f'<svg viewBox="0 0 760 130" width="{w}" height="{w*130/760:.0f}" role="img" aria-label="Bushel and Bell" style="display:block;overflow:visible">{defs}'
            + t(380, 96, 96, 'Bushel &amp; Bell') + rope(150, 610, 122) + '</svg>')

# ---------- card illustrations (drawn in a 100 x 100 box) ----------
def ill(k):
    D = {
     'wheat': lambda: ''.join(stalk(50 + (i-2)*6, 96, (i-2)*8, 66, grains=6, gw=7, gh=13, col='#e8b84a', dark='#7a4a10', awn=8) for i in range(5)) + '<path d="M43 84 Q50 88 57 84 L56 92 L44 92 Z" fill="#9e2b1f" stroke="#2b1a0f" stroke-width="2"></path>',
     'barley': lambda: ''.join(stalk(50 + (i-1)*12, 96, (i-1)*10, 62, grains=5, gw=6, gh=11, col='#d8c27a', dark='#6e5a24', awn=18) for i in range(3)),
     'rye': lambda: ''.join(stalk(50 + (i-1.5)*9, 96, (i-1.5)*6, 74, grains=8, gw=5, gh=10, col='#b8784a', dark='#4e2a12', awn=10) for i in range(4)),
     'oats': lambda: ''.join(f'<g transform="translate({40 + i*20} 96)"><path d="M0 0 Q4 -40 0 -78" fill="none" stroke="#5e4a22" stroke-width="3"></path>' + ''.join(f'<path d="M{1 + (j%2)*0:.0f} {-76 + j*9} q{(-1)**j*12} 4 {(-1)**j*14} 16" fill="none" stroke="#5e4a22" stroke-width="1.6"></path><ellipse cx="{(-1)**j*14}" cy="{-58 + j*9}" rx="4" ry="7" fill="#d9be84" stroke="#5e4a22" stroke-width="1.5"></ellipse>' for j in range(5)) + '</g>' for i in range(2)),
     'corn': lambda: ('<path d="M50 96 C30 80 28 40 40 14 C46 40 44 70 50 96 Z" fill="#6e9a3a" stroke="#2b1a0f" stroke-width="2.5"></path>'
                     '<path d="M50 96 C70 80 72 40 60 14 C54 40 56 70 50 96 Z" fill="#7fae4e" stroke="#2b1a0f" stroke-width="2.5"></path>'
                     '<ellipse cx="50" cy="48" rx="13" ry="34" fill="#f2c93a" stroke="#2b1a0f" stroke-width="2.5"></ellipse>'
                     + ''.join(f'<circle cx="{44 + (c*6) + (r%2)*3 - 1.5:.1f}" cy="{20 + r*6}" r="2.6" fill="#ffe27a" stroke="#a87a10" stroke-width="1"></circle>' for r in range(10) for c in range(2 if r in (0, 9) else 3) if abs(44 + c*6 - 50) < 12)
                     + '<path d="M50 14 q-6 -10 -2 -14 M50 14 q4 -10 8 -12" fill="none" stroke="#9e5a2a" stroke-width="2"></path>'),
     'coffee': lambda: ''.join(f'<g transform="translate({x} {y}) rotate({r})"><ellipse rx="17" ry="24" fill="#6b3a1e" stroke="#2b1a0f" stroke-width="2.5"></ellipse><path d="M0 -22 C-8 -8 8 8 0 22" fill="none" stroke="#2b1a0f" stroke-width="3"></path><path d="M-8 -14 q-4 8 -2 18" fill="none" stroke="#c98b5a" stroke-width="2" opacity=".7"></path></g>' for x, y, r in ((36, 58, -20), (64, 50, 18), (52, 80, 70))),
     'sugar': lambda: ('<path d="M24 92 L24 46 Q24 30 50 28 Q76 30 76 46 L76 92 Z" fill="#e9dcc0" stroke="#2b1a0f" stroke-width="2.5"></path>'
                      '<path d="M30 30 Q50 18 70 30 L66 22 Q50 12 34 22 Z" fill="#cdbb94" stroke="#2b1a0f" stroke-width="2"></path><path d="M40 20 l-4 -8 M60 20 l4 -8" stroke="#8a6a3a" stroke-width="2"></path>'
                      '<rect x="30" y="54" width="40" height="22" fill="#fff8e6" stroke="#9e2b1f" stroke-width="2"></rect><text x="50" y="70" font-family="Bitter, serif" font-weight="800" font-size="11" text-anchor="middle" fill="#9e2b1f">PURE</text>'
                      + ''.join(f'<rect x="{x}" y="{y}" width="11" height="11" fill="#fff" stroke="#2b1a0f" stroke-width="1.6" transform="rotate({r} {x+5} {y+5})"></rect>' for x, y, r in ((8, 80, 12), (80, 82, -10), (84, 70, 20)))),
     'soy': lambda: ''.join(f'<g transform="translate({x} {y}) rotate({r})"><path d="M-30 0 C-24 -14 24 -14 30 0 C24 14 -24 14 -30 0 Z" fill="#9db25a" stroke="#2b1a0f" stroke-width="2.5"></path>' + ''.join(f'<circle cx="{cx}" cy="0" r="7" fill="#e6d68a" stroke="#435218" stroke-width="1.8"></circle>' for cx in (-15, 0, 15)) + '</g>' for x, y, r in ((50, 40, -24), (52, 72, 16))),
     'orange': lambda: ('<circle cx="50" cy="58" r="32" fill="#f0902a" stroke="#2b1a0f" stroke-width="2.5"></circle><circle cx="40" cy="46" r="9" fill="#ffc06a" opacity=".6"></circle>'
                       + ''.join(f'<circle cx="{50 + 22*math.cos(a):.1f}" cy="{58 + 22*math.sin(a):.1f}" r="1.3" fill="#b5581a"></circle>' for a in [k*0.7 for k in range(9)])
                       + '<path d="M50 26 q2 -10 -2 -16" stroke="#4e2a12" stroke-width="3" fill="none"></path><path d="M50 22 C60 6 82 10 84 18 C74 26 58 28 50 22 Z" fill="#4f8a3a" stroke="#2b1a0f" stroke-width="2"></path>'),
     'hay': lambda: ('<path d="M14 40 L70 30 L88 44 L88 82 L32 92 L14 78 Z" fill="#d9c46a" stroke="#2b1a0f" stroke-width="2.5"></path><path d="M14 40 L32 54 L88 44 M32 54 L32 92" fill="none" stroke="#2b1a0f" stroke-width="2.5"></path>'
                    + ''.join(f'<path d="M{36 + i*6} {52 - i*1} l2 34" stroke="#a8902a" stroke-width="1.4"></path>' for i in range(9))
                    + '<path d="M50 50 l0 38 M70 47 l0 38" stroke="#9e2b1f" stroke-width="3"></path><path d="M10 92 l8 -8 M90 86 l-6 -6 M20 96 l4 -6" stroke="#a8902a" stroke-width="2"></path>'),
     'flax': lambda: ('<path d="M50 96 Q48 70 50 46" stroke="#4f7a3a" stroke-width="3" fill="none"></path><path d="M50 74 q-14 -6 -18 -16 M50 66 q12 -4 16 -14" stroke="#4f7a3a" stroke-width="2.5" fill="none"></path>'
                     + ''.join(f'<ellipse cx="{50 + 13*math.cos(math.radians(a)):.1f}" cy="{34 + 13*math.sin(math.radians(a)):.1f}" rx="11" ry="8" transform="rotate({a} {50 + 13*math.cos(math.radians(a)):.1f} {34 + 13*math.sin(math.radians(a)):.1f})" fill="#7aa0e0" stroke="#26406e" stroke-width="2"></ellipse>' for a in range(-90, 270, 72))
                     + '<circle cx="50" cy="34" r="5" fill="#f0cc6a" stroke="#26406e" stroke-width="1.5"></circle>'),
     'bull': lambda: ('<path d="M20 30 C10 22 6 10 14 4 C16 14 24 22 34 26 Z M80 30 C90 22 94 10 86 4 C84 14 76 22 66 26 Z" fill="#f6e7c1" stroke="#2b1a0f" stroke-width="2.5"></path>'
                     '<path d="M30 26 Q50 16 70 26 L76 44 Q74 62 62 76 Q56 90 50 90 Q44 90 38 76 Q26 62 24 44 Z" fill="#3b2213" stroke="#2b1a0f" stroke-width="2.5"></path>'
                     '<path d="M24 36 L10 40 L22 48 Z M76 36 L90 40 L78 48 Z" fill="#3b2213" stroke="#2b1a0f" stroke-width="2"></path>'
                     '<ellipse cx="50" cy="80" rx="14" ry="10" fill="#7a4a3a" stroke="#2b1a0f" stroke-width="2"></ellipse><circle cx="44" cy="80" r="2.5" fill="#2b1a0f"></circle><circle cx="56" cy="80" r="2.5" fill="#2b1a0f"></circle>'
                     '<path d="M38 44 l8 4 M62 44 l-8 4" stroke="#ffb04a" stroke-width="4" stroke-linecap="round"></path><circle cx="50" cy="90" r="6" fill="none" stroke="#e2b04a" stroke-width="3"></circle>'
                     '<path d="M30 30 Q50 22 70 30" fill="none" stroke="#6b3f1f" stroke-width="3"></path>'),
     'bear': lambda: ('<circle cx="28" cy="24" r="12" fill="#2b2420" stroke="#120d0a" stroke-width="2.5"></circle><circle cx="72" cy="24" r="12" fill="#2b2420" stroke="#120d0a" stroke-width="2.5"></circle><circle cx="28" cy="24" r="5" fill="#6b5a4a"></circle><circle cx="72" cy="24" r="5" fill="#6b5a4a"></circle>'
                     '<path d="M50 18 C78 18 88 40 86 58 C84 80 68 94 50 94 C32 94 16 80 14 58 C12 40 22 18 50 18 Z" fill="#3a302a" stroke="#120d0a" stroke-width="2.5"></path>'
                     '<ellipse cx="50" cy="70" rx="18" ry="14" fill="#a8927a" stroke="#120d0a" stroke-width="2"></ellipse><ellipse cx="50" cy="62" rx="7" ry="5" fill="#120d0a"></ellipse>'
                     '<path d="M44 76 Q50 72 56 76" stroke="#120d0a" stroke-width="2.5" fill="none"></path><path d="M30 46 l10 4 M70 46 l-10 4" stroke="#e46a5a" stroke-width="4" stroke-linecap="round"></path>'),
    }
    return D[k]()

COM = {'wheat': ('Wheat', 100, '#8a5a12'), 'barley': ('Barley', 85, '#6e5a24'), 'coffee': ('Coffee', 80, '#3b2213'), 'corn': ('Corn', 75, '#6e7a10'),
       'sugar': ('Sugar', 65, '#7a2a2a'), 'oats': ('Oats', 60, '#5e4a22'), 'soy': ('Soybeans', 55, '#435218'), 'orange': ('Oranges', 50, '#a8500a'),
       'rye': ('Rye', 70, '#4e2a12'), 'hay': ('Hay', 50, '#55601e'), 'flax': ('Flax', 40, '#26406e')}

def card(k, w=240, uid='c'):
    """Full card face SVG, 2:3."""
    h = w * 1.5
    noise = (f'<filter id="{uid}N"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="4"></feTurbulence><feColorMatrix values="0 0 0 0 .35  0 0 0 0 .22  0 0 0 0 .1  0 0 0 .22 0"></feColorMatrix><feComposite in2="SourceGraphic" operator="in"></feComposite></filter>')
    if k in ('bull', 'bear'):
        bull = k == 'bull'
        bg1, bg2, rule = ('#b5321f', '#6e1a12', '#f0cc6a') if bull else ('#3e4a52', '#1e262c', '#c9d4dc')
        title = 'BULL' if bull else 'BEAR'
        line1 = 'WILD · COUNTS AS ANY' if bull else 'NO CORNER WHILE HELD'
        line2 = 'Caught at the bell −20' 
        return f'''<svg viewBox="0 0 200 300" width="{w}" height="{h:.0f}" xmlns="http://www.w3.org/2000/svg" style="display:block">
<defs><linearGradient id="{uid}G" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{bg1}"></stop><stop offset="1" stop-color="{bg2}"></stop></linearGradient>{noise}</defs>
<rect x="2" y="2" width="196" height="296" rx="14" fill="url(#{uid}G)" stroke="{INK}" stroke-width="4"></rect><rect x="2" y="2" width="196" height="296" rx="14" filter="url(#{uid}N)"></rect>
<rect x="12" y="12" width="176" height="276" rx="8" fill="none" stroke="{rule}" stroke-width="2.5"></rect><rect x="17" y="17" width="166" height="266" rx="6" fill="none" stroke="{rule}" stroke-width="1" stroke-dasharray="3 3"></rect>
<text x="100" y="62" font-family="Rye, serif" font-size="46" fill="{rule}" stroke="{INK}" stroke-width="1.5" paint-order="stroke" text-anchor="middle">{title}</text>
<g transform="translate(36 76) scale(1.28)">{ill(k)}</g>
<text x="100" y="232" font-family="Bitter, serif" font-weight="800" font-size="12" fill="#fff1cf" text-anchor="middle" letter-spacing="1.5">{line1}</text>
<text x="100" y="252" font-family="Bitter, serif" font-weight="700" font-size="13" fill="{rule}" text-anchor="middle">{line2}</text>
<text x="100" y="275" font-family="Bitter, serif" font-weight="800" font-size="8" fill="{rule}" opacity=".85" text-anchor="middle" letter-spacing="2">BUSHEL &amp; BELL EXCHANGE</text></svg>'''
    name, val, dark = COM[k]
    return f'''<svg viewBox="0 0 200 300" width="{w}" height="{h:.0f}" xmlns="http://www.w3.org/2000/svg" style="display:block">
<defs><linearGradient id="{uid}G" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fbf0d4"></stop><stop offset="1" stop-color="#e7cf9c"></stop></linearGradient>{noise}</defs>
<rect x="2" y="2" width="196" height="296" rx="14" fill="url(#{uid}G)" stroke="{INK}" stroke-width="4"></rect><rect x="2" y="2" width="196" height="296" rx="14" filter="url(#{uid}N)"></rect>
<rect x="11" y="11" width="178" height="278" rx="8" fill="none" stroke="{dark}" stroke-width="3"></rect><rect x="16" y="16" width="168" height="268" rx="6" fill="none" stroke="{dark}" stroke-width="1"></rect>
<text x="26" y="50" font-family="Rye, serif" font-size="30" fill="{dark}">{val}</text>
<g transform="rotate(180 100 150)"><text x="26" y="50" font-family="Rye, serif" font-size="30" fill="{dark}">{val}</text></g>
<g transform="translate(40 66) scale(1.2)">{ill(k)}</g>
<path d="M20 196 L180 196 L172 212 L180 228 L20 228 L28 212 Z" fill="{dark}" stroke="{INK}" stroke-width="2.5"></path>
<text x="100" y="221" font-family="Rye, serif" font-size="{25 if len(name) < 7 else 21}" fill="#fff1cf" text-anchor="middle" letter-spacing="1">{name.upper()}</text>
<text x="100" y="243" font-family="Bitter, serif" font-weight="800" font-size="8.5" fill="{dark}" text-anchor="middle" letter-spacing="1.5">NINE TO A CORNER</text></svg>'''

def back(w=240, uid='bk'):
    h = w * 1.5
    planks = ''.join(f'<path d="M{x} 6 L{x} 294" stroke="#1c0f07" stroke-width="2" opacity=".6"></path>' for x in (52, 100, 148))
    grain = ''.join(f'<path d="M{8 + (i%4)*48} {20 + i*14} q12 {6 if i%2 else -6} 24 0 t24 0" fill="none" stroke="#2a170c" stroke-width="1.4" opacity=".55"></path>' for i in range(19))
    return f'''<svg viewBox="0 0 200 300" width="{w}" height="{h:.0f}" xmlns="http://www.w3.org/2000/svg" style="display:block">
<defs><linearGradient id="{uid}W" x1="0" x2="1"><stop offset="0" stop-color="#6b3f1f"></stop><stop offset=".5" stop-color="#8a5a30"></stop><stop offset="1" stop-color="#5a3418"></stop></linearGradient></defs>
<rect x="2" y="2" width="196" height="296" rx="14" fill="url(#{uid}W)" stroke="{INK}" stroke-width="4"></rect>{planks}{grain}
<rect x="12" y="12" width="176" height="276" rx="8" fill="none" stroke="#e2b04a" stroke-width="3"></rect>
<g transform="translate(40 90) scale(.3)"><svg viewBox="0 0 400 400" width="400" height="400">{crest_inner(uid)}</svg></g>
<text x="100" y="250" font-family="Rye, serif" font-size="18" fill="#f0cc6a" text-anchor="middle" stroke="{INK}" stroke-width=".8" paint-order="stroke">Bushel &amp; Bell</text></svg>'''

def crest_inner(uid):
    s = crest(uid + 'i', 400, False)
    return s[s.index('>') + 1: s.rindex('</svg>')]
