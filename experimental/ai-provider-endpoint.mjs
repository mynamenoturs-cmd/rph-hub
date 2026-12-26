// Shared URL normalization only. A valid format is NOT approval, nor proof a host supports chat.
// Real outbound requests still require an exact, server-controlled endpoint allowlist.
const ENDPOINT=/^https:\/\/[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?\.[a-z]{2,63}\/[a-zA-Z0-9/_-]*chat\/completions$/;
const fail=()=>{throw Error("AI_ENDPOINT_NOT_APPROVED")};
export function normalizeCustomEndpoint(value){
  if(typeof value!=="string"||value.length>500)fail();
  const base=value.trim().replace(/\/+$/,"");
  if(!base||/\s/.test(base))fail();
  // Do not convert other API operations (such as image generation) into a fake chat URL.
  if(/\/(?:images(?:\/generations|\/edits|\/variations)?|embeddings|responses|models|audio(?:\/[^/]+)?|moderations)$/i.test(base)||/\/chat\/completions\//i.test(base))fail();
  const endpoint=base.endsWith("/chat/completions")?base:base+"/chat/completions";
  if(!ENDPOINT.test(endpoint)||endpoint.includes("..")||endpoint.replace("https://","").includes("//"))fail();
  let parsed;
  try{parsed=new URL(endpoint)}catch{fail()}
  if(parsed.href!==endpoint||parsed.username||parsed.password||parsed.port||parsed.search||parsed.hash)fail();
  if(!parsed.hostname.split(".").every(label=>/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label)))fail();
  if(/\.(?:localhost|local|internal|intranet|lan|home|onion)$/i.test(parsed.hostname))fail();
  return endpoint;
}
export function describeProviderEndpoint(raw,{approvedEndpoints=[],demo=false}={}){
  try{
    const endpoint=normalizeCustomEndpoint(raw);
    const approved=approvedEndpoints.includes(endpoint);
    return {endpoint,approved,canSave:demo===true||approved,status:demo===true?"DEMO_FORMAT_VALID":approved?"APPROVED":"APPROVAL_REQUIRED"};
  }catch{
    return {endpoint:null,approved:false,canSave:false,status:"INVALID_ENDPOINT"};
  }
}
