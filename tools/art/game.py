import json, sys
import os as _os
sys.path.insert(0, _os.path.dirname(_os.path.abspath(__file__)))
from common import *

ENGINE = open(_os.path.join(_os.path.dirname(_os.path.abspath(__file__)), 'mockup', 'engine.js')).read().replace("if (typeof module !== 'undefined') module.exports = BB;", '')
COMP = open(_os.path.join(_os.path.dirname(_os.path.abspath(__file__)), 'mockup', 'comp.js')).read()
PROPS = {'players': {'editor': 'int', 'default': 4, 'min': 3, 'max': 6, 'section': 'Table'},
         'deck': {'editor': 'enum', 'default': 'Modern 8', 'options': ['Modern 8', 'Classic 1904'], 'section': 'Table'},
         'bullBear': {'editor': 'boolean', 'default': True, 'section': 'Table'},
         'target': {'editor': 'enum', 'default': '500', 'options': ['500', '250'], 'section': 'Table'},
         'botPace': {'editor': 'enum', 'default': 'Calm', 'options': ['Calm', 'Lively', 'Frantic'], 'section': 'Bots'}}

def js(L):
    c = COMP
    import os
    if os.environ.get('AUTOME'): c = c.replace('return i > 0; })', 'return true; })').replace("[pr.botPace || 'Calm'] || 0.42", '[0] || 1.6')
    return c.replace('/*ENGINE*/', ENGINE).replace('/*L*/', json.dumps(L)).replace('/*IMG*/', json.dumps(IMG))

def topbar(L):
    ph = L['phone']; h = L['top']
    mic = (f'<button onClick="{{{{toggleMic}}}}" aria-label="Microphone" style="{{{{micStyle}}}}"><sc-if value="{{{{micOn}}}}" hint-placeholder-val="{{{{true}}}}">{ic(MIC_I,16)}</sc-if><sc-if value="{{{{micOff}}}}" hint-placeholder-val="{{{{false}}}}">{ic(MIC_X,16)}</sc-if><span>{{{{micLabel}}}}</span></button>')
    cam = (f'<button onClick="{{{{toggleCam}}}}" aria-label="Camera" style="{{{{camStyle}}}}"><sc-if value="{{{{camOn}}}}" hint-placeholder-val="{{{{true}}}}">{ic(CAM_I,16)}</sc-if><sc-if value="{{{{camOff}}}}" hint-placeholder-val="{{{{false}}}}">{ic(CAM_X,16)}</sc-if><span>{{{{camLabel}}}}</span></button>')
    sq = f'width:{L["btnH"]}px;height:{L["btnH"]}px;border-radius:10px;border:2px solid #6b4a2c;background:#2b1a0f;color:#f0d9a8;display:flex;align-items:center;justify-content:center;cursor:pointer;font:800 15px Bitter,serif;flex:none'
    return (f'<div style="height:{h}px;flex:none;display:flex;align-items:center;gap:{6 if ph else 12}px;padding:0 {8 if ph else 14}px;background:linear-gradient(#4a2c16,#2b1a0f);border-bottom:3px solid #1c0f07;position:relative;z-index:70">'
            f'<a href="Main.dc.html" aria-label="Back to Bushel and Bell home" style="display:flex;align-items:center;gap:8px;text-decoration:none;flex:none">{mark("tb", 32 if ph else 44)}'
            + ('' if ph else '<span style="font:400 22px Rye,serif;color:#fff1cf;white-space:nowrap">Bushel &amp; Bell</span>') + '</a>'
            + (f'<div style="display:flex;flex-direction:column;line-height:1.15;margin-left:8px;flex:none"><span style="font:400 17px Rye,serif;color:#f0cc6a">{{{{handLabel}}}}</span><span style="font:700 12px Bitter,serif;color:#e9d5aa;white-space:nowrap">{{{{deckLabel}}}}</span></div>' if not ph else f'<span style="font:400 14px Rye,serif;color:#f0cc6a;white-space:nowrap;flex:none">{{{{handLabel}}}}</span>')
            + f'<div style="flex:1;min-width:0;display:flex;justify-content:center;overflow:hidden"><div style="{{{{statusStyle}}}}"><span style="{{{{statusDot}}}}"></span>{{{{status}}}}</div></div>'
            + mic + cam + f'<button onClick="{{{{openAV}}}}" aria-label="Audio and video settings" style="{sq}">{ic(GEAR,17)}</button>'
            + f'<button onClick="{{{{toggleHelp}}}}" aria-label="How to play" style="{sq}">?</button></div>')

