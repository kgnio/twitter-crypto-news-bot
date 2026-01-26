require("dotenv").config();
const cron = require("node-cron");
const { spawn } = require("child_process");

function runSlot(slot) {
  const child = spawn(process.execPath, ["src/index.direct.js", `--slot=${slot}`], {
    stdio: "inherit",
    env: { ...process.env },
  });

  child.on("exit", (code) => {
    if (code !== 0)
      console.log(`[scheduler] slot=${slot} exited with code`, code);
  });
}

// UTC slots
// Slot 1 – EU open: 08:00 UTC
// Slot 2 – US pre: 13:30 UTC
// Slot 3 – US open: 15:30 UTC
// Slot 4 – US prime: 19:30 UTC

const TZ = "UTC";

// Mon–Thu: 4 post
cron.schedule("0 8 * * 1-4", () => runSlot("EU_OPEN"), { timezone: TZ });
cron.schedule("30 13 * * 1-4", () => runSlot("US_PRE"), { timezone: TZ });
cron.schedule("30 15 * * 1-4", () => runSlot("US_OPEN"), { timezone: TZ });
cron.schedule("30 19 * * 1-4", () => runSlot("US_PRIME"), { timezone: TZ });

// Fri: 5 post
cron.schedule("0 8 * * 5", () => runSlot("EU_OPEN"), { timezone: TZ });
cron.schedule("30 13 * * 5", () => runSlot("US_PRE"), { timezone: TZ });
cron.schedule("30 15 * * 5", () => runSlot("US_OPEN"), { timezone: TZ });
cron.schedule("30 19 * * 5", () => runSlot("US_PRIME"), { timezone: TZ });
// Extra (Fri hype): 21:30 UTC
cron.schedule("30 21 * * 5", () => runSlot("US_PRIME"), { timezone: TZ });

// Sat: 3 post (light)
cron.schedule("30 13 * * 6", () => runSlot("US_PRE"), { timezone: TZ });
cron.schedule("30 15 * * 6", () => runSlot("US_OPEN"), { timezone: TZ });
cron.schedule("30 19 * * 6", () => runSlot("US_PRIME"), { timezone: TZ });

// Sun: 2 post
cron.schedule("30 15 * * 0", () => runSlot("US_OPEN"), { timezone: TZ });
cron.schedule("30 19 * * 0", () => runSlot("US_PRIME"), { timezone: TZ });

console.log("[scheduler] Running. Timezone:", TZ);
