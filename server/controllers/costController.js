const mongoose = require("mongoose");
const Group = require("../models/Group");
const Trip = require("../models/Trip");
const User = require("../models/User");
const Cost = require("../models/Cost");
const Payment = require("../models/Payment");
const { memberOf, roleOf, leads, sameId } = require("../utils/groups");
const { toMinor, splitByWeights, convert, settleUp } = require("../utils/money");
const { listCurrencies, getRate, RateError } = require("../utils/rates");

// Costs on a group's trips (roadmap 5, step 4): who paid, who's in it, split
// by shares or exact amounts, each trip in its own home currency. Balances
// and the fewest payments to settle up are worked out on every read, from
// the costs and the payments people marked. No money moves through Nostosa.

const validId = (id) => mongoose.isValidObjectId(id);
const id = (x) => String(x?._id || x);
const today = () => new Date().toISOString().slice(0, 10);
const isDay = (s) => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`));

class CostError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function fail(res, err, what) {
  if (err instanceof CostError) return res.status(err.status).json({ success: false, message: err.message });
  if (err instanceof RateError) {
    return res.status(503).json({ success: false, message: "Couldn't get the exchange rate just now. Try again in a minute." });
  }
  console.error(`${what} error:`, err);
  return res.status(500).json({ success: false, message: "Something went wrong with the costs. Try again." });
}

async function groupFor(req) {
  if (!validId(req.params.id)) throw new CostError(404, "Group not found");
  const group = await Group.findById(req.params.id).select("name members").lean();
  if (!group) throw new CostError(404, "Group not found");
  if (!memberOf(group, req.user.id)) throw new CostError(403, "Only people in the group can see its costs.");
  return group;
}

// Who may change a cost: whoever added it, and the leaders
const canChange = (group, me, cost) => sameId(cost.addedBy, me) || leads(roleOf(group, me));

// GET /api/groups/currencies: { currencies: { EUR: "Euro", … } }
exports.currencies = async (req, res) => {
  try {
    res.status(200).json({ success: true, currencies: await listCurrencies() });
  } catch (err) {
    fail(res, new RateError(err.message), "Currencies");
  }
};

// The balances for a set of costs and payments, one block per currency
function balances(costs, payments) {
  const by = new Map();
  const block = (currency) => {
    if (!by.has(currency)) by.set(currency, { currency, total: 0, paid: {}, share: {}, net: {} });
    return by.get(currency);
  };
  const add = (map, u, v) => {
    map[u] = (map[u] || 0) + v;
  };
  for (const c of costs) {
    const b = block(c.homeCurrency);
    b.total += c.home;
    add(b.paid, id(c.paidBy), c.home);
    add(b.net, id(c.paidBy), c.home);
    for (const p of c.people) {
      add(b.share, id(p.user), p.owe);
      add(b.net, id(p.user), -p.owe);
    }
  }
  for (const p of payments) {
    const b = block(p.currency);
    add(b.net, id(p.from), p.amount);
    add(b.net, id(p.to), -p.amount);
  }
  return [...by.values()].map((b) => {
    const people = [...new Set([...Object.keys(b.paid), ...Object.keys(b.share), ...Object.keys(b.net)])].map((u) => ({
      id: u,
      paid: b.paid[u] || 0,
      share: b.share[u] || 0,
      net: b.net[u] || 0,
    }));
    people.sort((x, y) => y.net - x.net);
    return { currency: b.currency, total: b.total, people, settle: settleUp(b.net) };
  });
}

// Costs and payments that are settled: in each currency, the events up to the
// last moment everyone was square again (in the order they were added). The
// Costs tab folds them into History. Changing an older cost can open it again.
function settledIds(costs, payments) {
  const by = new Map();
  for (const c of costs) {
    if (!by.has(c.homeCurrency)) by.set(c.homeCurrency, []);
    by.get(c.homeCurrency).push({ key: id(c._id), at: new Date(c.createdAt).getTime() || 0, cost: c });
  }
  for (const p of payments) {
    if (!by.has(p.currency)) by.set(p.currency, []);
    by.get(p.currency).push({ key: id(p._id), at: new Date(p.createdAt).getTime() || 0, pay: p });
  }
  const done = new Set();
  for (const events of by.values()) {
    events.sort((a, b) => a.at - b.at || (a.cost && !b.cost ? -1 : b.cost && !a.cost ? 1 : 0));
    const net = {};
    const add = (u, v) => {
      net[id(u)] = (net[id(u)] || 0) + v;
    };
    let upTo = -1;
    events.forEach((e, i) => {
      if (e.cost) {
        add(e.cost.paidBy, e.cost.home);
        for (const p of e.cost.people) add(p.user, -p.owe);
      } else {
        add(e.pay.from, e.pay.amount);
        add(e.pay.to, -e.pay.amount);
      }
      if (Object.values(net).every((v) => v === 0)) upTo = i;
    });
    events.slice(0, upTo + 1).forEach((e) => done.add(e.key));
  }
  return done;
}

// Who has paid back their part of each cost. A payment from A to B pays off
// A's parts owed to B, oldest cost first; a settled cost counts as paid in
// full (everyone was square after it). Map: cost id -> [{ user, owe, paid, at }]
function partsPaid(costs, payments, settled) {
  const byCost = new Map();
  const debts = [];
  const when = (x) => new Date(x.createdAt).getTime() || 0;
  for (const c of [...costs].sort((a, b) => when(a) - when(b))) {
    const parts = [];
    for (const p of c.people) {
      if (id(p.user) === id(c.paidBy) || !p.owe) continue;
      const d = { user: id(p.user), to: id(c.paidBy), currency: c.homeCurrency, owe: p.owe, paid: 0, at: null };
      parts.push(d);
      debts.push(d);
    }
    byCost.set(id(c._id), parts);
  }
  for (const pay of [...payments].sort((a, b) => when(a) - when(b))) {
    let left = pay.amount;
    for (const d of debts) {
      if (left <= 0) break;
      if (d.user !== id(pay.from) || d.to !== id(pay.to) || d.currency !== pay.currency || d.paid >= d.owe) continue;
      const take = Math.min(left, d.owe - d.paid);
      d.paid += take;
      left -= take;
      d.at = pay.createdAt;
    }
  }
  for (const c of costs) {
    if (!settled.has(id(c._id))) continue;
    for (const d of byCost.get(id(c._id)) || []) if (d.paid < d.owe) d.paid = d.owe;
  }
  return byCost;
}

// A payment marked from All trips belongs to no trip. To show each trip's
// own balance, it is shared out to the trips it pays off, in the order things
// were added: first where the payer owes and the person paid is owed, then
// where either is, then the trip most recently in that currency. The shares
// always add up to the payment, so All trips is always the sum of the trips.
// Map: payment id -> [{ trip, amount }]
function shareOut(costs, payments) {
  const when = (x) => new Date(x.createdAt).getTime() || 0;
  const events = [
    ...costs.map((c) => ({ at: when(c), cost: c })),
    ...payments.map((p) => ({ at: when(p), pay: p })),
  ].sort((a, b) => a.at - b.at || (a.cost && !b.cost ? -1 : b.cost && !a.cost ? 1 : 0));
  const nets = new Map(); // "trip|currency" -> { user: net }
  const order = []; // the trip keys, in the order they first had a cost
  const netOf = (trip, currency) => {
    const k = `${id(trip)}|${currency}`;
    if (!nets.has(k)) {
      nets.set(k, {});
      order.push({ k, trip: id(trip), currency });
    }
    return nets.get(k);
  };
  const add = (net, u, v) => {
    net[id(u)] = (net[id(u)] || 0) + v;
  };
  const shares = new Map();
  for (const e of events) {
    if (e.cost) {
      const net = netOf(e.cost.trip, e.cost.homeCurrency);
      add(net, e.cost.paidBy, e.cost.home);
      for (const p of e.cost.people) add(net, p.user, -p.owe);
      continue;
    }
    const p = e.pay;
    const pay = (trip, amount) => {
      if (amount <= 0) return;
      const net = netOf(trip, p.currency);
      add(net, p.from, amount);
      add(net, p.to, -amount);
      const list = shares.get(id(p._id)) || [];
      const same = list.find((s) => s.trip === trip);
      if (same) same.amount += amount;
      else list.push({ trip, amount });
      shares.set(id(p._id), list);
    };
    if (p.trip) {
      pay(id(p.trip), p.amount);
      continue;
    }
    const trips = order.filter((o) => o.currency === p.currency);
    if (!trips.length) continue;
    let left = p.amount;
    const owes = (o) => Math.max(0, -(nets.get(o.k)[id(p.from)] || 0));
    const owed = (o) => Math.max(0, nets.get(o.k)[id(p.to)] || 0);
    for (const room of [(o) => Math.min(owes(o), owed(o)), owes, owed]) {
      for (const o of trips) {
        if (left <= 0) break;
        const take = Math.min(left, room(o));
        pay(o.trip, take);
        left -= take;
      }
    }
    if (left > 0) pay(trips[trips.length - 1].trip, left);
  }
  return shares;
}

const shapeCost = (c, group, me, settled = new Set(), parts = new Map()) => ({
  id: c._id,
  trip: c.trip,
  title: c.title,
  amount: c.amount,
  currency: c.currency,
  homeCurrency: c.homeCurrency,
  rate: c.rate,
  rateDate: c.rateDate,
  home: c.home,
  date: c.date,
  paidBy: c.paidBy,
  mode: c.mode,
  people: c.people.map((p) => ({ user: p.user, share: p.share, exact: p.exact, owe: p.owe })),
  addedBy: c.addedBy,
  settled: settled.has(id(c._id)),
  // What each person owes the payer, and how much of it they've paid back
  parts: (parts.get(id(c._id)) || []).map(({ user, owe, paid, at }) => ({ user, owe, paid, at })),
  canChange: canChange(group, me, c),
});

// GET /api/groups/:id/costs?trip=<id> — one trip's costs, or (no trip) all of
// the group's. { trips, costs, payments, balances, people }
exports.listCosts = async (req, res) => {
  try {
    const group = await groupFor(req);
    const me = req.user.id;
    const one = req.query.trip && req.query.trip !== "all" ? req.query.trip : null;
    if (one && !validId(one)) throw new CostError(404, "Trip not found");

    const [allCosts, linked] = await Promise.all([
      Cost.find({ group: group._id }).sort({ date: -1, createdAt: -1 }).lean(),
      Trip.find({ group: group._id }).select("title destination homeCurrency userId").lean(),
    ]);
    // Trips with costs that have since left the group still show their costs here
    const extraIds = [...new Set(allCosts.map((c) => id(c.trip)))].filter((t) => !linked.some((l) => id(l._id) === t));
    const extra = extraIds.length ? await Trip.find({ _id: { $in: extraIds } }).select("title destination homeCurrency").lean() : [];
    const tripList = [
      ...linked.map((t) => ({ t, linked: true })),
      ...extraIds.map((tid) => ({ t: extra.find((x) => id(x._id) === tid) || { _id: tid }, linked: false })),
    ].map(({ t, linked: isLinked }) => {
      const mine = allCosts.filter((c) => id(c.trip) === id(t._id));
      return {
        id: t._id,
        title: t.title || (t.destination ? `Trip to ${t.destination}` : "A deleted trip"),
        homeCurrency: t.homeCurrency || "",
        linked: isLinked,
        count: mine.length,
        total: mine.reduce((a, c) => a + c.home, 0),
        // Its money can be picked before the first cost, by its maker or a leader
        canSetCurrency: isLinked && !mine.length && (sameId(t.userId, me) || leads(roleOf(group, me))),
      };
    });
    if (one && !tripList.some((t) => id(t.id) === one)) throw new CostError(404, "That trip isn't in this group.");

    const costs = one ? allCosts.filter((c) => id(c.trip) === one) : allCosts;
    const allPayments = await Payment.find({ group: group._id }).sort({ createdAt: -1 }).lean();
    // One trip: its own payments, and its share of those marked from All trips
    // (`whole` is the full payment, which Undo takes back)
    let payments = allPayments;
    if (one) {
      const shares = shareOut(allCosts, allPayments);
      payments = allPayments.flatMap((p) => {
        const share = (shares.get(id(p._id)) || []).find((s) => s.trip === one);
        if (!share) return [];
        return [p.trip || share.amount === p.amount ? p : { ...p, amount: share.amount, whole: p.amount }];
      });
    }

    // Everyone named anywhere, and whether they're still in the group
    const ids = new Set(group.members.map((m) => id(m.user)));
    allCosts.forEach((c) => [c.paidBy, c.addedBy, ...c.people.map((p) => p.user)].forEach((u) => ids.add(id(u))));
    payments.forEach((p) => [p.from, p.to, p.markedBy].forEach((u) => ids.add(id(u))));
    const users = await User.find({ _id: { $in: [...ids] } }).select("name username profilePicture").lean();
    const people = {};
    for (const u of users) {
      people[id(u._id)] = { id: u._id, name: u.name, username: u.username || "", profilePicture: u.profilePicture || "", left: !memberOf(group, u._id) };
    }

    const settled = settledIds(costs, payments);
    const parts = partsPaid(costs, payments, settled);
    res.status(200).json({
      success: true,
      trips: tripList,
      costs: costs.map((c) => shapeCost(c, group, me, settled, parts)),
      payments: payments.map((p) => ({
        id: p._id,
        trip: p.trip,
        from: p.from,
        to: p.to,
        amount: p.amount,
        currency: p.currency,
        at: p.createdAt,
        settled: settled.has(id(p._id)),
        ...(p.whole ? { whole: p.whole } : {}),
        canUndo: [p.markedBy, p.from, p.to].some((u) => sameId(u, me)) || leads(roleOf(group, me)),
      })),
      balances: balances(costs, payments),
      // One trip: where you stand across all the group's trips, per currency,
      // so the tab can say when other trips balance this one out
      ...(one
        ? { overall: Object.fromEntries(balances(allCosts, allPayments).map((b) => [b.currency, b.people.find((p) => sameId(p.id, me))?.net || 0])) }
        : {}),
      people,
      members: group.members.map((m) => id(m.user)),
    });
  } catch (err) {
    fail(res, err, "List costs");
  }
};

// Reads and checks a cost from the request; works out the rate and who owes what
async function buildCost(body, group, trip, existing) {
  const title = typeof body.title === "string" ? body.title.trim().slice(0, 80) : "";
  if (!title) throw new CostError(400, "Say what it was for.");
  const currency = String(body.currency || "").toUpperCase();
  let known;
  try {
    known = await listCurrencies();
  } catch {
    known = null;
  }
  if (!/^[A-Z]{3}$/.test(currency) || (known && !known[currency])) throw new CostError(400, "Pick a currency from the list.");
  const amount = toMinor(body.amount, currency);
  if (!amount) throw new CostError(400, "Enter an amount above zero.");
  const date = body.date ? String(body.date).slice(0, 10) : today();
  if (!isDay(date)) throw new CostError(400, "That date isn't valid.");

  // People in it: current members, or people already on this cost (who may have left)
  const allowed = new Set(group.members.map((m) => id(m.user)));
  if (existing) [existing.paidBy, ...existing.people.map((p) => p.user)].forEach((u) => allowed.add(id(u)));
  const paidBy = id(body.paidBy);
  if (!allowed.has(paidBy)) throw new CostError(400, "Pick who paid from the group.");
  const list = Array.isArray(body.people) ? body.people : [];
  const seen = new Set();
  const people = [];
  for (const p of list) {
    const u = id(p?.user);
    if (!allowed.has(u) || seen.has(u)) continue;
    seen.add(u);
    people.push({ user: u, share: p.share, exact: p.exact });
  }
  if (!people.length) throw new CostError(400, "Pick at least one person it's for.");
  const mode = body.mode === "exact" ? "exact" : "shares";

  const homeCurrency = trip.homeCurrency || currency;
  const { rate, date: rateDate } = await getRate(currency, homeCurrency, date);
  const home = convert(amount, currency, homeCurrency, rate);

  let weights;
  if (mode === "shares") {
    for (const p of people) {
      const s = Number(p.share ?? 1);
      if (!Number.isFinite(s) || s <= 0 || s > 100) throw new CostError(400, "Shares are numbers from 0.1 to 100.");
      p.share = Math.round(s * 100) / 100;
      p.exact = null;
    }
    weights = people.map((p) => p.share);
  } else {
    let sum = 0;
    for (const p of people) {
      const e = toMinor(p.exact ?? 0, currency);
      if (e === null) throw new CostError(400, "Exact amounts can't be below zero.");
      p.exact = e;
      p.share = null;
      sum += e;
    }
    if (sum !== amount) throw new CostError(400, "The exact amounts must add up to the whole cost.");
    weights = people.map((p) => p.exact);
  }
  const owes = splitByWeights(home, weights);
  people.forEach((p, i) => {
    p.owe = owes[i];
  });
  return { title, currency, amount, date, paidBy, mode, people, homeCurrency, rate, rateDate, home };
}

async function tripOf(group, tripId) {
  if (!validId(tripId)) throw new CostError(400, "Pick one of the group's trips.");
  const trip = await Trip.findOne({ _id: tripId, group: group._id }).select("homeCurrency");
  if (!trip) throw new CostError(400, "Pick one of the group's trips.");
  return trip;
}

// POST /api/groups/:id/costs { trip, title, amount, currency, date?, paidBy, mode, people: [{ user, share | exact }] }
// The trip's first cost sets its home currency.
exports.addCost = async (req, res) => {
  try {
    const group = await groupFor(req);
    const trip = await tripOf(group, req.body.trip);
    const fields = await buildCost(req.body, group, trip, null);
    if (!trip.homeCurrency) {
      await Trip.updateOne({ _id: trip._id, homeCurrency: "" }, { $set: { homeCurrency: fields.homeCurrency } });
      const fresh = await Trip.findById(trip._id).select("homeCurrency").lean();
      // Someone else's first cost won by a moment, in another currency: work it out again
      if (fresh.homeCurrency !== fields.homeCurrency) Object.assign(fields, await buildCost(req.body, group, fresh, null));
    }
    const cost = await Cost.create({ ...fields, group: group._id, trip: trip._id, addedBy: req.user.id });
    res.status(201).json({ success: true, cost: shapeCost(cost.toObject(), group, req.user.id) });
  } catch (err) {
    fail(res, err, "Add cost");
  }
};

// PUT /api/groups/:id/costs/:cid — the same fields; whoever added it, or a leader
exports.updateCost = async (req, res) => {
  try {
    const group = await groupFor(req);
    const cost = validId(req.params.cid) ? await Cost.findOne({ _id: req.params.cid, group: group._id }) : null;
    if (!cost) throw new CostError(404, "That cost isn't there any more.");
    if (!canChange(group, req.user.id, cost)) throw new CostError(403, "Only whoever added it, or a leader, can change it.");
    const trip = (await Trip.findById(cost.trip).select("homeCurrency").lean()) || { homeCurrency: cost.homeCurrency };
    const fields = await buildCost(req.body, group, { homeCurrency: trip.homeCurrency || cost.homeCurrency }, cost);
    Object.assign(cost, fields);
    await cost.save();
    res.status(200).json({ success: true, cost: shapeCost(cost.toObject(), group, req.user.id) });
  } catch (err) {
    fail(res, err, "Update cost");
  }
};

// DELETE /api/groups/:id/costs/:cid
exports.deleteCost = async (req, res) => {
  try {
    const group = await groupFor(req);
    const cost = validId(req.params.cid) ? await Cost.findOne({ _id: req.params.cid, group: group._id }) : null;
    if (!cost) throw new CostError(404, "That cost isn't there any more.");
    if (!canChange(group, req.user.id, cost)) throw new CostError(403, "Only whoever added it, or a leader, can delete it.");
    await cost.deleteOne();
    res.status(200).json({ success: true });
  } catch (err) {
    fail(res, err, "Delete cost");
  }
};

// POST /api/groups/:id/payments { trip?, from, to, amount, currency } — "Mark paid".
// The person paying, the person paid, or a leader marks it.
exports.markPaid = async (req, res) => {
  try {
    const group = await groupFor(req);
    const me = req.user.id;
    const from = id(req.body.from);
    const to = id(req.body.to);
    if (!validId(from) || !validId(to) || from === to) throw new CostError(400, "Pick who paid whom.");
    if (![from, to].includes(String(me)) && !leads(roleOf(group, me))) {
      throw new CostError(403, "Only the two people involved, or a leader, can mark it paid.");
    }
    const currency = String(req.body.currency || "").toUpperCase();
    let trip = null;
    if (req.body.trip) {
      trip = validId(req.body.trip) ? await Trip.findById(req.body.trip).select("homeCurrency").lean() : null;
      const hasCosts = trip && (await Cost.exists({ group: group._id, trip: trip._id }));
      if (!hasCosts) throw new CostError(400, "That trip has no costs in this group.");
      if (trip.homeCurrency && trip.homeCurrency !== currency) throw new CostError(400, `This trip's costs are in ${trip.homeCurrency}.`);
    } else if (!(await Cost.exists({ group: group._id, homeCurrency: currency }))) {
      throw new CostError(400, "None of the group's costs are in that currency.");
    }
    // Both must be people in the group or on its costs
    const known = new Set(group.members.map((m) => id(m.user)));
    const named = await Cost.find({ group: group._id }).select("paidBy people.user").lean();
    named.forEach((c) => [c.paidBy, ...c.people.map((p) => p.user)].forEach((u) => known.add(id(u))));
    if (!known.has(from) || !known.has(to)) throw new CostError(400, "Pick people from the group.");
    const amount = toMinor(req.body.amount, currency);
    if (!amount) throw new CostError(400, "Enter an amount above zero.");
    const p = await Payment.create({ group: group._id, trip: trip ? trip._id : null, from, to, amount, currency, markedBy: me });
    res.status(201).json({ success: true, payment: { id: p._id } });
  } catch (err) {
    fail(res, err, "Mark paid");
  }
};