def plane(L):
    W, H = L['plW'], L['plH']
    o = octagon()
    ring = (f'<svg viewBox="0 0 {W} {H}" width="{W}" height="{H}" aria-hidden="true" style="position:absolute;left:0;top:0">'
            f'<defs><path id="tblRing{L["id"]}" d="M{W*0.5 - W*0.27:.0f} {H*0.5:.0f} a{W*0.27:.0f} {H*0.27:.0f} 0 1 1 {W*0.54:.0f} 0 a{W*0.27:.0f} {H*0.27:.0f} 0 1 1 {-W*0.54:.0f} 0"></path></defs>'
            f'<ellipse cx="{W/2}" cy="{H/2}" rx="{W*0.3:.0f}" ry="{H*0.3:.0f}" fill="none" stroke="#e2b04a" stroke-opacity=".35" stroke-width="3" stroke-dasharray="10 8"></ellipse>'
            f'<text font-family="Rye, serif" font-size="{H*0.05:.0f}" fill="#e2b04a" fill-opacity=".45" letter-spacing="6"><textPath href="#tblRing{L["id"]}">BUSHEL &amp; BELL EXCHANGE · OPEN OUTCRY · NINE TO A CORNER · </textPath></text></svg>')
    piles = ('<sc-for list="{{piles}}" as="pl" hint-placeholder-count="3"><div style="{{pl.st}}">'
             '<img src="{{pl.img}}" alt="" style="position:absolute;left:0;top:0;width:60px;border-radius:6px;transform:rotate(-8deg)"></img>'
             '<img src="{{pl.img}}" alt="" style="position:absolute;left:4px;top:-3px;width:60px;border-radius:6px;transform:rotate(4deg)"></img>'
             '<img src="{{pl.img}}" alt="" style="position:absolute;left:2px;top:-6px;width:60px;border-radius:6px;box-shadow:0 6px 10px rgba(0,0,0,.5)"></img></div></sc-for>')
    return (f'<div style="position:absolute;left:{L["bellX"] - W//2}px;top:{L["plY"] - H//2}px;width:{W}px;height:{H}px;transform:perspective({L["persp"]}px) rotateX({L["tilt3d"]}deg);transform-style:preserve-3d;z-index:5">'
            f'<div style="position:absolute;inset:-14px;{o};background:#1c0f07;transform:translateZ(-30px)"></div>'
            f'<div style="position:absolute;inset:0;{o};background:#2b1a0f"></div>'
            f'<div style="position:absolute;inset:10px;{o};background:repeating-linear-gradient(90deg,#7a4a26 0 60px,#5e3a1f 60px 62px),#6b3f1f"></div>'
            f'<div style="position:absolute;inset:{int(H*0.13)}px {int(W*0.09)}px;{o};background:radial-gradient(ellipse,#3b5a3a,#203219 72%);box-shadow:inset 0 0 40px rgba(0,0,0,.6)"></div>'
            f'{ring}{piles}</div>')

def cam_tile(L, you=False):
    ph = L['phone']; vh = L['camH']
    if you:
        video = (f'<sc-if value="{{{{camOn}}}}" hint-placeholder-val="{{{{true}}}}">{faces(0)}</sc-if>'
                 f'<sc-if value="{{{{camOff}}}}" hint-placeholder-val="{{{{false}}}}"><div style="width:100%;height:100%;background:#2b1a0f;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;color:#e9d5aa;font:700 {10 if ph else 13}px Bitter,serif">{ic(CAM_X, 16 if ph else 22)}Camera off</div></sc-if>')
        badge = (f'<sc-if value="{{{{micOff}}}}" hint-placeholder-val="{{{{false}}}}"><span style="position:absolute;right:6px;top:6px;width:22px;height:22px;border-radius:50%;background:#7c1f16;color:#fff;display:flex;align-items:center;justify-content:center;border:2px solid #fff4d8">{ic(MIC_X, 13)}</span></sc-if>'
                 f'<sc-if value="{{{{meTalk}}}}" hint-placeholder-val="{{{{false}}}}">{talkbars()}</sc-if>')
    else:
        video = ''.join(f'<sc-if value="{{{{st.f{f}}}}}" hint-placeholder-val="{{{{{"true" if f == 1 else "false"}}}}}">{faces(f)}</sc-if>' for f in range(6))
        badge = f'<sc-if value="{{{{st.talk}}}}" hint-placeholder-val="{{{{false}}}}">{talkbars()}</sc-if>'
    return (f'<div style="position:relative;width:100%;height:{vh}px;border-radius:50% / 44%;overflow:hidden;border:3px solid #e2b04a;box-sizing:border-box;background:#2b1a0f">{video}'
            f'<div style="position:absolute;inset:0;border-radius:50% / 44%;box-shadow:inset 0 0 22px rgba(40,20,5,.75);pointer-events:none"></div>{badge}</div>')

