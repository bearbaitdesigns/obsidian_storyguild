// TrackBear Stats 1.0.4 — built from github.com/bearbaitdesigns/obsidian_trackbear @ d67baa1 by scripts/vendor-trackbear.sh
"use strict";
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// main.ts
var main_exports = {};
__export(main_exports, {
  default: () => TrackBearPlugin
});
module.exports = __toCommonJS(main_exports);
var import_obsidian8 = require("obsidian");

// src/api.ts
var import_obsidian2 = require("obsidian");

// src/render.ts
var import_obsidian = require("obsidian");

// src/compute.ts
function fmtDate(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}
function parseDate(s) {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
}
function addDays(d, n) {
  const r = new Date(d);
  r.setDate(r.getDate() + n);
  return r;
}
function startOfWeek(d, weekStartsOn) {
  const r = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const diff = (r.getDay() - weekStartsOn + 7) % 7;
  return addDays(r, -diff);
}
function startOfUnit(d, unit, weekStartsOn) {
  switch (unit) {
    case "week":
      return startOfWeek(d, weekStartsOn);
    case "month":
      return new Date(d.getFullYear(), d.getMonth(), 1);
    case "year":
      return new Date(d.getFullYear(), 0, 1);
    default:
      return new Date(d.getFullYear(), d.getMonth(), d.getDate());
  }
}
function addUnit(d, unit, n) {
  switch (unit) {
    case "week":
      return addDays(d, 7 * n);
    case "month":
      return new Date(d.getFullYear(), d.getMonth() + n, 1);
    case "year":
      return new Date(d.getFullYear() + n, 0, 1);
    default:
      return addDays(d, n);
  }
}
function daysBetween(a, b) {
  return Math.round((parseDate(b).getTime() - parseDate(a).getTime()) / 864e5);
}
var MEASURE_LABEL = {
  word: ["word", "words"],
  time: ["minute", "minutes"],
  page: ["page", "pages"],
  chapter: ["chapter", "chapters"],
  scene: ["scene", "scenes"],
  line: ["line", "lines"]
};
function fmtCount(n, measure, withUnit = true) {
  if (measure === "time") {
    const sign = n < 0 ? "-" : "";
    const abs = Math.abs(Math.round(n));
    const h = Math.floor(abs / 60), m = abs % 60;
    return sign + (h > 0 ? `${h}h ${m}m` : `${m}m`);
  }
  const s = Math.round(n).toLocaleString();
  if (!withUnit) return s;
  const [one, many] = MEASURE_LABEL[measure] ?? [measure, measure + "s"];
  return `${s} ${Math.abs(n) === 1 ? one : many}`;
}
function relativeDay(date, today = fmtDate(/* @__PURE__ */ new Date())) {
  if (!date) return "never";
  const d = daysBetween(date.slice(0, 10), today);
  if (d <= 0) return "today";
  if (d === 1) return "yesterday";
  if (d < 7) return `${d} days ago`;
  return parseDate(date.slice(0, 10)).toLocaleDateString(void 0, { month: "short", day: "numeric" });
}
function overallStats(days, measure, weekStartsOn, now = /* @__PURE__ */ new Date()) {
  const today = fmtDate(now);
  const weekStart = fmtDate(startOfWeek(now, weekStartsOn));
  const monthStart = fmtDate(new Date(now.getFullYear(), now.getMonth(), 1));
  const thirtyAgo = fmtDate(addDays(now, -29));
  const byDate = /* @__PURE__ */ new Map();
  for (const d of days) {
    const c = d.counts?.[measure] ?? 0;
    if (c !== 0) byDate.set(d.date, (byDate.get(d.date) ?? 0) + c);
  }
  let todayN = 0, week = 0, month = 0, all = 0, last30 = 0;
  let best = null;
  for (const [date, c] of byDate) {
    if (date > today) continue;
    all += c;
    if (date === today) todayN += c;
    if (date >= weekStart) week += c;
    if (date >= monthStart) month += c;
    if (date >= thirtyAgo) last30 += c;
    if (!best || c > best.count) best = { date, count: c };
  }
  const active = [...byDate.entries()].filter(([d, c]) => c > 0 && d <= today).map(([d]) => d).sort();
  let longest = 0, run = 0, prev = null;
  for (const d of active) {
    run = prev && daysBetween(prev, d) === 1 ? run + 1 : 1;
    longest = Math.max(longest, run);
    prev = d;
  }
  const activeSet = new Set(active);
  let cursor = activeSet.has(today) ? now : addDays(now, -1);
  let current = 0;
  while (activeSet.has(fmtDate(cursor))) {
    current++;
    cursor = addDays(cursor, -1);
  }
  return {
    measure,
    today: todayN,
    week,
    month,
    allTime: all,
    currentStreak: current,
    longestStreak: longest,
    bestDay: best,
    dailyAvg30: last30 / 30,
    activeDays: active.length
  };
}
function usedMeasures(days) {
  const totals = /* @__PURE__ */ new Map();
  for (const d of days) for (const [m, c] of Object.entries(d.counts ?? {})) {
    totals.set(m, (totals.get(m) ?? 0) + Math.abs(c ?? 0));
  }
  return [...totals.entries()].sort((a, b) => b[1] - a[1]).map(([m]) => m);
}
function heatmapCells(days, measure, weeks, weekStartsOn, now = /* @__PURE__ */ new Date()) {
  const byDate = /* @__PURE__ */ new Map();
  for (const d of days) byDate.set(d.date, (byDate.get(d.date) ?? 0) + (d.counts?.[measure] ?? 0));
  const end = fmtDate(now);
  const start = addDays(startOfWeek(now, weekStartsOn), -7 * (weeks - 1));
  const cells = [];
  for (let i = 0; i < weeks * 7; i++) {
    const date = fmtDate(addDays(start, i));
    cells.push({ date, count: byDate.get(date) ?? 0, future: date > end });
  }
  const max = Math.max(0, ...cells.map((c) => c.count));
  return { cells, max };
}
function level(count, max) {
  if (count <= 0 || max <= 0) return 0;
  return Math.min(4, Math.ceil(count / max * 4));
}
function talliesForGoal(goal, tallies, measure) {
  const works = new Set(goal.workIds ?? []);
  const tags = new Set(goal.tagIds ?? []);
  return tallies.filter((t) => (measure === null || t.measure === measure) && (works.size === 0 || works.has(t.workId)) && (tags.size === 0 || (t.tags ?? []).some((tag) => tags.has(tag.id))) && (!goal.startDate || t.date >= goal.startDate) && (!goal.endDate || t.date <= goal.endDate));
}
function goalProgress(goal, tallies, weekStartsOn, now = /* @__PURE__ */ new Date()) {
  const today = fmtDate(now);
  const p = goal.parameters ?? {};
  if (goal.type === "target" && p.threshold) {
    const { measure, count: target } = p.threshold;
    const total = talliesForGoal(goal, tallies, measure).reduce((s, t) => s + t.count, 0);
    const ended = !!goal.endDate && goal.endDate < today;
    const daysLeft = goal.endDate && !ended ? daysBetween(today, goal.endDate) + 1 : null;
    const remaining = Math.max(0, target - total);
    return {
      kind: "target",
      measure,
      total,
      target,
      percent: target > 0 ? Math.min(100, total / target * 100) : 0,
      daysLeft,
      ended,
      complete: total >= target,
      perDayNeeded: daysLeft && remaining > 0 ? Math.ceil(remaining / daysLeft) : null
    };
  }
  if (goal.type === "habit" && p.cadence) {
    const threshold = p.threshold ?? null;
    const relevant = talliesForGoal({ ...goal, startDate: null, endDate: null }, tallies, threshold?.measure ?? null).filter((t) => t.date <= today).sort((a, b) => a.date.localeCompare(b.date));
    const empty = {
      kind: "habit",
      measure: threshold?.measure ?? null,
      threshold: threshold?.count ?? null,
      cadence: p.cadence,
      ranges: [],
      currentStreak: 0,
      longestStreak: 0,
      successes: 0,
      currentRange: null
    };
    if (relevant.length === 0) return empty;
    const startStr = goal.startDate ?? relevant[0].date;
    const endStr = goal.endDate && goal.endDate < today ? goal.endDate : today;
    const end = parseDate(endStr);
    const { period, unit } = p.cadence;
    const ranges = [];
    let s = startOfUnit(parseDate(startStr), unit, weekStartsOn);
    let guard = 0;
    while (s <= end && guard++ < 5e3) {
      const next = addUnit(s, unit, Math.max(1, period));
      const rs = fmtDate(s), re = fmtDate(addDays(next, -1));
      const inRange = relevant.filter((t) => t.date >= rs && t.date <= re);
      const total = threshold === null ? inRange.length : inRange.reduce((sum, t) => sum + t.count, 0);
      const success = threshold === null ? total > 0 : total >= threshold.count;
      ranges.push({ start: rs, end: re, total, success, current: rs <= today && today <= re });
      s = next;
    }
    const streaks = [[]];
    for (const r of ranges) {
      if (r.success) streaks[streaks.length - 1].push(r);
      else if (r.current) {
      } else if (streaks[streaks.length - 1].length) streaks.push([]);
    }
    const last = ranges[ranges.length - 1];
    return {
      ...empty,
      ranges,
      currentStreak: last?.current ? streaks[streaks.length - 1].length : 0,
      longestStreak: Math.max(0, ...streaks.map((x) => x.length)),
      successes: ranges.filter((r) => r.success).length,
      currentRange: last?.current ? last : null
    };
  }
  return { kind: "unknown" };
}
function cadenceLabel(c) {
  return c.period === 1 ? `every ${c.unit}` : `every ${c.period} ${c.unit}s`;
}

