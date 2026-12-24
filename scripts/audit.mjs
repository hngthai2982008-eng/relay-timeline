import { writeFileSync } from "node:fs";
import { getChromePath } from "chrome-launcher";
import { launch } from "puppeteer-core";
import lighthouse from "lighthouse";

const chrome = await launch({
  executablePath: getChromePath(),
  pipe: true,
  waitForInitialPage: false,
  protocolTimeout: 30000,
  headless: true,
  args: ["--disable-background-networking", "--disable-sync", "--no-first-run"],
});
try {
  console.log("Measuring", await chrome.version());
  const page = await chrome.newPage();
  console.log("Audit tab ready");
  const result = await lighthouse(
    process.env.BETTER_AUTH_URL + "/",
    {
      output: "json",
      onlyCategories: ["performance", "accessibility", "best-practices", "seo"],
      logLevel: "error",
    },
    undefined,
    page,
  );
  if (!result || result.lhr.runtimeError)
    throw new Error(result?.lhr.runtimeError?.message || "No audit result");
  const { lhr } = result;
  writeFileSync(".private/lighthouse.json", JSON.stringify(lhr));
  const scores = Object.fromEntries(
    Object.entries(lhr.categories).map(([key, value]) => [
      key,
      Math.round(value.score * 100),
    ]),
  );
  console.log(
    lhr.lighthouseVersion,
    lhr.fetchTime,
    lhr.configSettings.formFactor,
    lhr.configSettings.throttlingMethod,
    lhr.environment.networkUserAgent,
  );
  console.log(scores);
  for (const [id, audit] of Object.entries(lhr.audits)) {
    if (audit.score !== null && audit.score < 0.9)
      console.log(id, audit.score, audit.displayValue || "");
  }
  for (const [key, goal] of Object.entries({
    performance: 90,
    accessibility: 95,
    "best-practices": 95,
    seo: 95,
  })) {
    if (scores[key] < goal) {
      console.error(key, "below", goal);
      process.exitCode = 1;
    }
  }
} finally {
  await chrome.close();
}