def talkbars():
    return ('<span style="position:absolute;right:6px;top:6px;height:20px;padding:0 6px;border-radius:10px;background:#2f6b25;display:flex;align-items:center;gap:2px;border:2px solid #fff4d8">'
            + ''.join(f'<i style="display:block;width:3px;height:11px;background:#eaffdf;border-radius:2px;animation:bbTalk .{4+k}s ease-in-out infinite"></i>' for k in range(3)) + '</span>')

def seats(L):
    ph = L['phone']; fs = 10 if ph else 13
    name = (f'<div style="display:flex;align-items:center;gap:5px;margin-top:{2 if ph else 4}px;font:800 {fs}px Bitter,serif;color:#fff1cf;white-space:nowrap"><span style="{{{{st.dot}}}}"></span>{{{{st.name}}}}'
            f'<span style="margin-left:auto;color:#f0cc6a">{{{{st.score}}}}</span></div>'
            + ('' if ph else '<div style="font:700 11px Bitter,serif;color:#cdb68a">{{st.count}}</div>'))
    bubble = (f'<sc-if value="{{{{st.hasOffer}}}}" hint-placeholder-val="{{{{false}}}}"><div style="{{{{st.bubble}}}}">'
              f'<div style="display:flex;align-items:center;gap:{4 if ph else 8}px"><span style="font:400 {13 if ph else 20}px/1 Rye,serif;color:{RED};white-space:nowrap">{{{{st.offerWord}}}}</span>'
              f'<span style="margin-left:auto;display:flex;align-items:center"><sc-for list="{{{{st.backs}}}}" as="bk" hint-placeholder-count="2"><img src="{{{{bk.img}}}}" alt="" style="{{{{bk.st}}}}"></img></sc-for></span></div>'
              f'<sc-if value="{{{{st.canTake}}}}" hint-placeholder-val="{{{{false}}}}"><button onClick="{{{{st.take}}}}" style="width:100%;margin-top:{3 if ph else 6}px;min-height:{30 if ph else 38}px;border-radius:8px;cursor:pointer;font:800 {11 if ph else 14}px Bitter,serif;background:linear-gradient(#f0cc6a,#c9952a);color:{INK};border:2px solid {INK};box-shadow:0 3px 0 {INK};animation:bbPulse 1s ease-in-out infinite">{{{{st.takeLabel}}}}</button></sc-if>'
              f'<sc-if value="{{{{st.cantTake}}}}" hint-placeholder-val="{{{{true}}}}"><div style="margin-top:{2 if ph else 4}px;font:700 {9 if ph else 11}px Bitter,serif;color:#7a4a28">{{{{st.takeHint}}}}</div></sc-if></div></sc-if>'
              f'<sc-if value="{{{{st.done}}}}" hint-placeholder-val="{{{{false}}}}"><div style="{{{{st.bubble}}}};text-align:center;font:400 {13 if ph else 20}px Rye,serif;color:#2f6b25">Done!</div></sc-if>')
    return (f'<sc-for list="{{{{seats}}}}" as="st" hint-placeholder-count="3"><div style="{{{{st.box}}}}"><div style="{{{{st.frame}}}}">{cam_tile(L)}{name}</div>{bubble}</div></sc-for>')

def self_cam(L):
    ph = L['phone']; fs = 10 if ph else 13
    return (f'<div style="position:absolute;left:{L["selfX"]}px;bottom:{L["selfB"]}px;width:{L["selfW"]}px;z-index:30;animation:bbRise .5s ease-out both">'
            f'<div style="padding:{3 if ph else 6}px;border-radius:14px;background:linear-gradient(#6b4325,#3b2213);border:3px solid #1c0f07;box-shadow:0 10px 24px rgba(0,0,0,.55)">'
            + cam_tile(dict(L, camH=L['selfH']), True)
            + f'<div style="display:flex;align-items:center;gap:5px;margin-top:{2 if ph else 4}px;font:800 {fs}px Bitter,serif;color:#fff1cf;white-space:nowrap"><span style="width:9px;height:9px;border-radius:50%;background:#c0392b"></span>Cade (you)<span style="margin-left:auto;color:#f0cc6a">{{{{myScore}}}}</span></div></div></div>')