// src/render.ts
var ALL_SECTIONS = ["stats", "projects", "goals", "leaderboards"];
function optionsFromSettings(s, sections, measure) {
  return {
    sections,
    measure: measure ?? s.measure,
    weekStartsOn: s.weekStartsOn,
    heatmapWeeks: s.heatmapWeeks,
    baseUrl: s.baseUrl,
    showFinishedProjects: s.showFinishedProjects,
    showAbandonedProjects: s.showAbandonedProjects,
    hideEndedLeaderboards: s.hideEndedLeaderboards
  };
}
function isBoardEnded(b, today = fmtDate(/* @__PURE__ */ new Date())) {
  return b.endDate !== null && b.endDate !== "" && b.endDate < today;
}
function link(parent, text, href, cls) {
  const a = parent.createEl("a", { text, href, cls });
  a.setAttr("target", "_blank");
  a.setAttr("rel", "noopener");
  return a;
}
function sectionHeader(parent, title, icon, href) {
  const h = parent.createDiv({ cls: "tb-section-header" });
  const iconEl = h.createSpan({ cls: "tb-section-icon" });
  (0, import_obsidian.setIcon)(iconEl, icon);
  h.createSpan({ text: title, cls: "tb-section-title" });
  if (href) link(h, "Open", href, "tb-section-link");
}
function bar(parent, percent, done = false) {
  const outer = parent.createDiv({ cls: "tb-bar" });
  const inner = outer.createDiv({ cls: "tb-bar-fill" + (done ? " is-done" : "") });
  inner.style.width = `${Math.max(0, Math.min(100, percent))}%`;
}
function pickMeasure(data, opt) {
  if (opt !== "auto") return opt;
  return usedMeasures(data.days)[0] ?? "word";
}
function renderDashboard(el, data, opts) {
  el.addClass("trackbear");
  const base = opts.baseUrl.replace(/\/+$/, "");
  for (const s of opts.sections) {
    const sec = el.createDiv({ cls: `tb-section tb-${s}` });
    if (s === "stats") renderStats(sec, data, opts, base);
    if (s === "projects") renderProjects(sec, data, opts, base);
    if (s === "goals") renderGoals(sec, data, opts, base);
    if (s === "leaderboards") renderBoards(sec, data, opts, base);
  }
}
function renderStats(sec, data, opts, base) {
  const measure = pickMeasure(data, opts.measure);
  sectionHeader(sec, "Stats", "bar-chart-2", `${base}/stats/lifetime`);
  const st = overallStats(data.days, measure, opts.weekStartsOn);
  const unit = MEASURE_LABEL[measure]?.[1] ?? measure;
  const grid = sec.createDiv({ cls: "tb-stat-grid" });
  const card = (label, value, sub) => {
    const c = grid.createDiv({ cls: "tb-stat" });
    c.createDiv({ cls: "tb-stat-label", text: label });
    c.createDiv({ cls: "tb-stat-value", text: value });
    if (sub) c.createDiv({ cls: "tb-stat-sub", text: sub });
  };
  card("Today", fmtCount(st.today, measure, false), unit);
  card("This week", fmtCount(st.week, measure, false), unit);
  card("This month", fmtCount(st.month, measure, false), unit);
  card("All time", fmtCount(st.allTime, measure, false), unit);
  card("Current streak", `${st.currentStreak} ${st.currentStreak === 1 ? "day" : "days"}`, `Longest ${st.longestStreak}`);
  card("30-day average", fmtCount(st.dailyAvg30, measure, false), `${unit} per day`);
  const { cells, max } = heatmapCells(data.days, measure, opts.heatmapWeeks, opts.weekStartsOn);
  const hm = sec.createDiv({ cls: "tb-heatmap" });
  for (const c of cells) {
    const cell = hm.createDiv({ cls: `tb-cell tb-l${c.future ? "x" : level(c.count, max)}` });
    if (!c.future) cell.setAttr("aria-label", `${c.date}: ${fmtCount(c.count, measure)}`);
  }
  const foot = sec.createDiv({ cls: "tb-muted tb-small" });
  foot.setText(`Last ${opts.heatmapWeeks} weeks` + (st.bestDay ? ` \xB7 best day ${fmtCount(st.bestDay.count, measure)} on ${st.bestDay.date}` : ""));
}
function renderProjects(sec, data, opts, base) {
  sectionHeader(sec, "Projects", "book-open", `${base}/projects`);
  const rank = (phase) => phase === "finished" ? 1 : phase === "abandoned" ? 2 : 0;
  const projects = data.projects.filter((p) => (p.phase !== "finished" || opts.showFinishedProjects) && (p.phase !== "abandoned" || opts.showAbandonedProjects)).sort((a, b) => rank(a.phase) - rank(b.phase) || Number(b.starred) - Number(a.starred) || (b.lastUpdated ?? "").localeCompare(a.lastUpdated ?? ""));
  if (projects.length === 0) {
    sec.createDiv({ cls: "tb-empty", text: "No current projects. Start one on TrackBear." });
    return;
  }
  for (const p of projects) {
    const item = sec.createDiv({ cls: "tb-item" });
    const row = item.createDiv({ cls: "tb-row" });
    const title = row.createDiv({ cls: "tb-item-title" });
    if (p.starred) {
      const s = title.createSpan({ cls: "tb-star" });
      (0, import_obsidian.setIcon)(s, "star");
    }
    link(title, p.title, `${base}/projects/${p.id}`);
    row.createSpan({ cls: `tb-pill tb-phase-${p.phase.replace(/\s+/g, "-")}`, text: p.phase });
    const totals = Object.entries(p.totals ?? {}).filter(([, n]) => (n ?? 0) !== 0).map(([m, n]) => fmtCount(n ?? 0, m));
    const meta = item.createDiv({ cls: "tb-row tb-meta" });
    meta.createSpan({ text: totals.length ? totals.join(" \xB7 ") : "Nothing logged yet" });
    meta.createSpan({ text: relativeDay(p.lastUpdated) });
  }
}
function renderGoals(sec, data, opts, base) {
  sectionHeader(sec, "Goals", "target", `${base}/goals`);
  const goals = [...data.goals].sort((a, b) => Number(b.starred) - Number(a.starred) || a.title.localeCompare(b.title));
  if (goals.length === 0) {
    sec.createDiv({ cls: "tb-empty", text: "No goals yet. Set one on TrackBear." });
    return;
  }
  for (const g of goals) {
    const item = sec.createDiv({ cls: "tb-item" });
    const row = item.createDiv({ cls: "tb-row" });
    const title = row.createDiv({ cls: "tb-item-title" });
    if (g.starred) {
      const s = title.createSpan({ cls: "tb-star" });
      (0, import_obsidian.setIcon)(s, "star");
    }
    link(title, g.title, `${base}/goals/${g.id}`);
    const prog = goalProgress(g, data.tallies, opts.weekStartsOn);
    if (prog.kind === "target") {
      row.createSpan({ cls: "tb-meta", text: `${fmtCount(prog.total, prog.measure, false)} / ${fmtCount(prog.target, prog.measure)}` });
      bar(item, prog.percent, prog.complete);
      const bits = [`${Math.floor(prog.percent)}%`];
      if (prog.complete) bits.push("complete");
      else if (prog.ended) bits.push("ended");
      if (prog.daysLeft !== null && !prog.complete) bits.push(`${prog.daysLeft} ${prog.daysLeft === 1 ? "day" : "days"} left`);
      if (prog.perDayNeeded) bits.push(`${fmtCount(prog.perDayNeeded, prog.measure)}/day to finish`);
      item.createDiv({ cls: "tb-muted tb-small", text: bits.join(" \xB7 ") });
    } else if (prog.kind === "habit") {
      const streak = row.createSpan({ cls: "tb-pill tb-pill-streak", text: `${prog.currentStreak} streak` });
      if (prog.currentStreak === 0) streak.addClass("is-zero");
      const strip = item.createDiv({ cls: "tb-habit-strip" });
      for (const r of prog.ranges.slice(-21)) {
        const c = strip.createDiv({ cls: "tb-habit-cell" + (r.success ? " is-success" : "") + (r.current ? " is-current" : "") });
        c.setAttr("aria-label", `${r.start}${r.end !== r.start ? " \u2013 " + r.end : ""}: ${prog.measure ? fmtCount(r.total, prog.measure) : r.total + " entries"}`);
      }
      const bits = [cadenceLabel(prog.cadence), `longest ${prog.longestStreak}`];
      if (prog.currentRange) {
        bits.push(prog.threshold !== null && prog.measure ? `this period ${fmtCount(prog.currentRange.total, prog.measure, false)} / ${fmtCount(prog.threshold, prog.measure)}` : `this period ${prog.currentRange.success ? "done" : "not yet"}`);
      }
      item.createDiv({ cls: "tb-muted tb-small", text: bits.join(" \xB7 ") });
    } else {
      item.createDiv({ cls: "tb-muted tb-small", text: "Goal type not supported yet." });
    }
  }
}
function renderBoards(sec, data, opts, base) {
  sectionHeader(sec, "Leaderboards", "trophy", `${base}/leaderboards`);
  const boards = opts.hideEndedLeaderboards ? data.boards.filter((b) => !isBoardEnded(b.board)) : data.boards;
  if (boards.length === 0) {
    const hidden = (data.hiddenBoards ?? 0) + (data.boards.length - boards.length);
    sec.createDiv({ cls: "tb-empty", text: hidden ? `No active leaderboards. ${hidden} completed ${hidden === 1 ? "board is" : "boards are"} hidden.` : "You are not on any leaderboards." });
    return;
  }
  for (const b of boards) {
    const item = sec.createDiv({ cls: "tb-item" });
    const row = item.createDiv({ cls: "tb-row" });
    const title = row.createDiv({ cls: "tb-item-title" });
    if (b.board.starred) {
      const s = title.createSpan({ cls: "tb-star" });
      (0, import_obsidian.setIcon)(s, "star");
    }
    link(title, b.board.title, `${base}/leaderboards/${b.board.uuid}`);
    const unit = b.board.individualGoalMode ? "individual goals" : MEASURE_LABEL[b.measure]?.[1] ?? b.measure;
    row.createSpan({ cls: "tb-meta", text: `${unit} \xB7 ${b.standings.length} ${b.standings.length === 1 ? "person" : "people"}` });
    if (b.board.startDate || b.board.endDate) {
      item.createDiv({ cls: "tb-muted tb-small", text: `${b.board.startDate ?? "\u2026"} \u2192 ${b.board.endDate ?? "ongoing"}` });
    }
    if (b.error) {
      item.createDiv({ cls: "tb-error tb-small", text: b.error });
      continue;
    }
    const goal = !b.board.individualGoalMode ? b.board.goal?.[b.measure] : void 0;
    if (goal) {
      const sum = b.standings.reduce((s, x) => s + x.total, 0);
      if (b.board.fundraiserMode) {
        item.createDiv({ cls: "tb-small", text: `Together: ${fmtCount(sum, b.measure)} of ${fmtCount(goal, b.measure)}` });
        bar(item, sum / goal * 100, sum >= goal);
      }
    }
    const table = item.createDiv({ cls: "tb-standings" });
    const myIdx = b.standings.findIndex((s) => s.id === b.myParticipantId);
    const show = /* @__PURE__ */ new Set();
    for (let i = 0; i < Math.min(5, b.standings.length); i++) show.add(i);
    if (myIdx >= 0) show.add(myIdx);
    let lastShown = -1;
    b.standings.forEach((s, i) => {
      if (!show.has(i)) return;
      if (lastShown >= 0 && i > lastShown + 1) table.createDiv({ cls: "tb-standing tb-gap", text: "\u22EF" });
      lastShown = i;
      const r = table.createDiv({ cls: "tb-standing" + (i === myIdx ? " is-me" : "") });
      r.createSpan({ cls: "tb-rank", text: String(i + 1) });
      const name = r.createSpan({ cls: "tb-name" });
      const dot = name.createSpan({ cls: "tb-dot" });
      if (s.color) dot.style.backgroundColor = s.color;
      name.createSpan({ text: i === myIdx ? `${s.name} (you)` : s.name });
      const val = s.goal && b.board.individualGoalMode ? `${Math.floor(s.total / s.goal * 100)}%` : fmtCount(s.total, b.measure, false);
      r.createSpan({ cls: "tb-total", text: val });
    });
  }
}

