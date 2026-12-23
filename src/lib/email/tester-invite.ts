import { templates } from "./tester-invite.generated.mjs";

export type TesterMailLocale = "pt-BR" | "en";
export type TesterMail = { subject: string; html: string; text: string; eml: string };
export type TesterMailInput = { recipient: string; expiresAt: Date | string | number; inviteUrl: string; locale?: TesterMailLocale };
const stagePattern = /^https:\/\/project-arcana-test\.crossbrz8\.workers\.dev\/invite#beta\.[A-Za-z0-9_-]{43}$/;
const placeholders = /__ARCANA_MAIL_RECIPIENT__|__ARCANA_MAIL_EXPIRES__|https:\/\/invite-placeholder\.invalid\/__ARCANA_MAIL_LINK__/g;
const crlf = (s: string) => s.replace(/\r\n?|\n/g, "\r\n");
const encode = (s: string) => btoa(Array.from(new TextEncoder().encode(s), n => String.fromCharCode(n)).join(""));
const body64 = (s: string) => encode(crlf(s)).match(/.{1,76}/g)?.join("\r\n") ?? "";
const htmlEscape = (s: string) => s.replace(/[&<>"']/g, ch => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" })[ch]!);
export function recipientAddress(s: string) {
  // Bare mailbox only: never accept display names, lists, newlines or injected headers.
  if (typeof s !== "string" || /[\x00-\x1F\x7F]/.test(s)) throw new Error("Invalid invitation recipient");
  const a = s.trim();
  if (a.length>254 || !/^[a-zA-Z0-9!#$%&'*+/=?^_`{|}~.-]{1,64}@[A-Za-z0-9.-]+\.[A-Za-z0-9-]{2,63}$/.test(a)) throw new Error("Invalid invitation recipient");
  const [local,domain]=a.split("@");
  if (/^\.|\.$|\.\./.test(local)||!domain.split(".").every(v=>/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(v))) throw new Error("Invalid invitation recipient");
  return a;
}
function compose(input: TesterMailInput): TesterMail {
  const { inviteUrl }=input;
  const recipient=recipientAddress(input.recipient);
  const date=new Date(input.expiresAt instanceof Date ? input.expiresAt.getTime() : input.expiresAt);
  if (!Number.isFinite(date.getTime())) throw new Error("Invalid invitation expiry");
  const locale=input.locale??"pt-BR";
  if (locale!=="pt-BR"&&locale!=="en") throw new Error("Unsupported invitation language");
  const {subject,html:raw,text:plain}=templates[locale];
  const expires=new Intl.DateTimeFormat(locale==="en"?"en-US":"pt-BR",{day:"2-digit",month:"short",year:"numeric",hour:"2-digit",minute:"2-digit",hourCycle:"h23",timeZone:"UTC"}).format(date)+" UTC";
  const values: Record<string,string> = {"__ARCANA_MAIL_RECIPIENT__":recipient,"__ARCANA_MAIL_EXPIRES__":expires,"https://invite-placeholder.invalid/__ARCANA_MAIL_LINK__":inviteUrl};
  // One pass, so recipient data cannot introduce a second substitution.
  const html=raw.replace(placeholders,s=>htmlEscape(values[s]));
  const text=plain.replace(placeholders,s=>values[s]);
  const boundary="arcana-invite-alternative-v1"; // hyphen is absent from base64 bodies.
  const eml=[
    "X-Unsent: 1","To: "+recipient,"Subject: =?UTF-8?B?"+encode(subject)+"?=",
    "MIME-Version: 1.0","Content-Type: multipart/alternative; boundary=\""+boundary+"\"","",
    "--"+boundary,"Content-Type: text/plain; charset=UTF-8","Content-Transfer-Encoding: base64","",body64(text),
    "--"+boundary,"Content-Type: text/html; charset=UTF-8","Content-Transfer-Encoding: base64","",body64(html),
    "--"+boundary+"--","",
  ].join("\r\n");
  return { subject,html,text,eml };
}
export function buildTesterInviteEmail(input: TesterMailInput): TesterMail {
  if(typeof input.inviteUrl!=="string"||input.inviteUrl.length!==105 || !stagePattern.test(input.inviteUrl)) throw new Error("Invalid staging invitation link");
  return compose(input);
}
export function buildTesterInvitePreview(locale: TesterMailLocale="pt-BR"): TesterMail {
  // This deliberately invalid fragment cannot be redeemed. Static preview never needs a real address or token.
  return compose({locale,recipient:"tester@example.invalid",expiresAt:"2027-01-03T18:00:00.000Z",inviteUrl:"https://project-arcana-test.crossbrz8.workers.dev/invite#preview"});
}
