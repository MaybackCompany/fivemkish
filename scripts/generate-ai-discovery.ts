import { writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  buildAiJsonFiles,
  buildAiTxt,
  buildLlmsFullTxt,
  buildLlmsTxt,
} from "../src/lib/ai-discovery";

const root = process.cwd();

writeFileSync(join(root, "public/llms.txt"), buildLlmsTxt(), "utf8");
writeFileSync(join(root, "public/llms-full.txt"), buildLlmsFullTxt(), "utf8");
writeFileSync(join(root, "public/.well-known/ai.txt"), buildAiTxt(), "utf8");

for (const [name, value] of Object.entries(buildAiJsonFiles())) {
  writeFileSync(
    join(root, "public/ai", name),
    `${JSON.stringify(value, null, 2)}\n`,
    "utf8",
  );
}

console.log("Generated llms.txt, llms-full.txt, ai.txt, and public/ai/*.json from the clean-launch graph.");