// src/api.ts
var TrackBearError = class extends Error {
  constructor(message, status, code) {
    super(message);
    this.status = status;
    this.code = code;
  }
};
var TrackBearApi = class {
  constructor(baseUrl, apiKey) {
    this.baseUrl = baseUrl;
    this.apiKey = apiKey;
  }
  get(path) {
    return this.request("GET", path);
  }
  async request(method, path, payload) {
    if (!this.apiKey) throw new TrackBearError("Add your TrackBear API key in the plugin settings.");
    const url = this.baseUrl.replace(/\/+$/, "") + "/api/v1" + path;
    let res;
    try {
      res = await (0, import_obsidian2.requestUrl)({
        url,
        method,
        headers: { Authorization: `Bearer ${this.apiKey.trim()}`, Accept: "application/json" },
        contentType: payload === void 0 ? void 0 : "application/json",
        body: payload === void 0 ? void 0 : JSON.stringify(payload),
        throw: false
      });
    } catch (err) {
      throw new TrackBearError(`Couldn't reach TrackBear (${err.message}).`);
    }
    let body = null;
    try {
      body = res.json;
    } catch {
    }
    if (res.status === 401 || res.status === 403) {
      throw new TrackBearError("TrackBear rejected the API key. Check it in settings.", res.status, body && !body.success ? body.error.code : void 0);
    }
    if (res.status === 429) {
      throw new TrackBearError("TrackBear is rate limiting requests. Try again in a minute.", 429);
    }
    if (!body || res.status >= 400 || !body.success) {
      const msg = body && !body.success ? body.error.message : `HTTP ${res.status}`;
      throw new TrackBearError(`TrackBear request failed: ${msg}`, res.status);
    }
    return body.data;
  }
  /**
   * Log progress. With setTotal, TrackBear treats `count` as the project's new
   * running total for that measure and records the difference.
   */
  createTally(payload) {
    return this.request("POST", "/tally", payload);
  }
  ping() {
    return this.get("/ping/api-token");
  }
  projects() {
    return this.get("/project");
  }
  goals() {
    return this.get("/goal");
  }
  tallies() {
    return this.get("/tally");
  }
  days() {
    return this.get("/stats/days");
  }
  leaderboards() {
    return this.get("/leaderboard");
  }
  participants(uuid) {
    return this.get(`/leaderboard/${encodeURIComponent(uuid)}/participants`);
  }
  myParticipation(uuid) {
    return this.get(`/leaderboard/${encodeURIComponent(uuid)}/me`);
  }
  async fetchAll(maxBoards, hideEndedBoards = false) {
    const [projects, goals, tallies, days, boards] = await Promise.all([
      this.projects(),
      this.goals(),
      this.tallies(),
      this.days(),
      this.leaderboards()
    ]);
    const visible = hideEndedBoards ? boards.filter((b) => !isBoardEnded(b)) : boards;
    const sorted = [...visible].sort((a, b) => Number(b.starred) - Number(a.starred) || (b.startDate ?? "").localeCompare(a.startDate ?? ""));
    const chosen = sorted.slice(0, Math.max(0, maxBoards));
    const withStandings = [];
    for (const board of chosen) {
      withStandings.push(await this.boardStandings(board));
    }
    return { fetchedAt: Date.now(), projects, goals, tallies, days, boards: withStandings, hiddenBoards: boards.length - visible.length };
  }
  async boardStandings(board) {
    const measure = Object.keys(board.goal ?? {})[0] ?? board.measures[0] ?? "word";
    try {
      const [participants, me] = await Promise.all([
        this.participants(board.uuid),
        this.myParticipation(board.uuid).catch(() => null)
      ]);
      const standings = participants.map((p) => {
        const m = board.individualGoalMode && p.goal ? p.goal.measure : measure;
        const total = p.tallies.filter((t) => t.measure === m).filter((t) => (!board.startDate || t.date >= board.startDate) && (!board.endDate || t.date <= board.endDate)).reduce((sum, t) => sum + t.count, 0);
        return {
          id: p.id,
          name: p.displayName || "Anonymous",
          color: p.color,
          total,
          goal: board.individualGoalMode ? p.goal?.count ?? null : board.goal?.[measure] ?? null
        };
      }).sort((a, b) => b.total - a.total);
      return { board, measure, myParticipantId: me?.id ?? null, standings };
    } catch (err) {
      return { board, measure, myParticipantId: null, standings: [], error: err.message };
    }
  }
};