def hand(L):
    return ('<sc-for list="{{hand}}" as="hc" hint-placeholder-count="9"><button onClick="{{hc.tap}}" aria-label="{{hc.alt}}" style="{{hc.st}}">'
            f'<img src="{{{{hc.img}}}}" alt="{{{{hc.alt}}}}" style="width:100%;height:100%;display:block;border-radius:{10 if not L["phone"] else 6}px"></img><span style="{{{{hc.glow}}}}"></span></button></sc-for>')

def dock(L):
    ph = L['phone']
    tally = (f'<div style="display:flex;flex-wrap:wrap;gap:{3 if ph else 5}px"><sc-for list="{{{{tally}}}}" as="tl" hint-placeholder-count="3"><button onClick="{{{{tl.pick}}}}" style="{{{{tl.st}}}}"><span style="{{{{tl.sw}}}}"></span>{{{{tl.t}}}}</button></sc-for></div>')
    bh = 40 if ph else 52
    shout = (f'<sc-if value="{{{{canShout}}}}" hint-placeholder-val="{{{{false}}}}"><button onClick="{{{{shout}}}}" style="width:100%;min-height:{bh}px;border-radius:10px;cursor:pointer;font:400 {16 if ph else 22}px Rye,serif;background:linear-gradient(#c0392b,#8e1b14);color:#fff4d8;border:3px solid {INK};box-shadow:0 4px 0 {INK}">{{{{shoutLabel}}}}</button></sc-if>'
             f'<sc-if value="{{{{cantShout}}}}" hint-placeholder-val="{{{{true}}}}"><div style="width:100%;min-height:{bh}px;box-sizing:border-box;border-radius:10px;border:2px dashed #b89a6a;display:flex;align-items:center;justify-content:center;text-align:center;padding:0 8px;font:700 {10 if ph else 13}px/1.25 Bitter,serif;color:#e9d5aa">{{{{shoutHint}}}}</div></sc-if>'
             f'<sc-if value="{{{{hasOffer}}}}" hint-placeholder-val="{{{{false}}}}"><div style="display:flex;flex-direction:column;gap:{4 if ph else 6}px;padding:{6 if ph else 10}px;border-radius:12px;background:{PAPER};border:3px solid {INK};animation:bbPop .25s ease-out">'
             f'<div style="display:flex;align-items:center;gap:6px"><span style="flex:1;font:400 {14 if ph else 21}px/1 Rye,serif;color:{RED};white-space:nowrap">{{{{myWord}}}}</span>'
             f'<button onClick="{{{{takeBack}}}}" style="min-height:{30 if ph else 36}px;padding:0 {6 if ph else 10}px;border-radius:8px;cursor:pointer;font:800 {10 if ph else 13}px Bitter,serif;background:#fff8e6;color:{INK};border:2px solid {INK}">Take back</button></div>'
             f'<div style="font:700 {8 if ph else 11}px Bitter,serif;color:#7a4a28">Shouting. Wait for a match or tap a Swap.</div></div></sc-if>')
    bellb = (f'<div style="display:flex;align-items:center;gap:{6 if ph else 12}px">'
             f'<button onClick="{{{{ring}}}}" aria-label="Ring the bell to corner the market" style="{{{{bellBtn}}}}"><svg viewBox="-90 -110 180 210" width="{int(L["bellBtn"]*0.62)}" height="{int(L["bellBtn"]*0.68)}" aria-hidden="true">{bell(0, 0, 1, "btn" + L["id"])}</svg></button>'
             f'<div style="flex:1;min-width:0"><div style="font:400 {13 if ph else 19}px Rye,serif;color:#f0cc6a">Ring!</div><div style="font:700 {9 if ph else 12}px/1.25 Bitter,serif;color:#e9d5aa">{{{{ringHint}}}}</div></div></div>')
    if ph:
        return (f'<div style="position:absolute;right:0;top:0;bottom:0;width:{L["dockW"]}px;box-sizing:border-box;padding:6px;display:flex;flex-direction:column;gap:5px;background:linear-gradient(#3b2213,#24140a);border-left:3px solid #1c0f07;z-index:50">'
                f'<div style="font:400 12px Rye,serif;color:#f0cc6a">Your hand · {{{{myCount}}}}</div>{tally}<div style="margin-top:auto;display:flex;flex-direction:column;gap:5px">{shout}{bellb}</div></div>')
    return (f'<div style="position:absolute;right:16px;bottom:16px;width:{L["dockW"]}px;box-sizing:border-box;padding:12px;border-radius:16px;display:flex;flex-direction:column;gap:9px;background:linear-gradient(#4a2c16,#2b1a0f);border:3px solid #1c0f07;box-shadow:0 14px 30px rgba(0,0,0,.55);z-index:50">'
            f'<div style="display:flex;align-items:baseline;justify-content:space-between"><span style="font:400 18px Rye,serif;color:#f0cc6a">Your hand</span><span style="font:700 12px Bitter,serif;color:#e9d5aa">{{{{myCount}}}}</span></div>'
            f'{tally}{shout}{bellb}</div>')

