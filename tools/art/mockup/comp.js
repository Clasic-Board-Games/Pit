class Component extends DCLogic {
  constructor(p) {
    super(p);
    /*ENGINE*/
    this.BB = BB; this.L = /*L*/; this.IMG = /*IMG*/;
    this.timers = []; this.flies = []; for (var i = 0; i < 90; i++) this.flies.push(null);
    this.state = { tick: 0, mic: true, cam: true, av: false, help: false, sel: [], modal: null };
    this.newGame();
  }
  newGame() {
    var BB = this.BB, pr = this.props;
    var n = Math.max(3, Math.min(6, parseInt(pr.players || 4, 10) || 4));
    var deck = (pr.deck || 'Modern 8') === 'Classic 1904' ? 'classic' : 'modern';
    var names = ['Cade', 'June', 'Walt', 'Rosie', 'Hank', 'Mae'].slice(0, n);
    this.s = BB.create(names, names.map(function (x, i) { return i > 0; }), { deck: deck, target: parseInt(pr.target || '500', 10) || 500, bullBear: pr.bullBear !== false });
    this.pace = { Calm: 0.42, Lively: 0.6, Frantic: 0.85 }[pr.botPace || 'Calm'] || 0.42;
    this.ringAt = 0; this.toast = null; this.openAt = 0;
  }
  later(ms, fn) { this.timers.push(setTimeout(fn, ms)); }
  componentDidMount() {
    var self = this;
    this.iv = setInterval(function () { self.loop(); }, 110);
    this.later(700, function () { self.dealHand(); });
  }
  componentWillUnmount() { this.timers.forEach(clearTimeout); clearInterval(this.iv); }
  seatXY(i) {
    // screen position of seat i (0 = you, at the hand)
    var L = this.L, n = this.s.N;
    if (i === 0) return { x: L.meX, y: L.meY };
    var others = n - 1, a0 = L.a0, a1 = L.a1;
    var a = others === 1 ? 270 : a0 + (a1 - a0) * (i - 1) / (others - 1);
    var r = a * Math.PI / 180;
    return { x: L.cx + L.rx * Math.cos(r), y: L.cy + L.ry * Math.sin(r), a: a };
  }
  fly(from, to, delay, img) {
    var now = Date.now();
    for (var k = 0; k < this.flies.length; k++) if (!this.flies[k] || now > this.flies[k].end) {
      this.flies[k] = { x0: from.x, y0: from.y, x1: to.x, y1: to.y, t0: now + delay, end: now + delay + 900, img: img || this.IMG.back, rot: (Math.random() * 40 - 20) };
      return;
    }
  }
  dealHand() {
    var BB = this.BB, s = this.s, self = this;
    if (s.phase === 'over') return;
    s.events = [];
    var order = BB.deal(s);
    this.dealtAt = Date.now();
    var c = { x: this.L.bellX, y: this.L.bellY };
    order.forEach(function (who, k) { if (k < 80) self.fly(c, self.seatXY(who), k * 22); });
    s.events = [];
    this.openAt = Date.now() + 3600;
    s.players.forEach(function (p) { p.next = self.openAt + 300 + Math.random() * 900; });
    this.setState({ sel: [], modal: null });
  }
  loop() {
    var BB = this.BB, s = this.s, now = Date.now(), self = this;
    if (s.phase === 'open' && now >= this.openAt && !this.state.modal) BB.step(s, now, this.pace);
    var evs = s.events; s.events = [];
    evs.forEach(function (e) {
      if (e.type === 'shout') s.players[e.who].saidAt = now;
      if (e.type === 'trade') {
        var A = self.seatXY(e.a), B = self.seatXY(e.b);
        for (var k = 0; k < e.n; k++) { self.fly(A, B, k * 70); self.fly(B, A, k * 70 + 35); }
        s.players[e.a].saidAt = now; s.players[e.b].saidAt = now; s.players[e.a].doneAt = now; s.players[e.b].doneAt = now;
        if (e.a === 0 || e.b === 0) {
          var other = s.players[e.a === 0 ? e.b : e.a];
          var got = s.players[0].hand.filter(function (c) { return c.fresh === s.uid; });
          var names = {}; got.forEach(function (c) { var nm = c.c === 'bull' ? 'Bull' : c.c === 'bear' ? 'Bear' : BB.BYK[c.c].n; names[nm] = (names[nm] || 0) + 1; });
          var txt = Object.keys(names).map(function (k) { return names[k] + ' ' + k; }).join(' + ');
          self.toast = { text: 'Swapped with ' + other.name + ': you got ' + txt, until: now + 2600 };
          self.freshAt = now;
          self.setState({ sel: [] });
        }
      }
      if (e.type === 'ring') {
        self.ringAt = now; self.ringWho = e.who;
        self.later(1900, function () { self.setState({ modal: 'round' }); });
      }
    });
    this.setState({ tick: this.state.tick + 1 });
  }
  tapCard(id) {
    var BB = this.BB, s = this.s, me = s.players[0];
    if (s.phase !== 'open') return;
    if (me.offer) BB.withdraw(s, 0);
    var card = BB.byIds(me, [id])[0]; if (!card) return;
    var sel = this.state.sel.filter(function (x) { return BB.byIds(me, [x]).length; });
    var selCards = BB.byIds(me, sel);
    var kind = null; selCards.forEach(function (c) { if (c.c !== 'bull' && c.c !== 'bear') kind = c.c; });
    var wild = card.c === 'bull' || card.c === 'bear';
    if (sel.indexOf(id) >= 0) sel = sel.filter(function (x) { return x !== id; });
    else if (!wild && kind && kind !== card.c) sel = [id].concat(selCards.filter(function (c) { return c.c === 'bull' || c.c === 'bear'; }).map(function (c) { return c.id; })).slice(0, 4);
    else if (sel.length < 4) sel.push(id);
    this.setState({ sel: sel });
  }
  pickKind(k) {
    var BB = this.BB, s = this.s, me = s.players[0];
    if (s.phase !== 'open') return;
    if (me.offer) BB.withdraw(s, 0);
    this.setState({ sel: me.hand.filter(function (c) { return c.c === k; }).slice(0, 4).map(function (c) { return c.id; }) });
  }
  renderVals() {
    var BB = this.BB, s = this.s, st = this.state, L = this.L, IMG = this.IMG, self = this, now = Date.now();
    var me = s.players[0], V = {};
    var counting = s.phase === 'open' && now < this.openAt;
    var open = s.phase === 'open' && !counting && !st.modal;
    // ---- top bar
    V.handLabel = 'Hand ' + Math.max(1, s.round);
    V.deckLabel = (s.deck === 'classic' ? 'Classic 1904 deck' : 'Modern deck') + (s.bullBear ? ' + Bull & Bear' : '') + ' · first to ' + s.target;
    var ringing = this.ringAt && now - this.ringAt < 1900;
    V.status = s.phase === 'idle' ? 'Shuffling…' : counting ? 'Sort your hand… market opens in ' + Math.ceil((this.openAt - now) / 1000) : open ? 'The market is open! Shout and swap' : s.last ? s.players[s.last.who].name + ': ' + s.last.title : '';
    V.statusStyle = 'display:flex;align-items:center;gap:8px;padding:6px 16px;border-radius:999px;white-space:nowrap;font:800 ' + L.statusFs + 'px Bitter,serif;border:2px solid ' + (open ? '#7fc06a' : '#e2b04a') + ';background:' + (open ? '#24361f' : '#2b1a0f') + ';color:#fff1cf';
    V.statusDot = 'width:10px;height:10px;border-radius:50%;background:' + (open ? '#7fd35a' : '#f0cc6a') + ';' + (open ? 'animation:bbPulse 1s ease-in-out infinite' : '');
    var avBtn = function (on) { return 'display:flex;align-items:center;gap:6px;height:' + L.btnH + 'px;padding:0 ' + (L.phone ? 9 : 12) + 'px;border-radius:10px;cursor:pointer;font:800 13px Bitter,serif;' + (on ? 'background:#2f6b25;border:2px solid #7fc06a;color:#eaffdf' : 'background:#7c1f16;border:2px solid #e46a5a;color:#ffe2dc'); };
    V.micStyle = avBtn(st.mic); V.camStyle = avBtn(st.cam);
    V.micOn = st.mic; V.micOff = !st.mic; V.camOn = st.cam; V.camOff = !st.cam;
    V.micLabel = st.mic ? 'Mic on' : 'Mic off'; V.camLabel = st.cam ? 'Camera on' : 'Camera off';
    V.toggleMic = function () { self.setState({ mic: !self.state.mic }); };
    V.toggleCam = function () { self.setState({ cam: !self.state.cam }); };
    V.openAV = function () { self.setState({ av: !self.state.av }); }; V.avShow = st.av;
    V.toggleHelp = function () { self.setState({ help: !self.state.help }); }; V.helpShow = st.help;
    // ---- chalkboard
    V.board = s.coms.map(function (k) { var c = BB.BYK[k]; return { n: c.n, v: c.v }; });
    V.standings = s.players.map(function (p, i) { return { n: p.name + (i === 0 ? ' (you)' : ''), v: p.score, dot: 'width:10px;height:10px;border-radius:50%;flex:none;background:' + p.color, bar: 'height:4px;border-radius:2px;background:' + p.color + ';width:' + Math.max(2, Math.min(100, p.score / s.target * 100)) + '%' }; });
    V.log = s.log.slice(0, L.logN).map(function (l) { return { t: l.t, dot: 'width:8px;height:8px;border-radius:50%;flex:none;margin-top:4px;background:' + (l.who >= 0 ? s.players[l.who].color : '#8a6a44') }; });
    // ---- seats (bots)
    var myN = me.offer ? me.offer.n : 0;
    var sel = st.sel.filter(function (x) { return BB.byIds(me, [x]).length; });
    var selCards = BB.byIds(me, sel), selOk = sel.length > 0 && BB.validOffer(selCards);
    V.seats = [];
    for (var i = 1; i < s.N; i++) (function (i) {
      var p = s.players[i], xy = self.seatXY(i), talk = p.saidAt && now - p.saidAt < 1300;
      var x = Math.round(xy.x - L.camW / 2), y = Math.round(xy.y - L.camH / 2);
      var off = p.offer, done = p.doneAt && now - p.doneAt < 1000 && !off;
      var canTake = open && off && ((myN && myN >= off.n) || (!myN && selOk && sel.length >= off.n));
      var seat = {
        box: 'position:absolute;left:' + x + 'px;top:' + y + 'px;width:' + L.camW + 'px;z-index:30;animation:bbRise .5s ease-out both',
        frame: 'padding:' + (L.phone ? 3 : 6) + 'px;border-radius:14px;background:linear-gradient(#6b4325,#3b2213);border:3px solid ' + (s.winner === i && s.phase !== 'open' ? '#f0cc6a' : '#1c0f07') + ';box-shadow:0 10px 24px rgba(0,0,0,.55)' + (talk ? ',0 0 0 3px ' + p.color : ''),
        name: p.name, score: p.score + ' pts', count: p.hand.length + ' cards',
        dot: 'width:9px;height:9px;border-radius:50%;flex:none;background:' + p.color,
        talk: !!talk,
        hasOffer: !!off && open, offerWord: off ? ['', 'One!', 'Two! Two!', 'Three! Three!', 'Four! Four!'][off.n] : '',
        backs: off ? [0, 1, 2, 3].slice(0, off.n).map(function (k) { return { st: 'width:' + L.miniW + 'px;height:' + Math.round(L.miniW * 1.5) + 'px;margin-left:' + (k ? -L.miniW * 0.55 : 0) + 'px;transform:rotate(' + ((k - (off.n - 1) / 2) * 9) + 'deg);border-radius:4px;box-shadow:0 2px 4px rgba(0,0,0,.5)', img: IMG.back }; }) : [],
        bubble: 'position:absolute;' + (xy.a < 215 ? 'left:' + (L.camW + 8) + 'px;top:' + L.bubT + 'px;' : xy.a > 325 ? 'left:' + (-L.camW - 8) + 'px;top:' + L.bubT + 'px;' : 'left:0;top:' + (L.camH + L.bubB) + 'px;') + 'width:' + L.camW + 'px;box-sizing:border-box;padding:' + (L.phone ? '4px 6px' : '8px 10px') + ';border-radius:12px;background:#fbf3dd;border:3px solid #2b1a0f;box-shadow:0 8px 16px rgba(0,0,0,.45);animation:bbPop .25s ease-out both;z-index:35',
        canTake: !!canTake, cantTake: !!off && open && !canTake,
        takeLabel: 'Swap ' + (off ? off.n : ''),
        takeHint: off ? (myN && myN < off.n ? 'Your offer is smaller' : 'Pick ' + off.n + (off.n > 1 ? ' cards' : ' card')) : '',
        take: function () {
          if (!self.s.players[i].offer) return;
          var need = self.s.players[i].offer.n;
          if (!me.offer) { if (!selOk || sel.length < need) return; BB.offer(self.s, 0, sel.slice(0, need)); }
          if (me.offer && me.offer.n >= need) BB.trade(self.s, 0, i);
        },
        done: !!done
      };
      for (var f = 0; f < 6; f++) seat['f' + f] = (i % 6) === f;
      V.seats.push(seat);
    })(i);
    // table piles in front of each bot
    V.piles = [];
    for (var j = 1; j < s.N; j++) {
      var a = this.seatXY(j).a * Math.PI / 180, px = L.plW / 2 + Math.cos(a) * L.plW * 0.34, py = L.plH / 2 + Math.sin(a) * L.plH * 0.32;
      V.piles.push({ st: 'position:absolute;left:' + Math.round(px - 30) + 'px;top:' + Math.round(py - 45) + 'px;width:60px;height:90px;transform:rotate(' + Math.round(this.seatXY(j).a + 90) + 'deg)', img: IMG.back, n: s.players[j].hand.length });
    }
    // ---- my hand
    var hand = me.hand, n = hand.length, mid = (n - 1) / 2, sp = Math.min(L.spread, L.handMax / Math.max(1, n));
    var offerIds = me.offer ? me.offer.ids : [];
    V.hand = hand.map(function (c, k) {
      var picked = sel.indexOf(c.id) >= 0 || offerIds.indexOf(c.id) >= 0, d = k - mid;
      var lift = picked ? -L.lift : 0, fresh = c.fresh === s.uid && self.freshAt && now - self.freshAt < 1400;
      var dealt = self.dealtAt && now - self.dealtAt < 2600;
      return {
        st: 'position:absolute;left:' + Math.round(L.meX + d * sp - L.cardW / 2) + 'px;bottom:' + Math.round(L.handB - Math.abs(d) * Math.abs(d) * L.arc) + 'px;width:' + L.cardW + 'px;height:' + Math.round(L.cardW * 1.5) + 'px;padding:0;border:0;background:none;cursor:pointer;transform-origin:50% 120%;transition:transform .18s ease-out;transform:rotate(' + (d * L.tilt).toFixed(1) + 'deg) translateY(' + lift + 'px);z-index:' + (40 + k) +
          (fresh ? ';animation:bbFlip .6s ease-out both' : dealt ? ';animation:bbDeal .45s ease-out ' + (0.9 + k * 0.08).toFixed(2) + 's both' : ''),
        img: c.c === 'bull' ? IMG.bull : c.c === 'bear' ? IMG.bear : IMG[c.c],
        alt: c.c === 'bull' ? 'Bull' : c.c === 'bear' ? 'Bear' : BB.BYK[c.c].n,
        glow: 'position:absolute;inset:-4px;border-radius:14px;pointer-events:none;' + (offerIds.indexOf(c.id) >= 0 ? 'box-shadow:0 0 0 4px #f0cc6a,0 0 24px #f0cc6a;animation:bbPulse 1s ease-in-out infinite' : picked ? 'box-shadow:0 0 0 4px #fff1cf,0 0 18px rgba(255,241,207,.7)' : 'box-shadow:0 8px 14px rgba(0,0,0,.45)'),
        tap: function () { self.tapCard(c.id); }
      };
    });
    // tally chips
    var cnt = BB.counts(hand);
    V.tally = Object.keys(cnt).sort(function (a, b) { return cnt[b] - cnt[a]; }).map(function (k) {
      var wild = k === 'bull' || k === 'bear', col = wild ? (k === 'bull' ? '#b5321f' : '#3e4a52') : BB.BYK[k].c;
      return { pick: function () { self.pickKind(k); }, t: (wild ? (k === 'bull' ? 'Bull' : 'Bear') : BB.BYK[k].n) + ' ×' + cnt[k], st: 'display:flex;align-items:center;gap:5px;padding:3px 8px;cursor:pointer;border-radius:999px;background:#fbf3dd;border:2px solid #2b1a0f;font:800 ' + L.chipFs + 'px Bitter,serif;color:#2b1a0f;white-space:nowrap', sw: 'width:10px;height:10px;border-radius:3px;border:1.5px solid #2b1a0f;background:' + col };
    });
    // ---- actions
    var cn = BB.corner(me), blocked = BB.bearBlocks(me);
    V.canShout = open && !me.offer && selOk; V.cantShout = !V.canShout && !me.offer;
    V.shoutLabel = selOk ? 'Shout “' + ['', 'One!', 'Two!', 'Three!', 'Four!'][sel.length] + '”' : 'Shout';
    V.shoutHint = !open ? (counting ? 'Wait for the bell…' : 'Hand is over') : sel.length ? (selOk ? '' : 'One commodity per offer (Bull/Bear can ride along)') : 'Tap cards (or a chip) to offer 1 to 4 of one kind';
    V.shout = function () { if (V.canShout) BB.offer(s, 0, sel); self.setState({ tick: st.tick + 1 }); };
    V.hasOffer = !!me.offer && open; V.myWord = me.offer ? ['', 'One!', 'Two! Two!', 'Three! Three!', 'Four! Four!'][me.offer.n] : '';
    V.takeBack = function () { BB.withdraw(s, 0); self.setState({ sel: [] }); };
    V.canRing = open && !!cn; V.cantRing = !V.canRing;
    V.ringHint = blocked ? 'The Bear blocks your corner. Trade it away!' : cn ? (cn.kind === 'double' ? 'Double Bull Corner!' : cn.kind === 'bull' ? 'Bull Corner!' : 'Corner on ' + BB.BYK[cn.k].n + '!') : 'Need 9 of a kind (or 8 + Bull)';
    V.ring = function () { if (BB.corner(me) && s.phase === 'open') BB.ring(s, 0); };
    V.bellBtn = 'width:' + L.bellBtn + 'px;height:' + L.bellBtn + 'px;border-radius:50%;cursor:pointer;display:flex;align-items:center;justify-content:center;border:4px solid #2b1a0f;' + (V.canRing ? 'background:radial-gradient(circle at 40% 30%,#fff1c2,#e2b04a 45%,#8a5a12);box-shadow:0 0 0 6px rgba(240,204,106,.4),0 0 30px #f0cc6a;animation:bbPulse .8s ease-in-out infinite' : 'background:radial-gradient(circle at 40% 30%,#8a7a5a,#4a3a24);opacity:.7;cursor:not-allowed');
    V.myScore = me.score + ' pts'; V.myCount = n + ' cards';
    V.meTalk = st.mic && me.saidAt && now - me.saidAt < 1300;
    // ---- bell + stamp + countdown
    V.bellStyle = 'position:absolute;left:' + (L.bellX - L.bellW / 2) + 'px;top:' + (L.bellY - L.bellW * 0.75) + 'px;width:' + L.bellW + 'px;height:' + L.bellW + 'px;z-index:20;transform-origin:50% 10%;filter:drop-shadow(0 18px 14px rgba(0,0,0,.6));' + (ringing || (counting && this.openAt - now < 500) || (!counting && this.openAt && now - this.openAt < 700) ? 'animation:bbRing .14s ease-in-out infinite alternate' : 'animation:bbBob 4s ease-in-out infinite');
    V.waves = ringing || (!counting && this.openAt && now - this.openAt < 900);
    V.stampShow = !!(ringing && s.last);
    V.stampText = s.last ? s.last.title : ''; V.stampWho = s.last ? s.players[s.last.who].name + ' rings the bell' : '';
    V.countShow = counting; V.countN = Math.max(1, Math.ceil((this.openAt - now) / 1000));
    V.openShow = !counting && s.phase === 'open' && this.openAt && now - this.openAt < 1300;
    // ---- flies
    V.flies = this.flies.map(function (f) {
      if (!f || now > f.end || now < f.t0 - 40) return { st: 'display:none', img: IMG.back };
      var go = now >= f.t0;
      return { st: 'position:absolute;left:0;top:0;width:' + L.flyW + 'px;height:' + Math.round(L.flyW * 1.5) + 'px;z-index:60;pointer-events:none;border-radius:6px;box-shadow:0 6px 12px rgba(0,0,0,.5);transition:transform .62s cubic-bezier(.3,.1,.3,1);transform:translate(' + Math.round((go ? f.x1 : f.x0) - L.flyW / 2) + 'px,' + Math.round((go ? f.y1 : f.y0) - L.flyW * 0.75) + 'px) rotate(' + (go ? f.rot + 360 : 0) + 'deg)', img: f.img };
    });
    // ---- toast
    V.toastShow = !!(this.toast && now < this.toast.until); V.toastText = this.toast ? this.toast.text : '';
    // ---- round modal
    var last = s.last;
    V.roundShow = st.modal === 'round' && !!last && s.phase !== 'over';
    V.overShow = (st.modal === 'round' || st.modal === 'over') && s.phase === 'over';
    if (last) {
      var w = s.players[last.who];
      V.rTitle = last.title; V.rWho = w.name + (last.who === 0 ? ' (you)' : '') + ' cornered the market';
      V.rWhoStyle = 'color:' + w.color;
      var shown = w.hand.filter(function (c) { return c.c === last.corner.k || c.c === 'bull'; }).slice(0, 10);
      V.rCards = shown.map(function (c, k) { return { img: c.c === 'bull' ? IMG.bull : IMG[c.c], st: 'width:' + L.rCardW + 'px;margin-left:' + (k ? -Math.round(L.rCardW * 0.62) : 0) + 'px;transform:rotate(' + ((k - (shown.length - 1) / 2) * 4) + 'deg) translateY(' + Math.round(Math.abs(k - (shown.length - 1) / 2) * 3) + 'px);border-radius:8px;transform-origin:50% 100%;box-shadow:0 6px 12px rgba(0,0,0,.4);animation:bbDeal .4s ease-out ' + (k * 0.06).toFixed(2) + 's both' }; });
      V.rRows = last.deltas.map(function (d) {
        var p = s.players[d.who];
        return { n: p.name + (d.who === 0 ? ' (you)' : ''), why: d.lines.length ? d.lines.join(' · ') : 'No penalty', d: (d.total > 0 ? '+' : '') + d.total, tot: p.score,
          dot: 'width:12px;height:12px;border-radius:50%;flex:none;background:' + p.color,
          dst: 'font:400 20px Rye,serif;width:56px;text-align:right;color:' + (d.total > 0 ? '#2f6b25' : d.total < 0 ? '#9e2b1f' : '#7a4a28'),
          bar: 'height:6px;border-radius:3px;background:' + p.color + ';width:' + Math.max(1, Math.min(100, p.score / s.target * 100)) + '%' };
      });
      V.rNext = s.players[s.dealer].name + ' deals the next hand';
    }
    V.nextHand = function () { self.dealHand(); };
    if (s.phase === 'over') {
      var champ = s.players[s.champ];
      V.oWho = champ.name + (s.champ === 0 ? ' (you)' : ''); V.oWhoStyle = 'color:' + champ.color;
      V.oRows = s.players.map(function (p, i) { return { n: p.name, v: p.score, i: i }; }).sort(function (a, b) { return b.v - a.v; }).map(function (r, k) { return { place: k + 1, n: r.n, v: r.v + ' pts', dot: 'width:12px;height:12px;border-radius:50%;background:' + s.players[r.i].color }; });
    }
    V.again = function () { self.newGame(); self.setState({ modal: null, sel: [] }); self.later(500, function () { self.dealHand(); }); };
    return V;
  }
}