// src/settings.ts
var import_obsidian3 = require("obsidian");
var DEFAULT_SETTINGS = {
  apiKey: "",
  baseUrl: "https://trackbear.app",
  refreshMinutes: 15,
  measure: "auto",
  weekStartsOn: 0,
  heatmapWeeks: 20,
  maxLeaderboards: 5,
  showFinishedProjects: true,
  showAbandonedProjects: false,
  hideEndedLeaderboards: true,
  settingsVersion: 2,
  showStatusBar: true,
  projectProperty: "trackbear",
  defaultProjectId: null,
  wordCountProperty: "words",
  autoSyncMinutes: 0,
  countExistingWords: false,
  onlyLogIncreases: false,
  syncNote: "Synced from Obsidian",
  syncTags: "",
  lastProjectId: null,
  baselines: {}
};
var TrackBearSettingTab = class extends import_obsidian3.PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
  }
  display() {
    const { containerEl } = this;
    containerEl.empty();
    const s = this.plugin.settings;
    const save = async (refresh = false) => {
      await this.plugin.saveSettings();
      if (refresh) void this.plugin.refresh();
      else this.plugin.notify();
    };
    const keyDesc = createFragment((f) => {
      f.appendText("Create one on TrackBear under ");
      const a = f.createEl("a", { text: "Settings \u2192 API keys", href: "https://trackbear.app/account/api-keys" });
      a.setAttr("target", "_blank");
      f.appendText(`. It starts with "tb." and is stored in this vault's plugin data.`);
    });
    new import_obsidian3.Setting(containerEl).setName("API key").setDesc(keyDesc).addText((t) => {
      t.inputEl.type = "password";
      t.inputEl.addClass("tb-key-input");
      t.setPlaceholder("tb.xxxxxxxxxxxxxxxx").setValue(s.apiKey).onChange(async (v) => {
        s.apiKey = v.trim();
        await this.plugin.saveSettings();
      });
    }).addButton((b) => b.setButtonText("Test").onClick(async () => {
      if (!s.apiKey) {
        new import_obsidian3.Notice("Enter an API key first.");
        return;
      }
      b.setDisabled(true);
      try {
        await new TrackBearApi(s.baseUrl, s.apiKey).ping();
        new import_obsidian3.Notice("TrackBear: connected.");
        void this.plugin.refresh();
      } catch (err) {
        new import_obsidian3.Notice(`TrackBear: ${err.message}`);
      } finally {
        b.setDisabled(false);
      }
    }));
    new import_obsidian3.Setting(containerEl).setName("Auto-refresh").setDesc("Minutes between automatic refreshes. Set 0 to refresh only on demand.").addText((t) => t.setValue(String(s.refreshMinutes)).onChange(async (v) => {
      const n = Number(v);
      if (Number.isFinite(n) && n >= 0) {
        s.refreshMinutes = n;
        await this.plugin.saveSettings();
        this.plugin.scheduleRefresh();
      }
    }));
    new import_obsidian3.Setting(containerEl).setName("Measure for stats").setDesc("What the stats cards and heatmap count. Automatic picks the measure you log most.").addDropdown((d) => d.addOptions({ auto: "Automatic", word: "Words", time: "Time", page: "Pages", chapter: "Chapters", scene: "Scenes", line: "Lines" }).setValue(s.measure).onChange(async (v) => {
      s.measure = v;
      await save();
    }));
    new import_obsidian3.Setting(containerEl).setName("Week starts on").setDesc("Match your TrackBear setting so weekly totals and habit goals line up.").addDropdown((d) => d.addOptions({ "0": "Sunday", "1": "Monday", "6": "Saturday" }).setValue(String(s.weekStartsOn)).onChange(async (v) => {
      s.weekStartsOn = Number(v);
      await save();
    }));
    new import_obsidian3.Setting(containerEl).setName("Heatmap weeks").addSlider((sl) => sl.setLimits(4, 52, 1).setValue(s.heatmapWeeks).setDynamicTooltip().onChange(async (v) => {
      s.heatmapWeeks = v;
      await save();
    }));
    new import_obsidian3.Setting(containerEl).setName("Leaderboards to show").setDesc("Starred boards come first. Each board is one extra request per refresh.").addSlider((sl) => sl.setLimits(0, 20, 1).setValue(s.maxLeaderboards).setDynamicTooltip().onChange(async (v) => {
      s.maxLeaderboards = v;
      await this.plugin.saveSettings();
    }));
    new import_obsidian3.Setting(containerEl).setName("Hide completed leaderboards").setDesc(`Hide boards whose end date has passed, like TrackBear's "Finished leaderboards" list. Boards without an end date always show.`).addToggle((t) => t.setValue(s.hideEndedLeaderboards).onChange(async (v) => {
      s.hideEndedLeaderboards = v;
      await save(true);
    }));
    new import_obsidian3.Setting(containerEl).setName("Show finished projects").setDesc("Projects marked Finished on TrackBear. They're listed after your active projects.").addToggle((t) => t.setValue(s.showFinishedProjects).onChange(async (v) => {
      s.showFinishedProjects = v;
      await save();
    }));
    new import_obsidian3.Setting(containerEl).setName("Show abandoned projects").addToggle((t) => t.setValue(s.showAbandonedProjects).onChange(async (v) => {
      s.showAbandonedProjects = v;
      await save();
    }));
    new import_obsidian3.Setting(containerEl).setName("Show today's count in the status bar").addToggle((t) => t.setValue(s.showStatusBar).onChange(async (v) => {
      s.showStatusBar = v;
      await save();
    }));
    new import_obsidian3.Setting(containerEl).setName("Server URL").setDesc("Change only if you self-host TrackBear.").addText((t) => t.setPlaceholder(DEFAULT_SETTINGS.baseUrl).setValue(s.baseUrl).onChange(async (v) => {
      s.baseUrl = v.trim() || DEFAULT_SETTINGS.baseUrl;
      await this.plugin.saveSettings();
    }));
    new import_obsidian3.Setting(containerEl).setName("Logging from your vault").setHeading();
    containerEl.createDiv({ cls: "setting-item-description tb-settings-note" }).setText(
      `Link a note to a project by adding a property to its frontmatter, for example "trackbear: The Salt Orchard" (the project title or its ID). A note's word count comes from its word count property when it has one, otherwise from its text. Syncing logs the words you've added to linked notes since the last sync. You can also log progress by hand with the "Log progress" command.`
    );
    new import_obsidian3.Setting(containerEl).setName("Project property").setDesc("Frontmatter property that links a note to a TrackBear project.").addText((t) => t.setPlaceholder("trackbear").setValue(s.projectProperty).onChange(async (v) => {
      s.projectProperty = v.trim() || DEFAULT_SETTINGS.projectProperty;
      await this.plugin.saveSettings();
    }));
    const projects = this.plugin.data?.projects ?? [];
    const defSetting = new import_obsidian3.Setting(containerEl).setName("Default project").setDesc(projects.length ? `When you add an empty project property to a note, it's filled in with this project. The "Link note to TrackBear project" command also suggests it first.` : "Add your API key and refresh to choose a default project.");
    if (projects.length) {
      const inactive = /* @__PURE__ */ new Set(["finished", "abandoned"]);
      const sorted = [...projects].sort((a, b) => Number(inactive.has(a.phase)) - Number(inactive.has(b.phase)) || a.title.localeCompare(b.title));
      defSetting.addDropdown((d) => {
        d.addOption("", "None (leave the property empty)");
        for (const p2 of sorted) d.addOption(String(p2.id), inactive.has(p2.phase) ? `${p2.title} (${p2.phase})` : p2.title);
        const current = s.defaultProjectId !== null && projects.some((p2) => p2.id === s.defaultProjectId) ? String(s.defaultProjectId) : "";
        d.setValue(current).onChange(async (v) => {
          s.defaultProjectId = v === "" ? null : Number(v);
          await this.plugin.saveSettings();
        });
      });
    }
    new import_obsidian3.Setting(containerEl).setName("Check project links").setDesc("See every note with a project property and whether it matches a TrackBear project.").addButton((b) => b.setButtonText("Check links").onClick(() => this.plugin.openLinkCheck()));
    new import_obsidian3.Setting(containerEl).setName("Word count property").setDesc("Frontmatter property holding a note's word count, for example one kept up to date by another plugin. Notes without it, or with a value that isn't a number, are counted from their text. Leave blank to always count the text.").addText((t) => t.setPlaceholder("words").setValue(s.wordCountProperty).onChange(async (v) => {
      s.wordCountProperty = v.trim();
      await this.plugin.saveSettings();
    }));
    new import_obsidian3.Setting(containerEl).setName("Auto-sync linked notes").setDesc("Minutes between automatic syncs. Set 0 to sync only when you run the command.").addText((t) => t.setValue(String(s.autoSyncMinutes)).onChange(async (v) => {
      const n = Number(v);
      if (Number.isFinite(n) && n >= 0) {
        s.autoSyncMinutes = n;
        await this.plugin.saveSettings();
        this.plugin.scheduleAutoSync();
      }
    }));
    new import_obsidian3.Setting(containerEl).setName("Count existing words when a note is first linked").setDesc("Off: only words written after linking are logged, so text already counted on TrackBear isn't counted twice. On: the note's full word count is logged on its first sync.").addToggle((t) => t.setValue(s.countExistingWords).onChange(async (v) => {
      s.countExistingWords = v;
      await this.plugin.saveSettings();
    }));
    new import_obsidian3.Setting(containerEl).setName("Only log increases").setDesc("Off: deleting words logs a negative count, like TrackBear's own net tracking. On: deletions are ignored.").addToggle((t) => t.setValue(s.onlyLogIncreases).onChange(async (v) => {
      s.onlyLogIncreases = v;
      await this.plugin.saveSettings();
    }));
    new import_obsidian3.Setting(containerEl).setName("Note for synced progress").addText((t) => t.setValue(s.syncNote).onChange(async (v) => {
      s.syncNote = v;
      await this.plugin.saveSettings();
    }));
    new import_obsidian3.Setting(containerEl).setName("Tags for synced progress").setDesc("Optional, comma-separated.").addText((t) => t.setPlaceholder("obsidian").setValue(s.syncTags).onChange(async (v) => {
      s.syncTags = v;
      await this.plugin.saveSettings();
    }));
    new import_obsidian3.Setting(containerEl).setName("Reset sync history").setDesc(`Forget the last-synced word count of ${Object.keys(s.baselines).length} tracked notes. The next sync starts tracking them fresh.`).addButton((b) => b.setButtonText("Reset").setWarning().onClick(async () => {
      s.baselines = {};
      await this.plugin.saveSettings();
      new import_obsidian3.Notice("TrackBear: sync history reset.");
      this.display();
    }));
    new import_obsidian3.Setting(containerEl).setName("Embedding in notes").setHeading();
    const p = containerEl.createDiv({ cls: "setting-item-description" });
    p.createEl("p", { text: "Add a trackbear code block to any note. It renders in Reading view and Live Preview:" });
    p.createEl("pre").createEl("code", { text: "```trackbear\nshow: stats, goals\nmeasure: word\n```" });
    p.createEl("p", { text: "show accepts any of: stats, projects, goals, leaderboards (default: all)." });
  }
};

