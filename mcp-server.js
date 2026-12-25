#!/usr/bin/env node
// Cashfloow for Billy: the Cashfloow analyses (open source, npm package "cashfloow") on data from Billy.
// Free, runs locally over stdio with the user's own access token, and only reads. Privacy mode is on unless it is turned off.
// NOTE: stdout is the MCP channel, so this file must never console.log.
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { createServer } from "cashfloow/lib/tools.js";
import { analyze } from "cashfloow/lib/analyze.js";
import { loadSample } from "cashfloow/lib/sample.js";
import { tr } from "cashfloow/lib/i18n.js";
import { loadSample as loadSampleShop } from "cashfloow/lib/fragt/sample.js";
import { analyze as analyzeFragt } from "cashfloow/lib/fragt/analyze.js";
import { loadFromBilly } from "./lib/billy.js";

const VERSION = "1.1.0";
const filled = (v) => (v && !v.startsWith("${") ? v.trim() : "");
if (!filled(process.env.CASHFLOOW_PRIVACY)) process.env.CASHFLOOW_PRIVACY = "on";

export const BILLY_SOURCE = { id: "billy", en: "billy", name: "Billy",
  da: "live regnskabsdata fra Billy (kræver adgangsnøgle fra Billy)",
  enDesc: "live accounting data from Billy (needs an access token from Billy)" };

async function load(kilde) {
  if (kilde !== "billy") return loadSample();
  const token = filled(process.env.BILLY_ACCESS_TOKEN);
  if (!token) throw new Error(tr(
    "Der er ingen Billy-adgangsnøgle. Lav en i Billy under Indstillinger → Adgangsnøgler, og indsæt den under Indstillinger → Udvidelser → Cashfloow for Billy.",
    "There is no Billy access token. Create one in Billy under Settings → Access tokens and paste it under Settings → Extensions → Cashfloow for Billy."));
  return loadFromBilly(token);
}

const cache = new Map(); // kilde -> { at, result }
async function getAnalysis(kilde = "eksempel") {
  const hit = cache.get(kilde);
  if (hit && Date.now() - hit.at < 10 * 60 * 1000) return hit.result;
  const data = await load(kilde);
  const result = analyze(data);
  Object.defineProperty(result, "_data", { value: data }); // kept for the forecast, not serialised
  cache.set(kilde, { at: Date.now(), result });
  return result;
}

let shop;
const getFragt = (returnCost = 250) => analyzeFragt((shop ||= loadSampleShop()), { returnCost });

const server = createServer({ getAnalysis, getFragt, sources: [BILLY_SOURCE], info: { name: "cashfloow-billy", version: VERSION } });
await server.connect(new StdioServerTransport());
