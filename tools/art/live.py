"""Builds packages/client/src/tpl.ts: the game table markup (desktop 1440x900 and phone 844x390) from the same
generators as the design mockup (game.py), with live camera slots, real seat names and the real end-of-game card.

Run:  python3 tools/art/live.py
"""
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
os.environ['IMG_BASE'] = './art/'  # card art served by the client from public/art
import game  # noqa: E402
from common import IMG, KEYF, INK, RED, MIC_X, CAM_X, ic, btn, crest  # noqa: E402

SIL = ('<svg viewBox="0 0 100 80" width="100%" height="100%" preserveAspectRatio="xMidYMid slice" aria-hidden="true" style="display:block">'
       '<rect width="100" height="80" fill="#3b2213"></rect><circle cx="50" cy="34" r="15" fill="#6b4a2c"></circle>'
       '<path d="M18 80 Q20 56 50 54 Q80 56 82 80 Z" fill="#6b4a2c"></path></svg>')


def cam_tile(L, you=False):
    """An oval brass camera frame. The player's <video> is moved into the data-cam box by the client."""
    ph = L['phone']
    vh = L['camH']
    k = 'me' if you else 'st'
    fs = 10 if ph else 13
    bars = ''.join(f'<i style="display:block;width:3px;height:11px;background:#eaffdf;border-radius:2px;animation:bbTalk .{4 + n}s ease-in-out infinite"></i>' for n in range(3))
    return (f'<div style="position:relative;width:100%;height:{vh}px;border-radius:50% / 44%;overflow:hidden;border:3px solid #e2b04a;box-sizing:border-box;background:#2b1a0f">'
            f'<div style="position:absolute;inset:0">{SIL}</div>'
            f'<div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font:400 {15 if ph else 24}px Rye,serif;color:#f3e6c4;text-shadow:0 2px 0 #1c0f07">{{{{{k}.init}}}}</div>'
            f'<div class="camslot" data-cam="{{{{{k}.seat}}}}" data-keep="1"></div>'
            f'<sc-if value="{{{{{k}.camOff}}}}" hint-placeholder-val="{{{{false}}}}"><div style="position:absolute;inset:0;background:rgba(43,26,15,.84);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;color:#e9d5aa;font:700 {fs}px Bitter,serif">{ic(CAM_X, 16 if ph else 22)}Camera off</div></sc-if>'
            f'<div style="position:absolute;inset:0;border-radius:50% / 44%;box-shadow:inset 0 0 22px rgba(40,20,5,.75);pointer-events:none"></div>'
            f'<sc-if value="{{{{{k}.muted}}}}" hint-placeholder-val="{{{{false}}}}"><span style="position:absolute;right:15%;top:7%;width:22px;height:22px;border-radius:50%;background:#7c1f16;color:#fff;display:flex;align-items:center;justify-content:center;border:2px solid #fff4d8">{ic(MIC_X, 13)}</span></sc-if>'
            f'<sc-if value="{{{{{k}.talk}}}}" hint-placeholder-val="{{{{false}}}}"><span style="position:absolute;right:15%;top:7%;height:20px;padding:0 6px;border-radius:10px;background:#2f6b25;display:flex;align-items:center;gap:2px;border:2px solid #fff4d8">{bars}</span></sc-if>'
            f'<sc-if value="{{{{{k}.tagShow}}}}" hint-placeholder-val="{{{{false}}}}"><span style="position:absolute;left:50%;bottom:4px;transform:translateX(-50%);padding:1px 7px;border-radius:8px;background:#2b1a0f;color:#f0cc6a;font:800 {fs - 3}px Bitter,serif;white-space:nowrap">{{{{{k}.tag}}}}</span></sc-if>'
            f'</div>')


def self_cam(L):
    ph = L['phone']
    fs = 10 if ph else 13
    return (f'<div style="position:absolute;left:{L["selfX"]}px;bottom:{L["selfB"]}px;width:{L["selfW"]}px;z-index:30;animation:bbRise .5s ease-out both">'
            f'<div style="{{{{me.frame}}}}">'
            + cam_tile(dict(L, camH=L['selfH']), True)
            + f'<div style="display:flex;align-items:center;gap:5px;margin-top:{2 if ph else 4}px;font:800 {fs}px Bitter,serif;color:#fff1cf;white-space:nowrap;overflow:hidden"><span style="{{{{me.dot}}}}"></span><span style="overflow:hidden;text-overflow:ellipsis">{{{{me.name}}}}</span><span style="margin-left:auto;color:#f0cc6a">{{{{myScore}}}}</span></div></div></div>')


