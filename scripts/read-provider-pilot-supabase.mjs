// Extract only the existing browser-public project config, never service-role or user keys.
import {readFile} from "node:fs/promises";
import {isPublicSupabaseKey} from "../experimental/ai-provider-pilot-portal-http.mjs";
const source=await readFile("app-v03334-original.js","utf8");
const match=source.match(/const DEFAULT_SUPABASE_CONFIG\s*=\s*\{\s*url:\s*['"](https:\/\/[a-z0-9-]+\.supabase\.co)['"],\s*key:\s*['"]([^'"]+)['"]\s*\}/);
if(!match||!isPublicSupabaseKey(match[2]))throw Error("SUPABASE_PUBLIC_CONFIG_INVALID");
const field=process.argv[2];
if(field==="url")process.stdout.write(match[1]);
else if(field==="anon")process.stdout.write(match[2]);
else throw Error("FIELD_REQUIRED");