def chalk(L):
    return (f'<div style="position:absolute;left:16px;top:14px;width:{L["chalkW"]}px;box-sizing:border-box;padding:10px 14px;border:7px solid #5a3418;border-radius:6px;background:radial-gradient(ellipse at 40% 30%,#3b4a40,#1e2a24 75%);box-shadow:0 10px 24px rgba(0,0,0,.6),inset 0 0 26px rgba(0,0,0,.6);transform:rotate(-1deg);z-index:25;color:#efeadb">'
            f'<div style="font:400 16px Rye,serif;color:#f0cc6a;text-align:center">Today’s board</div>'
            f'<div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));column-gap:12px;margin:4px 0 6px"><sc-for list="{{{{board}}}}" as="bd" hint-placeholder-count="4"><div style="display:flex;justify-content:space-between;font:400 13px Rye,serif;border-bottom:1px dashed rgba(240,236,220,.3);padding:2px 0"><span>{{{{bd.n}}}}</span><span style="color:#f0cc6a">{{{{bd.v}}}}</span></div></sc-for></div>'
            f'<div style="font:800 10px Bitter,serif;letter-spacing:2px;color:#cfd8c8;margin-top:4px">STANDINGS</div>'
            f'<div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));column-gap:12px"><sc-for list="{{{{standings}}}}" as="sd" hint-placeholder-count="4"><div><div style="display:flex;align-items:center;gap:5px;font:700 12px Bitter,serif;padding:2px 0"><span style="{{{{sd.dot}}}}"></span><span style="flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">{{{{sd.n}}}}</span><span style="font:400 13px Rye,serif;color:#f0cc6a">{{{{sd.v}}}}</span></div><div style="height:4px;border-radius:2px;background:rgba(0,0,0,.35);margin-bottom:2px"><div style="{{{{sd.bar}}}}"></div></div></div></sc-for></div></div>')

def ticker(L):
    return (f'<div style="position:absolute;right:16px;top:14px;width:{L["chalkW"]}px;height:212px;box-sizing:border-box;padding:10px 12px;border-radius:4px;background:repeating-linear-gradient(0deg,#f6ead0 0 21px,#eadbb8 21px 22px);border:3px solid {INK};box-shadow:0 10px 24px rgba(0,0,0,.55);transform:rotate(1deg);overflow:hidden;z-index:25;color:{INK}">'
            f'<div style="font:400 15px Rye,serif;color:{RED};border-bottom:2px solid {INK};padding-bottom:3px;margin-bottom:4px">Floor ticker</div>'
            f'<sc-for list="{{{{log}}}}" as="lg" hint-placeholder-count="6"><div style="display:flex;gap:6px;font:600 11.5px/1.3 Bitter,serif;padding:2px 0"><span style="{{{{lg.dot}}}}"></span><span>{{{{lg.t}}}}</span></div></sc-for></div>')

def deal_btn(L):
    return btn('Deal the next hand', 'nextHand', 'gold', 'width:100%;margin-top:10px;font-size:17px')

def over_popup(L, paper, sc):
    ph = L['phone']
    over = (f'<sc-if value="{{{{overShow}}}}" hint-placeholder-val="{{{{false}}}}"><div style="position:absolute;inset:0;z-index:85;display:flex;align-items:center;justify-content:center;background:rgba(20,10,4,.65)">'
            f'<div style="width:460px;{paper};padding:22px;box-sizing:border-box;text-align:center;transform:scale({sc});animation:bbPop .45s ease-out">'
            f'<div style="display:flex;justify-content:center">{crest("ov" + L["id"], 130, True)}</div>'
            f'<div style="font:400 32px/1.1 Rye,serif;margin-top:6px"><span style="{{{{oWhoStyle}}}}">{{{{oWho}}}}</span> wins the exchange!</div>'
            f'<div style="font:600 14px Bitter,serif;margin:4px 0 10px">First past the target. Ring it again?</div>'
            f'<sc-for list="{{{{oRows}}}}" as="orw" hint-placeholder-count="4"><div style="display:flex;align-items:center;gap:10px;padding:6px 4px;border-top:1px dashed #b89a6a;font:700 15px Bitter,serif"><span style="font:400 20px Rye,serif;width:24px">{{{{orw.place}}}}</span><span style="{{{{orw.dot}}}}"></span>{{{{orw.n}}}}<span style="margin-left:auto">{{{{orw.v}}}}</span></div></sc-for>'
            + btn('Play again', 'again', 'gold', 'width:100%;margin-top:12px') + '<a href="Results.dc.html" style="display:block;margin-top:10px;font:800 14px Bitter,serif;color:#7a4a28">See the full results</a></div></div></sc-if>')
    return over