def deal_btn(L):
    ph = L['phone']
    return (f'<sc-if value="{{{{canDeal}}}}" hint-placeholder-val="{{{{true}}}}">'
            + btn('{{dealLabel}}', 'nextHand', 'gold', 'width:100%;margin-top:10px;font-size:17px') + '</sc-if>'
            f'<sc-if value="{{{{cantDeal}}}}" hint-placeholder-val="{{{{false}}}}"><div style="margin-top:10px;text-align:center;font:800 {13 if ph else 14}px Bitter,serif;color:#7a4a28">{{{{dealWait}}}}</div></sc-if>'
            + '<div style="display:flex;justify-content:center;margin-top:8px">' + btn('See the table', 'hideRound', 'plain', 'min-height:34px;font-size:13px') + '</div>')


def over_popup(L, paper, sc):
    return (f'<sc-if value="{{{{overShow}}}}" hint-placeholder-val="{{{{false}}}}"><div style="position:absolute;inset:0;z-index:85;display:flex;align-items:center;justify-content:center;background:rgba(20,10,4,.65)">'
            f'<div style="width:470px;{paper};padding:22px;box-sizing:border-box;text-align:center;transform:scale({sc});animation:bbPop .45s ease-out">'
            f'<div style="display:flex;justify-content:center">{crest("ov" + L["id"], 120, True)}</div>'
            f'<div style="font:400 30px/1.1 Rye,serif;margin-top:6px"><span style="{{{{oWhoStyle}}}}">{{{{oWho}}}}</span></div>'
            f'<div style="font:600 14px Bitter,serif;margin:4px 0 10px">{{{{oReason}}}}</div>'
            f'<sc-for list="{{{{oRows}}}}" as="orw" hint-placeholder-count="4"><div style="display:flex;align-items:center;gap:10px;padding:6px 4px;border-top:1px dashed #b89a6a;font:700 15px Bitter,serif"><span style="font:400 20px Rye,serif;width:24px">{{{{orw.place}}}}</span><span style="{{{{orw.dot}}}}"></span>{{{{orw.n}}}}<span style="margin-left:auto">{{{{orw.v}}}}</span><span style="{{{{orw.dstyle}}}}">{{{{orw.delta}}}}</span></div></sc-for>'
            f'<div style="font:600 12px Bitter,serif;margin-top:8px;color:#7a4a28">{{{{overNote}}}}</div>'
            f'<div style="display:flex;gap:8px;margin-top:12px">'
            f'<sc-if value="{{{{isHost}}}}" hint-placeholder-val="{{{{true}}}}">{btn("Play again", "again", "gold", "flex:1")}</sc-if>'
            f'{btn("Lobby", "toLobby", "plain", "flex:1")}{btn("See the table", "closeOver", "plain", "flex:1")}</div></div></div></sc-if>')


game.cam_tile = cam_tile
game.self_cam = self_cam
game.deal_btn = deal_btn
game.over_popup = over_popup
game.av_popup = lambda *a, **k: ''  # the gear opens the launcher's own Audio & video settings
game.js = lambda L: ''


def body_of(html):
    return html.split('</helmet>', 1)[1].split('</x-dc>', 1)[0].strip()


def build(L, title):
    return body_of(game.build(L, title)).replace('href="Main.dc.html"', 'href="#lobby"').replace('href="Results.dc.html"', 'href="#ranks"')


desk = build(game.DESK, 'desktop')
phone = build(game.PHONE, 'phone')
geom = {'desktop': game.DESK, 'phone': game.PHONE}
out = ('// Generated by tools/art/live.py from the same markup as the design mockup. Do not edit by hand.\n'
       '/* eslint-disable */\n'
       f'export const KEYF = {json.dumps(KEYF)};\n'
       f'export const IMG: Record<string, string> = {json.dumps(IMG)};\n'
       f'export const GEOM = {json.dumps(geom)} as const;\n'
       f'export const DESKTOP = {json.dumps(desk)};\n'
       f'export const PHONE = {json.dumps(phone)};\n')
dest = os.path.join(HERE, '..', '..', 'packages', 'client', 'src', 'tpl.ts')
open(dest, 'w').write(out)
print('wrote', os.path.relpath(dest), len(out) // 1024, 'KB')
