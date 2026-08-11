import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs"; import path from "node:path";
const out = process.argv[2]; mkdirSync(out,{recursive:true});
let b; try { b = await chromium.launch();
const ctx = await b.newContext({ viewport:{width:1440,height:1000}, colorScheme:"dark", deviceScaleFactor:1 });
await ctx.addInitScript(()=>{try{localStorage.setItem("theme","dark")}catch{}});
const p = await ctx.newPage();
await p.goto("http://localhost:3007/en/store/server-audit",{waitUntil:"networkidle",timeout:45000});
await p.addStyleTag({content:"[class*=cookie]{display:none!important}"});
await p.waitForTimeout(500);
await p.screenshot({path:path.join(out,"pdp-detail.png"), fullPage:true});
console.log("saved pdp-detail.png");
} finally { if(b) await b.close(); }