// src/view.ts
var import_obsidian4 = require("obsidian");
var VIEW_TYPE_TRACKBEAR = "trackbear-stats-view";
var TABS = [
  { id: "all", label: "All" },
  { id: "stats", label: "Stats" },
  { id: "projects", label: "Projects" },
  { id: "goals", label: "Goals" },
  { id: "leaderboards", label: "Boards" }
];
var TrackBearView = class extends import_obsidian4.ItemView {
  constructor(leaf, plugin) {
    super(leaf);
    this.plugin = plugin;
    this.tab = "all";
    this.unsubscribe = null;
    this.ticker = null;
  }
  getViewType() {
    return VIEW_TYPE_TRACKBEAR;
  }
  getDisplayText() {
    return "TrackBear";
  }
  getIcon() {
    return "paw-print";
  }
  async onOpen() {
    this.unsubscribe = this.plugin.subscribe(() => this.render());
    this.ticker = window.setInterval(() => this.updateTimestamp(), 3e4);
    this.registerInterval(this.ticker);
    this.render();
    if (!this.plugin.data && !this.plugin.loading) void this.plugin.refresh();
  }
  async onClose() {
    this.unsubscribe?.();
  }
  updateTimestamp() {
    const el = this.contentEl.querySelector(".tb-updated");
    if (el) el.textContent = this.plugin.statusText();
  }
  render() {
    const root = this.contentEl;
    root.empty();
    root.addClass("trackbear-view");
    const header = root.createDiv({ cls: "tb-header" });
    const brand = header.createDiv({ cls: "tb-brand" });
    (0, import_obsidian4.setIcon)(brand.createSpan({ cls: "tb-brand-icon" }), "paw-print");
    brand.createSpan({ text: "TrackBear", cls: "tb-brand-name" });
    const right = header.createDiv({ cls: "tb-header-right" });
    right.createSpan({ cls: "tb-updated", text: this.plugin.statusText() });
    const log = right.createEl("button", { cls: "clickable-icon", attr: { "aria-label": "Log progress" } });
    (0, import_obsidian4.setIcon)(log, "plus-circle");
    log.onclick = () => this.plugin.openLogModal();
    const btn = right.createEl("button", { cls: "clickable-icon tb-refresh", attr: { "aria-label": "Refresh" } });
    (0, import_obsidian4.setIcon)(btn, "refresh-cw");
    if (this.plugin.loading) btn.addClass("is-loading");
    btn.onclick = () => void this.plugin.refresh();
    const tabs = root.createDiv({ cls: "tb-tabs" });
    for (const t of TABS) {
      const b = tabs.createEl("button", { text: t.label, cls: "tb-tab" + (t.id === this.tab ? " is-active" : "") });
      b.onclick = () => {
        this.tab = t.id;
        this.render();
      };
    }
    const body = root.createDiv({ cls: "tb-body" });
    const s = this.plugin.settings;
    if (!s.apiKey) {
      const e = body.createDiv({ cls: "tb-empty tb-setup" });
      e.createEl("p", { text: "Connect your TrackBear account to see your stats here." });
      e.createEl("p", { cls: "tb-muted", text: "Create an API key on TrackBear under Settings \u2192 API keys, then paste it into this plugin's settings." });
      const open = e.createEl("button", { text: "Open settings", cls: "mod-cta" });
      open.onclick = () => this.plugin.openSettings();
      return;
    }
    if (this.plugin.error) {
      body.createDiv({ cls: "tb-error", text: this.plugin.error });
    }
    if (!this.plugin.data) {
      if (this.plugin.loading) body.createDiv({ cls: "tb-empty", text: "Loading your stats\u2026" });
      return;
    }
    renderDashboard(body, this.plugin.data, optionsFromSettings(s, this.tab === "all" ? ALL_SECTIONS : [this.tab]));
  }
};

// src/log-modal.ts
var import_obsidian5 = require("obsidian");
var MEASURE_OPTIONS = {
  word: "Words",
  time: "Time (minutes)",
  page: "Pages",
  chapter: "Chapters",
  scene: "Scenes",
  line: "Lines"
};
var INACTIVE = /* @__PURE__ */ new Set(["finished", "abandoned"]);
var LogProgressModal = class extends import_obsidian5.Modal {
  constructor(app, plugin, opts = {}) {
    super(app);
    this.plugin = plugin;
    this.opts = opts;
    this.projectId = null;
    this.measure = "word";
    this.mode = "add";
    this.count = "";
    this.date = fmtDate(/* @__PURE__ */ new Date());
    this.note = "";
    this.tags = "";
    this.errorEl = null;
    this.submitting = false;
    if (opts.count !== void 0) this.count = String(opts.count);
    if (opts.note) this.note = opts.note;
    this.projectId = opts.projectId ?? plugin.settings.lastProjectId ?? null;
  }
  async onOpen() {
    this.titleEl.setText("Log progress to TrackBear");
    this.modalEl.addClass("tb-log-modal");
    if (!this.plugin.data) {
      this.contentEl.createDiv({ cls: "tb-muted", text: "Loading your projects\u2026" });
      await this.plugin.refresh();
    }
    this.render();
  }
  onClose() {
    this.contentEl.empty();
  }
  projects() {
    const all = this.plugin.data?.projects ?? [];
    return [...all].sort((a, b) => Number(INACTIVE.has(a.phase)) - Number(INACTIVE.has(b.phase)) || Number(b.starred) - Number(a.starred) || (b.lastUpdated ?? "").localeCompare(a.lastUpdated ?? ""));
  }
  render() {
    const { contentEl } = this;
    contentEl.empty();
    const projects = this.projects();
    if (projects.length === 0) {
      contentEl.createDiv({ cls: "tb-error", text: this.plugin.error ?? "No TrackBear projects found. Create one on TrackBear first." });
      return;
    }
    if (!this.projectId || !projects.some((p) => p.id === this.projectId)) this.projectId = projects[0].id;
    new import_obsidian5.Setting(contentEl).setName("Project").addDropdown((d) => {
      for (const p of projects) d.addOption(String(p.id), INACTIVE.has(p.phase) ? `${p.title} (${p.phase})` : p.title);
      d.setValue(String(this.projectId)).onChange((v) => {
        this.projectId = Number(v);
        this.render();
      });
    });
    new import_obsidian5.Setting(contentEl).setName("Measure").addDropdown((d) => d.addOptions(MEASURE_OPTIONS).setValue(this.measure).onChange((v) => {
      this.measure = v;
      this.render();
    }));
    const project = projects.find((p) => p.id === this.projectId);
    const currentTotal = project ? project.totals?.[this.measure] ?? 0 : 0;
    new import_obsidian5.Setting(contentEl).setName("Type").setDesc(this.mode === "add" ? "Adds this amount to the project." : `Sets the project's running total. TrackBear logs the difference from ${fmtCount(currentTotal, this.measure)}.`).addDropdown((d) => d.addOptions({ add: "Add progress", total: "Set new total" }).setValue(this.mode).onChange((v) => {
      this.mode = v;
      this.render();
    }));
    const countSetting = new import_obsidian5.Setting(contentEl).setName(this.mode === "add" ? "Amount" : "New total").addText((t) => {
      t.inputEl.type = "number";
      t.inputEl.step = "1";
      t.setValue(this.count).onChange((v) => {
        this.count = v;
        this.clearError();
      });
      window.setTimeout(() => t.inputEl.focus(), 0);
    });
    if (this.opts.source) countSetting.setDesc(this.opts.source);
    if (this.mode === "total" && this.measure === "word" && this.projectId) {
      const linked = this.plugin.sync.linkedFiles(this.projectId);
      if (linked.length > 0) {
        countSetting.addButton((b) => b.setButtonText(`Use linked notes (${linked.length})`).setTooltip("Total word count of all notes linked to this project").onClick(async () => {
          const total = await this.plugin.sync.totalWords(linked);
          this.count = String(total);
          this.render();
        }));
      }
    }
    new import_obsidian5.Setting(contentEl).setName("Date").addText((t) => {
      t.inputEl.type = "date";
      t.setValue(this.date).onChange((v) => {
        this.date = v;
      });
    });
    new import_obsidian5.Setting(contentEl).setName("Note").setDesc("Optional").addText((t) => t.setPlaceholder("Finished chapter 3").setValue(this.note).onChange((v) => {
      this.note = v;
    }));
    new import_obsidian5.Setting(contentEl).setName("Tags").setDesc("Optional, comma-separated. New tags are created.").addText((t) => t.setPlaceholder("sprint, morning").setValue(this.tags).onChange((v) => {
      this.tags = v;
    }));
    this.errorEl = contentEl.createDiv({ cls: "tb-error" });
    this.errorEl.hide();
    new import_obsidian5.Setting(contentEl).addButton((b) => b.setButtonText("Cancel").onClick(() => this.close())).addButton((b) => b.setButtonText("Log").setCta().onClick(() => void this.submit()));
    contentEl.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !(e.target instanceof HTMLTextAreaElement)) {
        e.preventDefault();
        void this.submit();
      }
    });
  }
  showError(msg) {
    if (this.errorEl) {
      this.errorEl.setText(msg);
      this.errorEl.show();
    }
  }
  clearError() {
    this.errorEl?.hide();
  }
  async submit() {
    if (this.submitting) return;
    const n = Number(this.count);
    if (this.count.trim() === "" || !Number.isInteger(n)) {
      this.showError("Enter a whole number.");
      return;
    }
    if (this.mode === "add" && n === 0) {
      this.showError("Enter an amount other than 0.");
      return;
    }
    if (this.mode === "total" && n < 0) {
      this.showError("A total can't be negative.");
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(this.date)) {
      this.showError("Pick a date.");
      return;
    }
    if (!this.projectId) {
      this.showError("Pick a project.");
      return;
    }
    this.submitting = true;
    const s = this.plugin.settings;
    try {
      const tally = await new TrackBearApi(s.baseUrl, s.apiKey).createTally({
        date: this.date,
        measure: this.measure,
        count: n,
        setTotal: this.mode === "total",
        note: this.note.trim(),
        workId: this.projectId,
        tags: this.tags.split(",").map((t) => t.trim()).filter(Boolean)
      });
      s.lastProjectId = this.projectId;
      await this.plugin.saveSettings();
      const title = this.projects().find((p) => p.id === this.projectId)?.title ?? "project";
      new import_obsidian5.Notice(`TrackBear: logged ${fmtCount(tally.count, this.measure)} to ${title}.`);
      this.close();
      void this.plugin.refresh();
    } catch (err) {
      this.showError(err.message);
    } finally {
      this.submitting = false;
    }
  }
};

// src/sync.ts
var import_obsidian7 = require("obsidian");

