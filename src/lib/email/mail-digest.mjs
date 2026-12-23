// Bind the prepared message to the exact provider credential and intended content.
// Only this single opaque digest is retained by the ledger. Never persist or log either input.
export async function mailDigest(key,payload){
 return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(JSON.stringify(["arcana-resend-draft-v2",key,payload]))))).map(v=>v.toString(16).padStart(2,"0")).join("");
}
