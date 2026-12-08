// Bushel & Bell rules engine (Pit-style). Plain ES5 so it can live inside a DC component.
var BB = (function () {
  var COMS = [
    { k: 'wheat', n: 'Wheat', v: 100, c: '#d9a63a', d: '#8a5a12' },
    { k: 'barley', n: 'Barley', v: 85, c: '#c9b06a', d: '#6e5a24' },
    { k: 'coffee', n: 'Coffee', v: 80, c: '#7a4a2a', d: '#3b2213' },
    { k: 'corn', n: 'Corn', v: 75, c: '#e8c23a', d: '#7a5e10' },
    { k: 'sugar', n: 'Sugar', v: 65, c: '#e9e2d0', d: '#6b6250' },
    { k: 'oats', n: 'Oats', v: 60, c: '#b89a5e', d: '#5e4a22' },
    { k: 'soy', n: 'Soybeans', v: 55, c: '#8fa24a', d: '#435218' },
    { k: 'orange', n: 'Oranges', v: 50, c: '#e8812a', d: '#7a3a0a' },
    { k: 'rye', n: 'Rye', v: 70, c: '#a4643a', d: '#4e2a12' },
    { k: 'hay', n: 'Hay', v: 50, c: '#b9c46a', d: '#55601e' },
    { k: 'flax', n: 'Flax', v: 40, c: '#6d8fc9', d: '#26406e' }
  ];
  var DECKS = { modern: ['wheat', 'barley', 'coffee', 'corn', 'sugar', 'oats', 'soy', 'orange'], classic: ['wheat', 'barley', 'corn', 'rye', 'oats', 'hay', 'flax'] };
  var BYK = {}; COMS.forEach(function (c) { BYK[c.k] = c; });
  var COLORS = ['#c0392b', '#2e6fb5', '#3f8a3a', '#d99a1e', '#7d4fa3', '#1f8a8a'];
  function rnd(n) { return Math.floor(Math.random() * n); }
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = rnd(i + 1), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

  function create(names, bots, opts) {
    opts = opts || {};
    var n = names.length;
    var deckKind = opts.deck === 'classic' ? 'classic' : 'modern';
    var bb = opts.bullBear == null ? deckKind === 'modern' : !!opts.bullBear;
    var pool = DECKS[deckKind].map(function (k) { return BYK[k]; });
    var s = { N: n, target: opts.target || 500, bullBear: bb, deck: deckKind, round: 0, dealer: n - 1,
      players: names.map(function (nm, i) { return { name: nm, color: COLORS[i % COLORS.length], bot: !!bots[i], hand: [], score: 0, offer: null, next: 0, goal: null, said: '' }; }),
      coms: shuffle(pool).slice(0, n).sort(function (a, b) { return b.v - a.v; }).map(function (c) { return c.k; }),
      phase: 'idle', log: [], events: [], last: null, winner: -1, uid: 0, trades: 0 };
    return s;
  }
  function log(s, t, who) { s.log.unshift({ t: t, who: who == null ? -1 : who }); if (s.log.length > 40) s.log.length = 40; }

  function deal(s) {
    var deck = [];
    s.coms.forEach(function (k) { for (var i = 0; i < 9; i++) deck.push({ id: ++s.uid, c: k }); });
    if (s.bullBear) { deck.push({ id: ++s.uid, c: 'bull' }); deck.push({ id: ++s.uid, c: 'bear' }); }
    shuffle(deck);
    s.players.forEach(function (p) { p.hand = []; p.offer = null; p.said = ''; p.goal = null; });
    var i = (s.dealer + 1) % s.N; var order = [];
    while (deck.length) { var card = deck.pop(); s.players[i].hand.push(card); order.push(i); i = (i + 1) % s.N; }
    s.round++; s.phase = 'open'; s.last = null; s.winner = -1; s.trades = 0;
    s.players.forEach(sortHand);
    log(s, s.players[s.dealer].name + ' deals hand ' + s.round + '. The market is open!', s.dealer);
    s.events.push({ type: 'deal', order: order });
    return order;
  }
  function rank(k) { return k === 'bull' ? 98 : k === 'bear' ? 99 : 100 - (BYK[k] ? BYK[k].v : 0); }
  function sortHand(p) {
    var cnt = counts(p.hand);
    p.hand.sort(function (a, b) {
      var sa = (a.c === 'bull' || a.c === 'bear') ? -1 : cnt[a.c], sb = (b.c === 'bull' || b.c === 'bear') ? -1 : cnt[b.c];
      if (sa !== sb) return sb - sa; if (a.c !== b.c) return rank(a.c) - rank(b.c); return a.id - b.id;
    });
  }
  function counts(hand) { var c = {}; hand.forEach(function (x) { c[x.c] = (c[x.c] || 0) + 1; }); return c; }

  // An offer: 1-4 cards, all commodity cards the same kind; Bull/Bear may ride along.
  function validOffer(cards) {
    if (!cards.length || cards.length > 4) return false;
    var k = null;
    for (var i = 0; i < cards.length; i++) { var c = cards[i].c; if (c === 'bull' || c === 'bear') continue; if (k && k !== c) return false; k = c; }
    return true;
  }
  function byIds(p, ids) { return ids.map(function (id) { for (var i = 0; i < p.hand.length; i++) if (p.hand[i].id === id) return p.hand[i]; return null; }).filter(Boolean); }
  var WORDS = ['', 'One!', 'Two! Two!', 'Three! Three!', 'Four! Four!'];
  function offer(s, pi, ids) {
    var p = s.players[pi]; if (s.phase !== 'open') return false;
    var cards = byIds(p, ids); if (cards.length !== ids.length || !validOffer(cards)) return false;
    p.offer = { ids: ids.slice(), n: ids.length }; p.said = WORDS[ids.length];
    s.events.push({ type: 'shout', who: pi, n: ids.length });
    return true;
  }
  function withdraw(s, pi) { s.players[pi].offer = null; s.players[pi].said = ''; }
  // a takes b's offer. Bigger side lowers to the smaller count (allowed by the rules).
  function canTrade(s, a, b) {
    var A = s.players[a].offer, B = s.players[b].offer;
    return s.phase === 'open' && a !== b && A && B && A.n === B.n;
  }
  function canTradeLower(s, a, b) {
    var A = s.players[a].offer, B = s.players[b].offer;
    return s.phase === 'open' && a !== b && A && B && A.n >= B.n;
  }
  function trade(s, a, b) {
    var A = s.players[a], B = s.players[b];
    if (!A.offer || !B.offer) return false;
    var n = Math.min(A.offer.n, B.offer.n);
    var ga = byIds(A, A.offer.ids).slice(0, n), gb = byIds(B, B.offer.ids).slice(0, n);
    if (ga.length !== n || gb.length !== n) return false;
    A.hand = A.hand.filter(function (c) { return ga.indexOf(c) < 0; });
    B.hand = B.hand.filter(function (c) { return gb.indexOf(c) < 0; });
    gb.forEach(function (c) { c.fresh = s.uid + 1; A.hand.push(c); });
    ga.forEach(function (c) { c.fresh = s.uid + 1; B.hand.push(c); });
    s.uid++;
    A.offer = null; B.offer = null; A.said = 'Done!'; B.said = 'Done!';
    sortHand(A); sortHand(B); s.trades++;
    log(s, A.name + ' and ' + B.name + ' swap ' + n + ' card' + (n > 1 ? 's' : ''), a);
    s.events.push({ type: 'trade', a: a, b: b, n: n });
    return true;
  }
  // Corner check. Returns null or {k, kind, value}
  function corner(p) {
    var c = counts(p.hand);
    if (c.bear) return null;
    var best = null;
    Object.keys(c).forEach(function (k) {
      if (k === 'bull' || k === 'bear') return;
      var v = BYK[k].v, r = null;
      if (c[k] >= 9 && c.bull) r = { k: k, kind: 'double', value: v * 2 };
      else if (c[k] >= 9) r = { k: k, kind: 'corner', value: v };
      else if (c[k] === 8 && c.bull) r = { k: k, kind: 'bull', value: v };
      if (r && (!best || r.value > best.value)) best = r;
    });
    return best;
  }
  function bearBlocks(p) { var c = counts(p.hand); if (!c.bear) return false; for (var k in c) if (k !== 'bull' && k !== 'bear' && (c[k] >= 9 || (c[k] === 8 && c.bull))) return true; return false; }
  function ring(s, pi) {
    if (s.phase !== 'open') return false;
    var p = s.players[pi], cn = corner(p); if (!cn) return false;
    s.phase = 'corner'; s.winner = pi;
    var deltas = s.players.map(function (q, i) {
      var d = { who: i, total: 0, lines: [] };
      if (i === pi) { d.total += cn.value; d.lines.push((cn.kind === 'double' ? 'Double Bull Corner on ' : cn.kind === 'bull' ? 'Bull Corner on ' : 'Corner on ') + BYK[cn.k].n + ' +' + cn.value); }
      else {
        var c = counts(q.hand);
        if (c.bull) { d.total -= 20; d.lines.push('Caught holding the Bull −20'); }
        if (c.bear) { d.total -= 20; d.lines.push('Caught holding the Bear −20'); }
      }
      q.score += d.total; q.offer = null; q.said = '';
      return d;
    });
    s.last = { who: pi, corner: cn, deltas: deltas };
    s.dealer = pi; // winner deals next
    var title = cn.kind === 'double' ? 'Double Bull Corner on ' + BYK[cn.k].n + '!' : cn.kind === 'bull' ? 'Bull Corner on ' + BYK[cn.k].n + '!' : 'Corner on ' + BYK[cn.k].n + '!';
    s.last.title = title;
    log(s, p.name + ' rings the bell: ' + title + ' (+' + cn.value + ')', pi);
    s.events.push({ type: 'ring', who: pi });
    var top = Math.max.apply(null, s.players.map(function (q) { return q.score; }));
    if (top >= s.target) {
      // highest score at/over target wins
      var w = 0; s.players.forEach(function (q, i) { if (q.score > s.players[w].score) w = i; });
      s.phase = 'over'; s.champ = w; log(s, s.players[w].name + ' wins the game!', w);
    }
    return true;
  }

  // ---- bots
  // Bots read the table like real players do: they drift away from a commodity someone else is clearly hoarding.
  function assignGoals(s, now) {
    var taken = {};
    var order = s.players.map(function (p, i) { return i; }).filter(function (i) { return s.players[i].bot; });
    order.sort(function (a, b) { return bestCount(s.players[b]) - bestCount(s.players[a]); });
    order.forEach(function (i) {
      var p = s.players[i], c = counts(p.hand), best = null, bc = -1;
      Object.keys(c).forEach(function (k) {
        if (k === 'bull' || k === 'bear' || taken[k]) return;
        var sc = c[k] + BYK[k].v / 1000 + (k === p.goal ? 1.2 : 0) - (k === p.dropped ? 3 : 0);
        if (sc > bc) { bc = sc; best = k; }
      });
      if (best !== p.goal) { p.goal = best; p.goalAt = now; p.goalN = c[best] || 0; }
      if (best) taken[best] = true;
    });
  }
  function bestCount(p) { var c = counts(p.hand), m = 0; for (var k in c) if (k !== 'bull' && k !== 'bear') m = Math.max(m, c[k]); return m; }
  function botOffer(s, pi) {
    var p = s.players[pi];
    var c = counts(p.hand), groups = [];
    Object.keys(c).forEach(function (k) { if (k !== p.goal && k !== 'bull' && k !== 'bear') groups.push(k); });
    var junk = function (k) { return p.hand.filter(function (x) { return x.c === k; }); };
    var ids = [];
    if (groups.length) {
      // prefer the group closest to 4, with some randomness, like a real table
      groups.sort(function (a, b) { return (c[b] + Math.random() * 2) - (c[a] + Math.random() * 2); });
      var m = Math.min(4, c[groups[0]]);
      ids = junk(groups[0]).slice(0, Math.random() < .7 ? m : 1 + rnd(m)).map(function (x) { return x.id; });
    }
    var gc = c[p.goal] || 0;
    // sneak the Bear in; dump the Bull unless close to a corner
    p.hand.forEach(function (x) {
      if (ids.length >= 4) return;
      if (x.c === 'bear') ids.push(x.id);
      if (x.c === 'bull' && gc < 6) ids.push(x.id);
    });
    if (!ids.length) return false;
    return offer(s, pi, ids);
  }
  // Advance bots. now = ms clock. Returns true if something happened.
  function step(s, now, speed) {
    if (s.phase !== 'open') return false;
    speed = speed || 1; var acted = false;
    if (!s.goalTick || now - s.goalTick > 900) {
      s.goalTick = now; assignGoals(s, now);
      s.players.forEach(function (p) {
        if (!p.bot || !p.goal) return;
        var c = counts(p.hand)[p.goal] || 0;
        if (c > p.goalN) { p.goalN = c; p.goalAt = now; }
        else if (now - p.goalAt > 14000 / speed) { p.dropped = p.goal; p.goal = null; }
      });
    }
    for (var i = 0; i < s.N; i++) {
      var p = s.players[i]; if (!p.bot || now < p.next) continue;
      p.next = now + (450 + rnd(1000)) / speed;
      if (corner(p)) { p.next = now + (250 + rnd(600)) / speed; if (p.ready) { ring(s, i); return true; } p.ready = true; continue; }
      p.ready = false;
      if (!p.offer || (p.offerAt && now - p.offerAt > 5200 / speed && Math.random() < .5)) { withdraw(s, i); if (botOffer(s, i)) { p.offerAt = now; acted = true; } continue; }
      // look for a partner shouting the same count (or smaller, and lower ours)
      var cands = [];
      for (var j = 0; j < s.N; j++) if (j !== i && s.players[j].offer && s.players[j].offer.n <= p.offer.n) cands.push(j);
      if (cands.length && Math.random() < .8) {
        cands.sort(function (a, b) { return s.players[b].offer.n - s.players[a].offer.n; });
        var j2 = cands[0];
        if (s.players[j2].offer.n === p.offer.n || Math.random() < .5) { trade(s, i, j2); acted = true; continue; }
      }
    }
    return acted;
  }
  return { COMS: COMS, BYK: BYK, create: create, deal: deal, offer: offer, withdraw: withdraw, trade: trade, canTrade: canTrade, canTradeLower: canTradeLower,
    DECKS: DECKS, corner: corner, bearBlocks: bearBlocks, ring: ring, step: step, counts: counts, validOffer: validOffer, byIds: byIds, log: log, botOffer: botOffer, sortHand: sortHand };
})();
if (typeof module !== 'undefined') module.exports = BB;
