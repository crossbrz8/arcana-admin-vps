import test from "node:test";
import assert from "node:assert/strict";
import { buildTesterInviteEmail as build, buildTesterInvitePreview as preview } from "../src/lib/email/tester-invite.ts";
const root="https://project-arcana-test.crossbrz8.workers.dev/invite";
const token="beta."+"a".repeat(43);
const url=root+"#"+token;
const args={recipient:"tester+arcana@example.invalid",inviteUrl:url,expiresAt:"2027-05-04T16:30:00.000Z"};
for (const lang of ["pt-BR","en"]) {
  test(lang+" renders localized multipart mail with the same CTA/dates in HTML and text",()=>{
    const mail=build({...args,locale:lang});
    assert.ok(mail.html.includes('lang="'+lang+'"'));
    assert.ok(mail.html.includes('href="'+url+'"')); assert.equal((mail.html.match(/href="/g)||[]).length,1);
    assert.ok(mail.text.includes(url)); assert.ok(mail.text.includes("16:30 UTC"));
    assert.ok(mail.html.includes(args.recipient)); assert.ok(mail.html.includes("72")); assert.ok(mail.text.includes("8"));
    assert.ok(!/https?:\/\/[^"\s]*(?:fonts\.google|analytics)|<(?:img|script|iframe)(?:\s|>)/i.test(mail.html));
    assert.doesNotMatch(mail.subject,/beta\.|example.invalid/); assert.doesNotMatch(mail.html+mail.text,/__ARCANA_MAIL_|invite-placeholder/);
    assert.ok(mail.eml.startsWith("X-Unsent: 1\r\nTo: "+args.recipient)); assert.ok(mail.eml.includes("multipart/alternative"));
    assert.ok(!/(^|\r\n)(Cc|Bcc|From|Reply-To):/i.test(mail.eml));
    const parts=mail.eml.split("--arcana-invite-alternative-v1\r\n").slice(1);
    assert.equal(parts.length,2);
    for(const [i,expected] of [mail.text,mail.html].entries()){
      const part=parts[i].split("\r\n\r\n")[1].split("\r\n--arcana-invite-alternative-v1--")[0].trim();
      assert.equal(Buffer.from(part,"base64").toString("utf8").replaceAll("\r\n","\n"),expected.replaceAll("\r\n","\n"));
    }
  });
  test(lang+" preview does not reveal a valid invite or contact anyone",()=>{
    const mail=preview(lang); assert.ok(mail.html.includes("#preview"));
    assert.doesNotMatch(mail.html+mail.text,/#beta\.[A-Za-z0-9_-]{43}/);
    assert.match(mail.text,/tester@example.invalid/);
  });
}
test("template refuses other hosts, ports, paths and token forms",()=>{
  for(const u of [url.replace("test.","test.evil."),url.replace("https:","http:"),url.replace(".dev/",".dev:443/"),url+"\n",url+"a",url.slice(0,-1),url.replace("#beta.","?beta="),url.replace("#beta.","#b%65ta."),url.replace("/invite","/invites"),root+"#preview",""]){
    assert.throws(()=>build({...args,inviteUrl:u}), /Invalid staging/);
  }
});
test("invalid recipient, header injection, unsupported locale, invalid expiry fail closed",()=>{
  for(const r of ["a\n@x.y","a@example.invalid\r\nBcc: a@b.c","x","a@..test","a@bad-.org","a@x.io,b@x.io"]){
    assert.throws(()=>build({...args,recipient:r}),/Invalid invitation recipient/);
  }
  assert.throws(()=>build({...args,expiresAt:"bad"}),/Invalid invitation expiry/);
  assert.throws(()=>build({...args,locale:"fr"}),/Unsupported invitation language/);
});
test("legal mailbox text is HTML escaped without double replacement",()=>{
  const recipient="t&__ARCANA_MAIL_EXPIRES__@example.invalid";
  const m=build({...args,recipient}); assert.ok(m.html.includes("t&amp;__ARCANA_MAIL_EXPIRES__@example.invalid")); assert.ok(m.text.includes(recipient));
});
test("worker-compatible code accepts date objects & epoch milliseconds",()=>{
  const stamp=Date.parse(args.expiresAt); assert.equal(build({...args,expiresAt:stamp}).html,build({...args,expiresAt:new Date(stamp)}).html);
  assert.equal(build(args).html,build({...args,locale:"pt-BR"}).html);
});