def av_popup(L, sc):
    row = lambda label, val: f'<label style="display:flex;flex-direction:column;gap:4px;font:700 13px Bitter,serif">{label}<select style="height:38px;border-radius:8px;border:2px solid {INK};background:#fff8e6;font:600 14px Bitter,serif;padding:0 8px"><option>{val}</option></select></label>'
    av = (f'<sc-if value="{{{{avShow}}}}" hint-placeholder-val="{{{{false}}}}"><div style="position:absolute;inset:0;z-index:90;display:flex;align-items:center;justify-content:center;background:rgba(20,10,4,.45)">'
          f'<div style="width:400px;transform:scale({sc});background:{PAPER};border:4px solid {INK};border-radius:16px;padding:18px;box-sizing:border-box;display:flex;flex-direction:column;gap:10px;color:{INK};animation:bbPop .25s ease-out">'
          f'<div style="display:flex;align-items:center;justify-content:space-between"><span style="font:400 24px Rye,serif">Audio &amp; video</span><span style="font:700 11px Bitter,serif;color:#7a4a28">LAUNCHER SETTINGS · ALL GAMES</span></div>'
          + row('Microphone', 'Built-in microphone') + row('Camera', 'FaceTime HD camera') + row('Speakers', 'System default')
          + f'<label style="display:flex;align-items:center;gap:8px;font:700 13px Bitter,serif"><input type="checkbox" checked="checked" style="width:20px;height:20px"></input>Turn my camera on when I sit down</label>'
          + f'<label style="display:flex;align-items:center;gap:8px;font:700 13px Bitter,serif"><input type="checkbox" checked="checked" style="width:20px;height:20px"></input>Noise suppression (good for shouting)</label>'
          + btn('Done', 'openAV', 'gold', 'width:100%') + '</div></div></sc-if>')
    return av