// src/wordcount.ts
function parseCountProperty(raw) {
  if (Array.isArray(raw)) raw = raw[0];
  if (typeof raw === "number") return Number.isFinite(raw) && raw >= 0 ? Math.round(raw) : null;
  if (typeof raw === "string") {
    const cleaned = raw.trim().replace(/[\s,_\u00a0\u202f']/g, "");
    if (!/^\d+(\.\d+)?$/.test(cleaned)) return null;
    return Math.round(Number(cleaned));
  }
  return null;
}
function countWords(markdown) {
  let text = markdown;
  text = text.replace(/^---\r?\n[\s\S]*?\r?\n(---|\.\.\.)\s*(\r?\n|$)/, "");
  text = text.replace(/%%[\s\S]*?%%/g, " ");
  text = text.replace(/<!--[\s\S]*?-->/g, " ");
  text = text.replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1");
  text = text.replace(/!\[\[[^\]]*\]\]/g, " ");
  text = text.replace(/\[\[([^\]|]*\|)?([^\]]*)\]\]/g, "$2");
  text = text.replace(/<\/?[a-zA-Z][^>]*>/g, " ");
  const cjk = /[぀-ヿ㐀-䶿一-鿿豈-﫿가-힯]/g;
  const cjkCount = (text.match(cjk) ?? []).length;
  text = text.replace(cjk, " ");
  const words = text.match(/[\p{L}\p{N}][\p{L}\p{N}'’\-_.]*/gu) ?? [];
  return words.length + cjkCount;
}

// src/links.ts
var import_obsidian6 = require("obsidian");
var INACTIVE2 = /* @__PURE__ */ new Set(["finished", "abandoned"]);
function resolveLink(value, projects) {
  const v = value.replace(/^#/, "").trim();
  if (!v) return { state: "empty" };
  if (!projects) return { state: "not-loaded", value: v };
  let matches;
  if (/^\d+$/.test(v)) {
    matches = projects.filter((p) => p.id === Number(v));
    if (matches.length === 0) matches = projects.filter((p) => p.title.trim() === v);
  } else {
    const lower = v.toLowerCase();
    matches = projects.filter((p) => p.title.trim().toLowerCase() === lower);
  }
  if (matches.length === 0) return { state: "not-found", value: v };
  if (matches.length > 1) return { state: "ambiguous", value: v, matches };
  return { state: "ok", project: matches[0], inactive: INACTIVE2.has(matches[0].phase) };
}
function linkValueFor(project, projects) {
  const lower = project.title.trim().toLowerCase();
  const dupes = projects.filter((p) => p.title.trim().toLowerCase() === lower).length;
  return dupes > 1 || /^\d+$/.test(project.title.trim()) ? project.id : project.title;
}
function describeStatus(s) {
  switch (s.state) {
    case "ok":
      return s.inactive ? `Linked to ${s.project.title} (${s.project.phase})` : `Linked to ${s.project.title}`;
    case "empty":
      return "No project chosen";
    case "not-found":
      return `No TrackBear project matches "${s.value}"`;
    case "ambiguous":
      return `"${s.value}" matches ${s.matches.length} projects. Use the project ID instead.`;
    case "not-loaded":
      return "Projects not loaded yet";
  }
}
var NoteLinks = class {
  constructor(plugin) {
    this.plugin = plugin;
    /** files whose frontmatter had the project property last time we looked */
    this.hadProperty = /* @__PURE__ */ new Map();
  }
  get app() {
    return this.plugin.app;
  }
  get prop() {
    return this.plugin.settings.projectProperty;
  }
  /** undefined = property absent; '' = present but empty. */
  rawValue(file) {
    const fm = this.app.metadataCache.getFileCache(file)?.frontmatter;
    if (!fm || !(this.prop in fm)) return void 0;
    const raw = fm[this.prop];
    const first = Array.isArray(raw) ? raw[0] : raw;
    return first === void 0 || first === null ? "" : String(first).trim();
  }
  status(file) {
    const v = this.rawValue(file);
    if (v === void 0) return null;
    return resolveLink(v, this.plugin.data?.projects ?? null);
  }
  async setProject(file, project) {
    const value = linkValueFor(project, this.plugin.data?.projects ?? [project]);
    await this.app.fileManager.processFrontMatter(file, (fm) => {
      fm[this.prop] = value;
    });
    this.hadProperty.set(file.path, true);
  }
  // ----- default value when the property is added -----
  /** Record which notes already have the property, so later additions can be detected. */
  snapshot() {
    this.hadProperty.clear();
    for (const f of this.app.vault.getMarkdownFiles()) this.hadProperty.set(f.path, this.rawValue(f) !== void 0);
  }
  onRename(oldPath, newPath) {
    const had = this.hadProperty.get(oldPath);
    this.hadProperty.delete(oldPath);
    if (had !== void 0) this.hadProperty.set(newPath, had);
  }
  /**
   * Called when a note's metadata changes. If the project property was just
   * added and left empty, fill in the default project. Clearing an existing
   * value is left alone, so you can type a different one.
   */
  async onMetadataChanged(file) {
    const value = this.rawValue(file);
    const had = this.hadProperty.get(file.path) ?? false;
    this.hadProperty.set(file.path, value !== void 0);
    if (value !== "" || had) return;
    const def = this.defaultProject();
    if (!def) return;
    await this.setProject(file, def);
    new import_obsidian6.Notice(`TrackBear: linked ${file.basename} to ${def.title}.`);
  }
  defaultProject() {
    const id = this.plugin.settings.defaultProjectId;
    if (id === null) return null;
    return this.plugin.data?.projects.find((p) => p.id === id) ?? null;
  }
};
var ProjectPicker = class extends import_obsidian6.FuzzySuggestModal {
  constructor(app, projects, onPick, placeholder = "Choose a TrackBear project", firstId = null) {
    super(app);
    this.projects = projects;
    this.onPick = onPick;
    this.firstId = firstId;
    this.setPlaceholder(placeholder);
  }
  getItems() {
    return [...this.projects].sort((a, b) => Number(b.id === this.firstId) - Number(a.id === this.firstId) || Number(INACTIVE2.has(a.phase)) - Number(INACTIVE2.has(b.phase)) || Number(b.starred) - Number(a.starred) || a.title.localeCompare(b.title));
  }
  getItemText(p) {
    return p.title;
  }
  renderSuggestion(m, el) {
    super.renderSuggestion(m, el);
    el.createSpan({ cls: "tb-suggest-meta", text: ` \xB7 ${m.item.phase} \xB7 #${m.item.id}` });
  }
  onChooseItem(p) {
    void this.onPick(p);
  }
};
var LinkCheckModal = class extends import_obsidian6.Modal {
  constructor(app, plugin) {
    super(app);
    this.plugin = plugin;
  }
  async onOpen() {
    this.titleEl.setText("TrackBear project links");
    this.modalEl.addClass("tb-check-modal");
    if (!this.plugin.data) {
      this.contentEl.setText("Loading your projects\u2026");
      await this.plugin.refresh();
    }
    this.render();
  }
  onClose() {
    this.contentEl.empty();
  }
  render() {
    const { contentEl } = this;
    contentEl.empty();
    const projects = this.plugin.data?.projects;
    if (!projects) {
      contentEl.createDiv({ cls: "tb-error", text: this.plugin.error ?? "Couldn't load your TrackBear projects." });
      return;
    }
    const rows = this.app.vault.getMarkdownFiles().map((file) => ({ file, status: this.plugin.links.status(file) })).filter((r) => r.status !== null);
    const problems = rows.filter((r) => r.status.state !== "ok");
    const ok = rows.filter((r) => r.status.state === "ok");
    const prop = this.plugin.settings.projectProperty;
    const summary = contentEl.createDiv({ cls: "tb-check-summary" });
    if (rows.length === 0) {
      summary.setText(`No notes have a "${prop}" property yet. Use "Link note to TrackBear project" to add one.`);
      return;
    }
    summary.setText(problems.length ? `${problems.length} of ${rows.length} linked notes need attention.` : `All ${rows.length} linked notes match a TrackBear project.`);
    const list = contentEl.createDiv({ cls: "tb-check-list" });
    for (const r of [...problems, ...ok].sort((a, b) => Number(a.status.state === "ok") - Number(b.status.state === "ok") || a.file.path.localeCompare(b.file.path))) {
      const row = list.createDiv({ cls: `tb-check-row is-${r.status.state}` });
      const icon = row.createSpan({ cls: "tb-check-icon" });
      (0, import_obsidian6.setIcon)(icon, r.status.state === "ok" ? "check-circle" : "alert-triangle");
      const main = row.createDiv({ cls: "tb-check-main" });
      const name = main.createEl("a", { text: r.file.basename, cls: "tb-check-file" });
      name.onclick = () => {
        void this.app.workspace.getLeaf(false).openFile(r.file);
        this.close();
      };
      main.createDiv({ cls: "tb-muted tb-small", text: describeStatus(r.status) });
      const fix = row.createEl("button", { text: r.status.state === "ok" ? "Change" : "Fix" });
      fix.onclick = () => new ProjectPicker(this.app, projects, async (p) => {
        await this.plugin.links.setProject(r.file, p);
        window.setTimeout(() => this.render(), 300);
      }).open();
    }
  }
};

// src/sync.ts
var NoteSync = class {
  constructor(plugin) {
    this.plugin = plugin;
    this.running = false;
  }
  get app() {
    return this.plugin.app;
  }
  /** Reads the project a note is linked to from its frontmatter. */
  linkedValue(file) {
    const fm = this.app.metadataCache.getFileCache(file)?.frontmatter;
    const raw = fm?.[this.plugin.settings.projectProperty];
    if (raw === void 0 || raw === null || raw === "") return null;
    return String(Array.isArray(raw) ? raw[0] : raw).trim();
  }
  /** The project a property value points at, or null if none or more than one match. */
  resolveProject(value, projects) {
    const s = resolveLink(value, projects);
    return s.state === "ok" ? s.project : null;
  }
  /** All markdown files linked to the given project (or to any project). */
  linkedFiles(projectId) {
    const projects = this.plugin.data?.projects ?? [];
    return this.app.vault.getMarkdownFiles().filter((f) => {
      const v = this.linkedValue(f);
      if (!v) return false;
      if (projectId === void 0) return true;
      return this.resolveProject(v, projects)?.id === projectId;
    });
  }
  /**
   * A note's word count: the word count property if the note has a valid one,
   * otherwise counted from the text. Pass `text` to count unsaved editor contents.
   */
  async noteWordCount(file, text) {
    const prop = this.plugin.settings.wordCountProperty;
    if (prop) {
      const fm = this.app.metadataCache.getFileCache(file)?.frontmatter;
      const fromProp = parseCountProperty(fm?.[prop]);
      if (fromProp !== null) return { words: fromProp, source: "property" };
    }
    return { words: countWords(text ?? await this.app.vault.cachedRead(file)), source: "text" };
  }
  async totalWords(files) {
    let total = 0;
    for (const f of files) total += (await this.noteWordCount(f)).words;
    return total;
  }
  onRename(oldPath, newPath) {
    const b = this.plugin.settings.baselines;
    if (b[oldPath]) {
      b[newPath] = b[oldPath];
      delete b[oldPath];
      void this.plugin.saveSettings();
    }
  }
  onDelete(path) {
    const b = this.plugin.settings.baselines;
    if (b[path]) {
      delete b[path];
      void this.plugin.saveSettings();
    }
  }
  /**
   * Sync linked notes. Pass `only` to restrict to specific files.
   * When `quiet` is true (auto-sync), notices are shown only for logged progress or errors.
   */
  async sync(opts = {}) {
    const result = { logged: [], newlyTracked: 0, recounted: 0, errors: [] };
    if (this.running) return result;
    const s = this.plugin.settings;
    if (!s.apiKey) {
      if (!opts.quiet) new import_obsidian7.Notice("TrackBear: add your API key in settings first.");
      return result;
    }
    this.running = true;
    try {
      if (!this.plugin.data) await this.plugin.refresh();
      const projects = this.plugin.data?.projects ?? [];
      const files = (opts.only ?? this.linkedFiles()).filter((f) => this.linkedValue(f));
      const pending = /* @__PURE__ */ new Map();
      let baselinesChanged = false;
      for (const file of files) {
        const status = resolveLink(this.linkedValue(file), projects);
        if (status.state !== "ok") {
          result.errors.push(`${file.basename}: ${describeStatus(status)}`);
          continue;
        }
        const project = status.project;
        const { words, source } = await this.noteWordCount(file);
        const prev = s.baselines[file.path];
        if (prev && prev.projectId === project.id && (prev.source ?? "text") !== source) {
          s.baselines[file.path] = { projectId: project.id, words, source };
          baselinesChanged = true;
          result.recounted++;
          continue;
        }
        if (!prev || prev.projectId !== project.id) {
          if (s.countExistingWords) {
            const entry2 = pending.get(project.id) ?? { project, delta: 0, updates: [] };
            entry2.delta += words;
            entry2.updates.push([file.path, { projectId: project.id, words, source }]);
            pending.set(project.id, entry2);
          } else {
            s.baselines[file.path] = { projectId: project.id, words, source };
            baselinesChanged = true;
          }
          result.newlyTracked++;
          continue;
        }
        let delta = words - prev.words;
        if (delta === 0) continue;
        if (delta < 0 && s.onlyLogIncreases) {
          s.baselines[file.path] = { projectId: project.id, words, source };
          baselinesChanged = true;
          continue;
        }
        const entry = pending.get(project.id) ?? { project, delta: 0, updates: [] };
        entry.delta += delta;
        entry.updates.push([file.path, { projectId: project.id, words, source }]);
        pending.set(project.id, entry);
      }
      const api = new TrackBearApi(s.baseUrl, s.apiKey);
      const today = fmtDate(/* @__PURE__ */ new Date());
      for (const { project, delta, updates } of pending.values()) {
        try {
          if (delta !== 0) {
            await api.createTally({
              date: today,
              measure: "word",
              count: delta,
              setTotal: false,
              note: s.syncNote,
              workId: project.id,
              tags: s.syncTags.split(",").map((t) => t.trim()).filter(Boolean)
            });
            result.logged.push({ project: project.title, count: delta });
          }
          for (const [path, b] of updates) s.baselines[path] = b;
          baselinesChanged = true;
        } catch (err) {
          result.errors.push(`${project.title}: ${err.message}`);
        }
      }
      if (baselinesChanged) await this.plugin.saveSettings();
      if (result.logged.length) void this.plugin.refresh();
    } finally {
      this.running = false;
    }
    this.report(result, !!opts.quiet);
    return result;
  }
  report(r, quiet) {
    const lines = [];
    for (const l of r.logged) lines.push(`Logged ${fmtCount(l.count, "word")} to ${l.project}.`);
    if (r.newlyTracked && !quiet) {
      lines.push(this.plugin.settings.countExistingWords ? `Started tracking ${r.newlyTracked} note${r.newlyTracked === 1 ? "" : "s"}.` : `Started tracking ${r.newlyTracked} note${r.newlyTracked === 1 ? "" : "s"}. New words from now on will be logged.`);
    }
    if (r.recounted && !quiet) {
      lines.push(`${r.recounted} note${r.recounted === 1 ? "" : "s"} switched between the word count property and counting text. Their counts were reset without logging.`);
    }
    lines.push(...r.errors);
    if (r.errors.length) lines.push('Run "Check project links" to fix them.');
    if (!lines.length && !quiet) lines.push("No new words to log.");
    if (lines.length) new import_obsidian7.Notice("TrackBear: " + lines.join("\n"), r.errors.length ? 8e3 : 5e3);
  }
};

// main.ts
var MEASURES = ["word", "time", "page", "chapter", "scene", "line"];
var TrackBearPlugin = class extends import_obsidian8.Plugin {
  constructor() {
    super(...arguments);
    this.settings = { ...DEFAULT_SETTINGS };
    this.data = null;
    this.error = null;
    this.loading = false;
    this.sync = new NoteSync(this);
    this.links = new NoteLinks(this);
    this.listeners = /* @__PURE__ */ new Set();
    this.refreshTimer = null;
    this.autoSyncTimer = null;
    this.statusEl = null;
    this.linkStatusEl = null;
    this.inflight = null;
  }
  async onload() {
    await this.loadSettings();
    this.registerView(VIEW_TYPE_TRACKBEAR, (leaf) => new TrackBearView(leaf, this));
    this.addSettingTab(new TrackBearSettingTab(this.app, this));
    this.addRibbonIcon("paw-print", "Open TrackBear stats", () => void this.activateView());
    this.addCommand({ id: "open-view", name: "Open stats panel", callback: () => void this.activateView() });
    this.addCommand({ id: "refresh", name: "Refresh stats", callback: () => void this.refresh() });
    this.addCommand({ id: "log-progress", name: "Log progress\u2026", callback: () => this.openLogModal() });
    this.addCommand({
      id: "log-current-note",
      name: "Log word count of current note (or selection)\u2026",
      editorCallback: (editor, ctx) => void this.logNote(ctx.file, editor.getValue(), editor.getSelection())
    });
    this.addCommand({ id: "sync-linked-notes", name: "Sync word counts of linked notes", callback: () => void this.sync.sync() });
    this.addCommand({
      id: "sync-current-note",
      name: "Sync word count of current note",
      checkCallback: (checking) => {
        const file = this.app.workspace.getActiveFile();
        if (!file || file.extension !== "md" || !this.sync.linkedValue(file)) return false;
        if (!checking) void this.sync.sync({ only: [file] });
        return true;
      }
    });
    this.registerEvent(this.app.workspace.on("editor-menu", (menu, editor, info) => {
      const sel = editor.getSelection();
      menu.addItem((item) => item.setTitle(sel ? "TrackBear: log selection's words" : "TrackBear: log this note's words").setIcon("paw-print").onClick(() => void this.logNote(info.file, editor.getValue(), sel)));
    }));
    this.registerEvent(this.app.workspace.on("file-menu", (menu, file) => {
      if (!(file instanceof import_obsidian8.TFile) || file.extension !== "md") return;
      menu.addItem((item) => item.setTitle("TrackBear: log word count").setIcon("paw-print").onClick(() => void this.logNote(file)));
      if (this.sync.linkedValue(file)) {
        menu.addItem((item) => item.setTitle("TrackBear: sync word count").setIcon("refresh-cw").onClick(() => void this.sync.sync({ only: [file] })));
      }
    }));
    this.registerEvent(this.app.vault.on("rename", (file, oldPath) => {
      this.sync.onRename(oldPath, file.path);
      this.links.onRename(oldPath, file.path);
    }));
    this.addCommand({
      id: "link-note",
      name: "Link note to TrackBear project\u2026",
      checkCallback: (checking) => {
        const file = this.app.workspace.getActiveFile();
        if (!file || file.extension !== "md") return false;
        if (!checking) void this.pickProjectFor(file);
        return true;
      }
    });
    this.addCommand({ id: "check-links", name: "Check project links", callback: () => this.openLinkCheck() });
    this.registerEvent(this.app.workspace.on("file-menu", (menu, file) => {
      if (!(file instanceof import_obsidian8.TFile) || file.extension !== "md") return;
      menu.addItem((item) => item.setTitle("TrackBear: link to project\u2026").setIcon("link").onClick(() => void this.pickProjectFor(file)));
    }));
    this.linkStatusEl = this.addStatusBarItem();
    this.linkStatusEl.addClass("tb-link-status");
    this.linkStatusEl.onClickEvent(() => {
      const file = this.app.workspace.getActiveFile();
      if (file) void this.pickProjectFor(file);
    });
    this.registerEvent(this.app.workspace.on("file-open", () => this.updateLinkStatus()));
    this.registerEvent(this.app.workspace.on("active-leaf-change", () => this.updateLinkStatus()));
    this.registerEvent(this.app.metadataCache.on("changed", (file) => {
      void this.links.onMetadataChanged(file);
      if (file === this.app.workspace.getActiveFile()) this.updateLinkStatus();
    }));
    this.registerEvent(this.app.vault.on("delete", (file) => this.sync.onDelete(file.path)));
    this.statusEl = this.addStatusBarItem();
    this.statusEl.addClass("tb-statusbar");
    this.statusEl.onClickEvent(() => void this.activateView());
    this.updateStatusBar();
    this.registerMarkdownCodeBlockProcessor("trackbear", (source, el, ctx) => {
      const child = new TrackBearBlock(el, this, source);
      ctx.addChild(child);
    });
    this.app.workspace.onLayoutReady(() => {
      this.links.snapshot();
      this.updateLinkStatus();
      if (this.settings.apiKey) void this.refresh();
    });
    this.scheduleRefresh();
    this.scheduleAutoSync();
  }
  onunload() {
    if (this.refreshTimer !== null) window.clearInterval(this.refreshTimer);
    if (this.autoSyncTimer !== null) window.clearInterval(this.autoSyncTimer);
  }
  openLogModal(opts = {}) {
    if (!this.settings.apiKey) {
      new import_obsidian8.Notice("TrackBear: add your API key in settings first.");
      this.openSettings();
      return;
    }
    new LogProgressModal(this.app, this, opts).open();
  }
  /** Shows whether the active note's project property matches a TrackBear project. */
  updateLinkStatus() {
    const el = this.linkStatusEl;
    if (!el) return;
    const file = this.app.workspace.getActiveFile();
    const status = file && file.extension === "md" ? this.links.status(file) : null;
    if (!status) {
      el.hide();
      return;
    }
    el.empty();
    el.removeClass("is-ok", "is-problem", "is-pending");
    const ok = status.state === "ok";
    const pending = status.state === "not-loaded";
    el.addClass(ok ? "is-ok" : pending ? "is-pending" : "is-problem");
    const icon = el.createSpan({ cls: "tb-link-icon" });
    (0, import_obsidian8.setIcon)(icon, ok ? "link" : pending ? "loader" : "alert-triangle");
    el.createSpan({
      text: ok ? status.project.title : status.state === "empty" ? "No project" : status.state === "ambiguous" ? "Ambiguous project" : status.state === "not-found" ? "Project not found" : "TrackBear"
    });
    el.setAttr("aria-label", `TrackBear: ${describeStatus(status)}. Click to change.`);
    el.setAttr("data-tooltip-position", "top");
    el.show();
  }
  async pickProjectFor(file) {
    if (!this.settings.apiKey) {
      new import_obsidian8.Notice("TrackBear: add your API key in settings first.");
      this.openSettings();
      return;
    }
    if (!this.data) await this.refresh();
    const projects = this.data?.projects;
    if (!projects?.length) {
      new import_obsidian8.Notice(`TrackBear: ${this.error ?? "no projects found."}`);
      return;
    }
    new ProjectPicker(this.app, projects, async (p) => {
      await this.links.setProject(file, p);
      new import_obsidian8.Notice(`TrackBear: linked ${file.basename} to ${p.title}.`);
    }, `Link ${file.basename} to\u2026`, this.settings.defaultProjectId).open();
  }
  openLinkCheck() {
    if (!this.settings.apiKey) {
      new import_obsidian8.Notice("TrackBear: add your API key in settings first.");
      this.openSettings();
      return;
    }
    new LinkCheckModal(this.app, this).open();
  }
  /**
   * Opens the log dialog prefilled with a note's word count (or the selection's,
   * which is always counted from its text).
   */
  async logNote(file, editorText, selection) {
    if (selection) {
      this.openLogModal({
        count: countWords(selection),
        projectId: file ? this.projectIdFor(file) : void 0,
        source: "Words in your selection"
      });
      return;
    }
    if (!file) {
      this.openLogModal({ count: countWords(editorText ?? ""), source: "Words in this note" });
      return;
    }
    const { words, source } = await this.sync.noteWordCount(file, editorText);
    this.openLogModal({
      count: words,
      projectId: this.projectIdFor(file),
      source: source === "property" ? `From the "${this.settings.wordCountProperty}" property of ${file.basename}` : `Words in ${file.basename}`
    });
  }
  projectIdFor(file) {
    const v = this.sync.linkedValue(file);
    if (!v) return void 0;
    return this.sync.resolveProject(v, this.data?.projects ?? [])?.id;
  }
  scheduleAutoSync() {
    if (this.autoSyncTimer !== null) window.clearInterval(this.autoSyncTimer);
    this.autoSyncTimer = null;
    const mins = this.settings.autoSyncMinutes;
    if (mins > 0) {
      this.autoSyncTimer = window.setInterval(() => void this.sync.sync({ quiet: true }), Math.max(1, mins) * 6e4);
      this.registerInterval(this.autoSyncTimer);
    }
  }
  // ---------- data ----------
  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }
  notify() {
    this.updateStatusBar();
    this.updateLinkStatus();
    for (const fn of this.listeners) {
      try {
        fn();
      } catch (e) {
        console.error("TrackBear render error", e);
      }
    }
  }
  refresh() {
    if (this.inflight) return this.inflight;
    if (!this.settings.apiKey) {
      this.error = null;
      this.notify();
      return Promise.resolve();
    }
    this.loading = true;
    this.notify();
    const api = new TrackBearApi(this.settings.baseUrl, this.settings.apiKey);
    this.inflight = api.fetchAll(this.settings.maxLeaderboards, this.settings.hideEndedLeaderboards).then((d) => {
      this.data = d;
      this.error = null;
    }).catch((err) => {
      this.error = err.message;
      console.error("TrackBear", err);
    }).finally(() => {
      this.loading = false;
      this.inflight = null;
      this.notify();
    });
    return this.inflight;
  }
  scheduleRefresh() {
    if (this.refreshTimer !== null) window.clearInterval(this.refreshTimer);
    this.refreshTimer = null;
    const mins = this.settings.refreshMinutes;
    if (mins > 0) {
      this.refreshTimer = window.setInterval(() => void this.refresh(), Math.max(1, mins) * 6e4);
      this.registerInterval(this.refreshTimer);
    }
  }
  statusText() {
    if (this.loading) return "Refreshing\u2026";
    if (!this.data) return "";
    const mins = Math.floor((Date.now() - this.data.fetchedAt) / 6e4);
    return mins < 1 ? "Updated just now" : mins < 60 ? `Updated ${mins}m ago` : `Updated ${Math.floor(mins / 60)}h ago`;
  }
  updateStatusBar() {
    if (!this.statusEl) return;
    if (!this.settings.showStatusBar || !this.data) {
      this.statusEl.hide();
      return;
    }
    const measure = pickMeasure(this.data, this.settings.measure);
    const st = overallStats(this.data.days, measure, this.settings.weekStartsOn);
    this.statusEl.setText(`\u{1F43B} ${fmtCount(st.today, measure)} today` + (st.currentStreak > 1 ? ` \xB7 ${st.currentStreak}-day streak` : ""));
    this.statusEl.setAttr("aria-label", "Open TrackBear stats");
    this.statusEl.show();
  }
  // ---------- ui ----------
  async activateView() {
    const { workspace } = this.app;
    let leaf = workspace.getLeavesOfType(VIEW_TYPE_TRACKBEAR)[0];
    if (!leaf) {
      const right = workspace.getRightLeaf(false);
      if (!right) return;
      await right.setViewState({ type: VIEW_TYPE_TRACKBEAR, active: true });
      leaf = right;
    }
    workspace.revealLeaf(leaf);
  }
  openSettings() {
    const setting = this.app.setting;
    setting?.open();
    setting?.openTabById(this.manifest.id);
  }
  async loadSettings() {
    const saved = await this.loadData() ?? {};
    this.settings = Object.assign({}, DEFAULT_SETTINGS, saved);
    this.settings.baselines = { ...saved.baselines ?? {} };
    if ((saved.settingsVersion ?? 1) < 2) {
      const legacy = saved;
      this.settings.hideEndedLeaderboards = true;
      this.settings.showFinishedProjects = true;
      this.settings.showAbandonedProjects = legacy.showInactiveProjects ?? false;
      delete this.settings.showInactiveProjects;
      this.settings.settingsVersion = 2;
      if (Object.keys(saved).length) await this.saveSettings();
    }
  }
  async saveSettings() {
    await this.saveData(this.settings);
  }
};
var TrackBearBlock = class extends import_obsidian8.MarkdownRenderChild {
  constructor(el, plugin, source) {
    super(el);
    this.plugin = plugin;
    this.sections = ALL_SECTIONS;
    this.measure = null;
    this.unsubscribe = null;
    for (const raw of source.split("\n")) {
      const m = raw.match(/^\s*(\w+)\s*:\s*(.+?)\s*$/);
      if (!m) continue;
      const key = m[1].toLowerCase(), val = m[2].toLowerCase();
      if (key === "show") {
        const parts = val.split(/[\s,]+/).map((p) => p === "boards" ? "leaderboards" : p).filter((p) => ALL_SECTIONS.includes(p));
        if (parts.length) this.sections = parts;
      }
      if (key === "measure" && (val === "auto" || MEASURES.includes(val))) this.measure = val;
    }
  }
  onload() {
    this.unsubscribe = this.plugin.subscribe(() => this.render());
    this.render();
    if (!this.plugin.data && !this.plugin.loading && this.plugin.settings.apiKey) void this.plugin.refresh();
  }
  onunload() {
    this.unsubscribe?.();
  }
  render() {
    const el = this.containerEl;
    el.empty();
    el.addClass("trackbear-block");
    const p = this.plugin;
    if (!p.settings.apiKey) {
      el.createDiv({ cls: "tb-empty", text: "TrackBear: add your API key in settings." });
      return;
    }
    if (p.error) el.createDiv({ cls: "tb-error", text: p.error });
    if (!p.data) {
      el.createDiv({ cls: "tb-empty", text: "Loading TrackBear stats\u2026" });
      return;
    }
    renderDashboard(el, p.data, optionsFromSettings(p.settings, this.sections, this.measure));
  }
};
