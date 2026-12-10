// On-device "AI" prediction engine: linear regression, a logistic risk model and attendance simulation.
// No network calls — everything is computed from the student's own records.
export const THRESHOLD = 75;
export const SEM_CLASSES = 60; // planned classes per subject per semester

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const pct = (a, b) => (b ? (a / b) * 100 : 0);
const sigmoid = (z) => 1 / (1 + Math.exp(-z));

export const subjectScore = (s) => {
  const got = s.marks.reduce((a, m) => a + m.score, 0);
  const max = s.marks.reduce((a, m) => a + m.max, 0);
  return pct(got, max);
};
export const gradePoint = (p) => (p >= 90 ? 10 : p >= 80 ? 9 : p >= 70 ? 8 : p >= 60 ? 7 : p >= 50 ? 6 : p >= 40 ? 5 : 0);
export const letter = (gp) => ({ 10: "O", 9: "A+", 8: "A", 7: "B+", 6: "B", 5: "C", 0: "F" }[gp]);

export function linreg(ys) {
  const n = ys.length;
  if (n < 2) return { slope: 0, intercept: ys[0] ?? 0, predict: () => ys[0] ?? 0 };
  const mx = (n - 1) / 2;
  const my = ys.reduce((a, b) => a + b, 0) / n;
  let num = 0, den = 0;
  ys.forEach((y, x) => {
    num += (x - mx) * (y - my);
    den += (x - mx) ** 2;
  });
  const slope = num / den;
  const intercept = my - slope * mx;
  return { slope, intercept, predict: (x) => intercept + slope * x };
}

export function attendanceForecast(s) {
  const cur = pct(s.present, s.total);
  const recentRate = s.recent.length ? (s.recent.reduce((a, b) => a + b, 0) / s.recent.length) * 100 : cur;
  const blend = recentRate * 0.6 + cur * 0.4; // recent behaviour weighs more
  const remaining = Math.max(0, SEM_CLASSES - s.total);
  const denom = Math.max(SEM_CLASSES, s.total);
  const projected = pct(s.present + (remaining * blend) / 100, denom);
  const best = pct(s.present + remaining, denom);
  const canMiss = cur >= THRESHOLD ? Math.max(0, Math.floor(s.present / (THRESHOLD / 100) - s.total)) : 0;
  const mustAttend = cur >= THRESHOLD ? 0 : ((THRESHOLD / 100) * s.total - s.present) / (1 - THRESHOLD / 100);
  return { cur, recentRate, projected, best, remaining, canMiss, mustAttend: Math.ceil(mustAttend), reachable: Math.ceil(mustAttend) <= remaining };
}

export function whatIf(s, attendNext, ofNext) {
  return pct(s.present + attendNext, s.total + ofNext);
}

export function subjectAnalysis(s) {
  const att = attendanceForecast(s);
  const score = subjectScore(s);
  const bonus = clamp((att.projected - THRESHOLD) * 0.4, -8, 5);
  const predictedPct = clamp(score + bonus, 0, 100);
  const band = Math.round(12 / Math.sqrt(Math.max(1, s.marks.length)));
  const trend = att.recentRate - att.cur;
  const z = 0.09 * (THRESHOLD + 5 - att.cur) + 0.07 * (60 - score) - 0.03 * trend - 0.4;
  const risk = sigmoid(z);
  return { ...s, att, score, predictedPct, band, gp: gradePoint(predictedPct), risk };
}

export const riskLabel = (r) => (r < 0.3 ? "Low" : r < 0.6 ? "Medium" : "High");

export function analyze(rec) {
  const subjects = rec.subjects.map(subjectAnalysis);
  const credits = subjects.reduce((a, s) => a + s.credits, 0);
  const wavg = (f) => subjects.reduce((a, s) => a + f(s) * s.credits, 0) / credits;

  const sgpa = +wavg((s) => s.gp).toFixed(2);
  const hist = rec.gpaHistory.map((h) => h.gpa);
  const series = [...hist, sgpa];
  const reg = linreg(series);
  const mean = series.reduce((a, b) => a + b, 0) / series.length;
  const next = +clamp(reg.predict(series.length) * 0.6 + mean * 0.4, 0, 10).toFixed(2);
  const cgpaNow = +mean.toFixed(2);
  const cgpaProjected = +((series.reduce((a, b) => a + b, 0) + next) / (series.length + 1)).toFixed(2);

  const totalPresent = subjects.reduce((a, s) => a + s.present, 0);
  const totalClasses = subjects.reduce((a, s) => a + s.total, 0);
  const overallRisk = wavg((s) => s.risk);
  const overallAtt = pct(totalPresent, totalClasses);

  const insights = [];
  [...subjects].sort((a, b) => b.risk - a.risk).forEach((s) => {
    if (s.att.cur < THRESHOLD) {
      insights.push({
        level: "high",
        text: s.att.reachable
          ? `${s.name} is at ${s.att.cur.toFixed(0)}%. Attend the next ${s.att.mustAttend} classes in a row to get back to ${THRESHOLD}%.`
          : `${s.name} is at ${s.att.cur.toFixed(0)}% and can no longer reach ${THRESHOLD}% by regular attendance. Talk to your faculty about condonation.`,
      });
    } else if (s.att.projected < THRESHOLD) {
      insights.push({ level: "medium", text: `${s.name} is fine now (${s.att.cur.toFixed(0)}%) but your recent pattern points to ${s.att.projected.toFixed(0)}% by semester end.` });
    }
    if (s.score < 55) insights.push({ level: "medium", text: `${s.name} marks are averaging ${s.score.toFixed(0)}%. Predicted grade: ${letter(s.gp)}. The next assessment matters most.` });
  });
  const safe = subjects.filter((s) => s.att.canMiss >= 3).sort((a, b) => b.att.canMiss - a.att.canMiss)[0];
  if (safe) insights.push({ level: "low", text: `You can miss up to ${safe.att.canMiss} ${safe.name} classes and still stay above ${THRESHOLD}%.` });
  if (reg.slope > 0.05) insights.push({ level: "low", text: `Your GPA is trending up by about ${reg.slope.toFixed(2)} per semester.` });
  else if (reg.slope < -0.05) insights.push({ level: "medium", text: `Your GPA is trending down by about ${Math.abs(reg.slope).toFixed(2)} per semester.` });
  if (!insights.length) insights.push({ level: "low", text: "Everything looks steady. Keep your current routine." });

  return {
    subjects,
    sgpa,
    next,
    cgpaNow,
    cgpaProjected,
    slope: reg.slope,
    series,
    overallRisk,
    overallAtt,
    insights: insights.slice(0, 6),
  };
}

export function summarize(user, a) {
  const lines = a.subjects.map(
    (s) =>
      `${s.name}: attendance ${s.att.cur.toFixed(0)}% (projected ${s.att.projected.toFixed(0)}%), marks ${s.score.toFixed(0)}%, predicted grade ${letter(s.gp)}, risk ${riskLabel(s.risk)}`
  );
  return `Student: ${user.name}, ${user.program}, semester ${user.semester || "-"}.\nAttendance threshold: ${THRESHOLD}%.\n${lines.join("\n")}\nPredicted SGPA this semester ${a.sgpa}, next semester ${a.next}, CGPA now ${a.cgpaNow}.`;
}