// DELETE /api/groups/:id/payments/:pid — undo a "paid"
exports.undoPaid = async (req, res) => {
  try {
    const group = await groupFor(req);
    const me = req.user.id;
    const p = validId(req.params.pid) ? await Payment.findOne({ _id: req.params.pid, group: group._id }) : null;
    if (!p) throw new CostError(404, "That payment isn't there any more.");
    if (![p.markedBy, p.from, p.to].some((u) => sameId(u, me)) && !leads(roleOf(group, me))) {
      throw new CostError(403, "Only the two people involved, or a leader, can undo it.");
    }
    await p.deleteOne();
    res.status(200).json({ success: true });
  } catch (err) {
    fail(res, err, "Undo payment");
  }
};

// PUT /api/groups/:id/trips/:tripId/currency { currency } — the trip's maker
// or a leader, only while the trip has no costs (old costs keep their rates)
exports.setHomeCurrency = async (req, res) => {
  try {
    const group = await groupFor(req);
    const trip = validId(req.params.tripId) ? await Trip.findOne({ _id: req.params.tripId, group: group._id }).select("userId homeCurrency") : null;
    if (!trip) throw new CostError(404, "That trip isn't in this group.");
    if (!sameId(trip.userId, req.user.id) && !leads(roleOf(group, req.user.id))) {
      throw new CostError(403, "The trip's maker or a leader sets its currency.");
    }
    const currency = String(req.body.currency || "").toUpperCase();
    const known = await listCurrencies().catch(() => null);
    if (!/^[A-Z]{3}$/.test(currency) || (known && !known[currency])) throw new CostError(400, "Pick a currency from the list.");
    if (await Cost.exists({ trip: trip._id })) throw new CostError(409, "The currency can't change once the trip has costs.");
    trip.homeCurrency = currency;
    await trip.save();
    res.status(200).json({ success: true, homeCurrency: currency });
  } catch (err) {
    fail(res, err, "Set currency");
  }
};