def overlays(L):
    ph = L['phone']; sc = L['modalScale']
    bx, by, bw = L['bellX'], L['bellY'], L['bellW']
    bellbill = (f'<div style="{{{{bellStyle}}}}"><svg viewBox="-100 -120 200 230" width="100%" height="100%" aria-hidden="true">{bell(0, 0, 1, "big" + L["id"])}</svg></div>'
                f'<div style="position:absolute;left:{bx - int(bw*0.45)}px;top:{by + int(bw*0.08)}px;width:{int(bw*0.9)}px;height:{int(bw*0.22)}px;border-radius:50%;background:radial-gradient(#1c0f07,transparent 70%);opacity:.7;z-index:19"></div>'
                f'<sc-if value="{{{{waves}}}}" hint-placeholder-val="{{{{false}}}}">' + ''.join(f'<div style="position:absolute;left:{bx - bw//2}px;top:{by - int(bw*0.4)}px;width:{bw}px;height:{bw}px;border-radius:50%;border:{4 if ph else 6}px solid #f0cc6a;z-index:21;pointer-events:none;animation:bbWave .9s ease-out {k*0.22:.2f}s infinite"></div>' for k in range(3)) + '</sc-if>')
    count = (f'<sc-if value="{{{{countShow}}}}" hint-placeholder-val="{{{{false}}}}"><div style="position:absolute;left:{bx - L["countW"]//2}px;top:{L["countY"]}px;width:{L["countW"]}px;z-index:45;text-align:center;padding:{8 if ph else 14}px;border:{5 if ph else 8}px solid #5a3418;border-radius:8px;background:radial-gradient(ellipse at 40% 30%,#3b4a40,#1e2a24 75%);box-shadow:0 14px 30px rgba(0,0,0,.6);animation:bbPop .3s ease-out;color:#efeadb">'
             f'<div style="font:700 {10 if ph else 14}px Bitter,serif;letter-spacing:2px">SORT YOUR HAND · MARKET OPENS IN</div><div style="font:400 {38 if ph else 72}px/1 Rye,serif;color:#f0cc6a">{{{{countN}}}}</div></div></sc-if>'
             f'<sc-if value="{{{{openShow}}}}" hint-placeholder-val="{{{{false}}}}"><div style="position:absolute;left:50%;top:{L["countY"] + (20 if ph else 50)}px;z-index:45;font:400 {24 if ph else 54}px Rye,serif;color:#fff1cf;white-space:nowrap;text-shadow:0 4px 0 {INK},0 0 30px #f0cc6a;animation:bbStamp .5s ease-out both">The market is open!</div></sc-if>')
    stamp = (f'<sc-if value="{{{{stampShow}}}}" hint-placeholder-val="{{{{false}}}}"><div style="position:absolute;left:50%;top:{L["stampY"]}px;z-index:65;text-align:center;animation:bbStamp .5s ease-out both;white-space:nowrap">'
             f'<div style="display:inline-block;padding:{6 if ph else 10}px {14 if ph else 28}px;border:{4 if ph else 6}px solid {INK};border-radius:8px;background:{RED};box-shadow:0 8px 0 {INK},0 0 60px rgba(240,204,106,.6);font:400 {24 if ph else 50}px Rye,serif;color:#fff1cf">{{{{stampText}}}}</div>'
             f'<div style="margin-top:8px;font:800 {11 if ph else 16}px Bitter,serif;color:#fff1cf;text-shadow:0 2px 4px #000">{{{{stampWho}}}}</div></div></sc-if>')
    toast = (f'<sc-if value="{{{{toastShow}}}}" hint-placeholder-val="{{{{false}}}}"><div style="position:absolute;left:50%;top:{L["toastY"]}px;transform:translateX(-50%);z-index:66;padding:{5 if ph else 8}px {10 if ph else 16}px;border-radius:999px;background:{PAPER};border:3px solid {INK};box-shadow:0 8px 18px rgba(0,0,0,.5);font:800 {10 if ph else 14}px Bitter,serif;color:{INK};white-space:nowrap;animation:bbPop .25s ease-out">{{{{toastText}}}}</div></sc-if>')
    flies = '<sc-for list="{{flies}}" as="fl" hint-placeholder-count="0"><img src="{{fl.img}}" alt="" style="{{fl.st}}"></img></sc-for>'
    paper = f'background:linear-gradient(#fbf3dd,#efdfb8);border:4px solid {INK};border-radius:16px;box-shadow:0 30px 60px rgba(0,0,0,.6);color:{INK}'
    rnd = (f'<sc-if value="{{{{roundShow}}}}" hint-placeholder-val="{{{{false}}}}"><div style="position:absolute;inset:0;z-index:80;display:flex;align-items:center;justify-content:center;background:rgba(20,10,4,.55)">'
           f'<div style="width:560px;{paper};padding:20px;box-sizing:border-box;transform:scale({sc});animation:bbPop .35s ease-out">'
           f'<div style="text-align:center;font:400 34px/1.05 Rye,serif;color:{RED}">{{{{rTitle}}}}</div>'
           f'<div style="text-align:center;font:800 15px Bitter,serif;margin-top:4px"><span style="{{{{rWhoStyle}}}}">{{{{rWho}}}}</span></div>'
           f'<div style="display:flex;justify-content:center;padding:14px 0 10px"><sc-for list="{{{{rCards}}}}" as="rc" hint-placeholder-count="9"><img src="{{{{rc.img}}}}" alt="" style="{{{{rc.st}}}}"></img></sc-for></div>'
           f'<sc-for list="{{{{rRows}}}}" as="rr" hint-placeholder-count="4"><div style="display:flex;align-items:center;gap:10px;padding:6px 2px;border-top:1px dashed #b89a6a">'
           f'<span style="{{{{rr.dot}}}}"></span><div style="flex:1;min-width:0"><div style="font:800 14px Bitter,serif">{{{{rr.n}}}}</div><div style="font:600 12px Bitter,serif;color:#7a4a28">{{{{rr.why}}}}</div><div style="height:6px;border-radius:3px;background:#e2cfa6;margin-top:3px"><div style="{{{{rr.bar}}}}"></div></div></div>'
           f'<span style="{{{{rr.dst}}}}">{{{{rr.d}}}}</span><span style="font:800 14px Bitter,serif;width:46px;text-align:right">{{{{rr.tot}}}}</span></div></sc-for>'
           f'<div style="font:600 12px Bitter,serif;color:#7a4a28;margin-top:8px;text-align:center">{{{{rNext}}}}</div>'
           + deal_btn(L) + '</div></div></sc-if>')
    over = over_popup(L, paper, sc)
    rules = [('Goal', 'Corner the market: hold all nine cards of one commodity. First player to the target score (500, or 250 for a short game) wins.'),
             ('The deal', 'One commodity per player is in play. Everyone gets nine cards; with the Bull and Bear in, two players get ten.'),
             ('Trading', 'No turns. Pick 1 to 4 cards of ONE commodity and shout the number ("Two! Two!"). Swap face down with anyone shouting the same number. You may lower your number to match a smaller shout. You never say what the cards are.'),
             ('Ring the bell', 'Got all nine? Ring the bell and call your corner to score that commodity’s value. A tenth card in your hand doesn’t matter.'),
             ('The Bull', 'Wild. Eight of a kind plus the Bull is a Bull Corner (normal value). Nine plus the Bull is a Double Bull Corner: double value.'),
             ('The Bear', 'You can’t corner while you hold it, so sneak it into a trade. Anyone caught with the Bull or the Bear when the bell rings loses 20 each. Scores can go below zero.'),
             ('Next hand', 'The player who cornered deals the next hand.')]
    help_ = (f'<sc-if value="{{{{helpShow}}}}" hint-placeholder-val="{{{{false}}}}"><div style="position:absolute;inset:0;z-index:88;display:flex;align-items:center;justify-content:center;background:rgba(20,10,4,.5)">'
             f'<div style="width:640px;transform:scale({sc});background:{PAPER};border:4px solid {INK};border-radius:16px;padding:20px;box-sizing:border-box;color:{INK};animation:bbPop .25s ease-out">'
             f'<div style="font:400 30px Rye,serif;color:{RED};margin-bottom:6px">How the exchange works</div>'
             + ''.join(f'<div style="display:flex;gap:12px;padding:6px 0;border-top:1px dashed #b89a6a"><b style="width:104px;flex:none;font:800 14px Bitter,serif">{a}</b><span style="font:500 13.5px/1.4 Bitter,serif">{b}</span></div>' for a, b in rules)
             + btn('Got it', 'toggleHelp', 'gold', 'width:100%;margin-top:10px') + '</div></div></sc-if>')
    av = av_popup(L, sc)
    return bellbill, count + stamp + toast, flies, rnd + over + help_ + av

