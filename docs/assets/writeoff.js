/* First-year write-off for work equipment and vehicles. Loaded only on the Section 179 page.
   Section 179 limits: 2026 $2,560,000 / $4,090,000 / SUV $32,000 (IRS Pub. 946); 2027 $2,640,000 / $4,230,000 / $33,100 (Rev. Proc. 2026-35 sec. 3.26).
   Bonus depreciation has no such limit, so only the vehicle limits matter in the math.
   Largest business loss that can lower other income (section 461(l)): 2026 $256,000, joint $512,000 (Rev. Proc. 2025-32 sec. 4.31);
   2027 $264,000, joint $528,000 (Rev. Proc. 2026-35 sec. 3.33).
   Passenger vehicle limits for the first year: Rev. Proc. 2026-15, $20,300 with bonus depreciation and $12,300 without, for vehicles
   first used in 2026. The IRS sets the 2027 limits in early 2027; until then 2027 uses the 2026 limits (carFinal:false). Update then.
   Bonus depreciation is 100% for property acquired after January 19, 2025 (section 168(k)).
   Slow method: MACRS half-year tables, first year 20% (5-year property) and 14.29% (7-year property).
   Vehicles used 50% or less for work: straight line over 5 years, so 10% in the first year. */
(function (w) {
  "use strict";
  var G = w.GTK;
  var LIM = { 2026: { bonus: 20300, plain: 12300, carFinal: true, loss: 256000 }, 2027: { bonus: 20300, plain: 12300, carFinal: false, loss: 264000 } };
  /* o: {kind: "gear" (computer, phone, tools), "camera", "furniture", "car" (6,000 lb or less), "heavy" (over 6,000 lb),
         price (each, with sales tax), qty, use (0-1 share for work), year}
     Returns fast (deduction in year one, writing off as much as allowed), slow (first year of regular depreciation, or null
     when this page can't work it out), later (work share left for later years after the fast way), and why. */
  function writeOff(o) {
    var L = LIM[o.year] || LIM[2026], n = Math.max(1, Math.round(+o.qty || 1)), price = Math.max(0, +o.price || 0);
    var use = Math.min(1, Math.max(0, +o.use || 0)), work = price * n * use, half = use <= 0.5;
    var car = o.kind === "car", vehicle = car || o.kind === "heavy", r = { work: work, vehicle: vehicle, half: half, carFinal: L.carFinal };
    if (vehicle && half) {
      r.fast = r.slow = work * 0.10;
      if (car) r.fast = r.slow = Math.min(r.slow, L.plain * use * n);
      r.why = "half-vehicle";
    } else if (vehicle) {
      r.fast = car ? Math.min(work, L.bonus * use * n) : work;
      r.slow = car ? Math.min(work * 0.20, L.plain * use * n) : work * 0.20;
      r.why = car ? "car" : "heavy";
    } else if (price <= 2500) {
      r.fast = work; r.slow = work * (o.kind === "furniture" ? 0.1429 : 0.20); r.why = "small";
    } else if (half && o.kind === "camera") {
      r.fast = 0; r.slow = null; r.why = "half-camera";
    } else {
      r.fast = work; r.slow = work * (o.kind === "furniture" ? 0.1429 : 0.20); r.why = half ? "bonus" : "s179";
    }
    r.later = work - r.fast;
    return r;
  }
  /* Federal tax after a deduction. A loss first uses up the owner's wages, then the spouse's (estimate() counts a loss as zero).
     unused = the part of the deduction that lowers no income this year; capped = the yearly loss limit is the reason. */
  function taxAfter(o, ded) {
    var net = Math.max(0, +o.profit || 0) - ded, own = Math.max(0, +o.wages || 0), sp = o.status === "mfj" ? Math.max(0, +o.wagesSpouse || 0) : 0;
    var loss = Math.max(0, -net), max = (LIM[o.year] || LIM[2026]).loss * (o.status === "mfj" ? 2 : 1);
    var use = Math.min(loss, max), a = Math.min(own, use), b = Math.min(sp, use - a);
    var e = G.estimate({ year: o.year, status: o.status, profit: Math.max(0, net), wages: own - a, wagesSpouse: sp - b });
    return { total: e.total, se: e.seTax + e.addlMed, income: e.incomeTax, loss: loss, unused: loss - a - b, capped: loss > max && own + sp > max };
  }
  G.writeOff = writeOff; G.taxAfter = taxAfter;
})(window);