def build(L, title):
    W, H, T = L['W'], L['H'], L['top']
    SH = H - T
    bellbill, mid, flies, modals = overlays(L)
    stage = (f'<div style="position:relative;flex:1;height:{SH}px;overflow:hidden">{room(W, SH, True, 0.6 if L["phone"] else 1.0)}'
             + plane(L) + bellbill
             + ('' if L['phone'] else chalk(L) + ticker(L))
             + seats(L) + self_cam(L) + hand(L) + dock(L) + mid + flies + modals + '</div>')
    body = (f'<div style="width:{W}px;height:{H}px;display:flex;flex-direction:column;overflow:hidden;background:#1c0f07;font-family:Bitter,serif;position:relative">'
            + topbar(L) + stage + '</div>')
    return page(title, body, js(L), W, H, PROPS)

DESK = dict(id='d', phone=False, W=1440, H=900, top=62, btnH=40, statusFs=15,
            bellX=720, bellY=410, bellW=170, plY=430, plW=1000, plH=560, persp=1400, tilt3d=54,
            cx=720, cy=310, rx=560, ry=236, a0=180, a1=360, camW=190, camH=128, bubT=30, bubB=50,
            meX=720, meY=740, cardW=118, handB=18, spread=66, handMax=640, tilt=3.5, arc=1.3, lift=34,
            selfX=16, selfB=16, selfW=214, selfH=150, dockW=300, bellBtn=86, chipFs=12, miniW=22,
            chalkW=280, logN=9, flyW=60, countW=420, countY=470, stampY=300, toastY=545, modalScale=1, rCardW=72)
PHONE = dict(id='p', phone=True, W=844, H=390, top=44, btnH=32, statusFs=11,
             bellX=342, bellY=168, bellW=78, plY=178, plW=560, plH=300, persp=900, tilt3d=52,
             cx=342, cy=124, rx=262, ry=82, a0=180, a1=360, camW=104, camH=64, bubT=14, bubB=28,
             meX=346, meY=300, cardW=60, handB=4, spread=34, handMax=340, tilt=3.5, arc=0.8, lift=16,
             selfX=6, selfB=6, selfW=108, selfH=62, dockW=160, bellBtn=52, chipFs=9, miniW=12,
             chalkW=0, logN=0, flyW=32, countW=240, countY=70, stampY=120, toastY=210, modalScale=0.6, rCardW=60)

if __name__ == '__main__':
    out = _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), 'out') + '/'
    _os.makedirs(out, exist_ok=True)
    open(out + 'Game.dc.html', 'w').write(build(DESK, 'Bushel & Bell, game table (desktop)'))
    open(out + 'GamePhone.dc.html', 'w').write(build(PHONE, 'Bushel & Bell, game table (phone)'))
    import os
    for f in ('Game.dc.html', 'GamePhone.dc.html'): print(f, os.path.getsize(out + f))
