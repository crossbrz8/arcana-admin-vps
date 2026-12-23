import React from "react";
import { Html, Head, Preview, Body, Container, Section, Text, Hr, Button, Row, Column, Heading } from "react-email";

export const copy = {
  "pt-BR": {
    subject: "Seu convite para jogar Arcana no servidor de teste",
    preview: "Seu passe de jogador para o teste de Arcana está pronto. Veja como entrar.",
    crest: "ACADEMIA DE AURELION", kind: "PASSE DE TESTE", eyebrow: "CONVITE DE JOGADOR",
    headline: "Aurelion espera por você.", lead: "Você foi convidado para jogar no servidor de teste de Arcana. Entre pelo botão abaixo para explorar a versão que estamos preparando.",
    cta: "Entrar no servidor de teste", recipient: "Destinatário", expires: "Resgatar até",
    private: "Este convite é pessoal e de uso único. Você tem até 72 horas após a emissão para resgatá-lo. Não encaminhe o link.",
    session: "Depois do resgate, seu acesso dura até 8 horas e termina, no máximo, no horário indicado acima.",
    sandbox: "Seu progresso de teste fica separado do jogo principal. Se o jogo pedir cadastro, use o e-mail do convite e uma senha exclusiva para o teste.",
    alt: "Se o botão não abrir, copie o link abaixo e cole no navegador.", sign: "Equipe Arcana",
  },
  en: {
    subject: "Your invitation to play Arcana on the test server",
    preview: "Your player pass for the Arcana playtest is ready. Here’s how to join.",
    crest: "ACADEMY OF AURELION", kind: "PLAYTEST PASS", eyebrow: "PLAYER INVITATION",
    headline: "Aurelion awaits.", lead: "You’re invited to play on the Arcana test server. Use the button below to explore the version we’re working on.",
    cta: "Join the test server", recipient: "Issued to", expires: "Redeem by",
    private: "This is a personal, single-use invitation. You have up to 72 hours from issue to redeem it. Please don’t forward the link.",
    session: "After redemption, access lasts up to 8 hours and never beyond the time shown above.",
    sandbox: "Test progress stays separate from the main game. If you’re asked to create an account, use the invited email address and a password just for the test.",
    alt: "If the button doesn’t open, copy the link below and paste it into your browser.", sign: "The Arcana team",
  },
};

const c = {bg:"#eae8e2", card:"#fffdf7", navy:"#192c42", gold:"#e8c88b", brass:"#795c2c", ink:"#202b36", muted:"#4d5b65", line:"#d9d4c6", light:"#d5dce0"};
const sans="Arial, Helvetica, sans-serif";
const title="Georgia, 'Times New Roman', serif";
const label={fontFamily:sans, fontSize:"11px",lineHeight:"16px",fontWeight:700,letterSpacing:"1.4px",margin:0};
const detail={fontFamily:sans,fontSize:"14px",lineHeight:"21px",color:c.muted,margin:"0 0 14px"};
const css=`@media only screen and (max-width: 600px){.letter-shell>tbody>tr>td{padding:12px 8px!important}.letter-padding>tbody>tr>td{padding-left:20px!important;padding-right:20px!important}.wordmark{font-size:21px!important;letter-spacing:3px!important}.display-title{font-size:34px!important;line-height:40px!important}.utility-label{font-size:10px!important;letter-spacing:.8px!important}} @media only screen and (max-width: 340px){.letter-padding>tbody>tr>td{padding-left:14px!important;padding-right:14px!important}.display-title{font-size:31px!important;line-height:36px!important}.primary-action{padding-left:14px!important;padding-right:14px!important}}`;
export default function Invitation({locale,recipient,expires,link}){
  const t=copy[locale];
  return <Html lang={locale} dir="ltr"><Head><meta name="color-scheme" content="light" /><style>{css}</style></Head><Preview>{t.preview}</Preview>
  <Body style={{backgroundColor:c.bg,margin:0,padding:"0",fontFamily:sans,color:c.ink,WebkitTextSizeAdjust:"100%"}}>
    <Section className="letter-shell" style={{width:"100%",padding:"28px 10px"}}>
      <Container style={{width:"100%",maxWidth:"560px",margin:"0 auto",backgroundColor:c.card,border:"1px solid "+c.line}}>
        <Section className="letter-padding" style={{backgroundColor:c.navy,padding:"20px 34px 26px"}}>
          <Row><Column style={{verticalAlign:"middle"}}><Text className="wordmark" style={{fontFamily:title,color:"#fff6e3",fontSize:"25px",letterSpacing:"4px",lineHeight:"30px",margin:0}}>ARCANA</Text></Column>
          <Column align="right" style={{verticalAlign:"middle"}}><Text className="utility-label" style={{...label,color:c.gold}}>{t.kind}</Text></Column></Row>
          <Hr style={{border:"none",borderTop:"1px solid #526070",margin:"16px 0 19px"}}/>
          <Text style={{...label,color:c.gold}}>{t.crest}</Text>
        </Section>
        <Section className="letter-padding" style={{padding:"30px 34px 20px"}}>
          <Text style={{...label,color:c.brass}}>{t.eyebrow}</Text>
          <Heading as="h1" className="display-title" style={{fontFamily:title,fontWeight:400,fontSize:"40px",lineHeight:"46px",letterSpacing:"-0.8px",margin:"10px 0 16px",color:c.ink}}>{t.headline}</Heading>
          <Text style={{fontSize:"16px",lineHeight:"24px",margin:"0 0 20px",color:c.ink}}>{t.lead}</Text>
          <Button className="primary-action" href={link} style={{fontFamily:sans,backgroundColor:c.navy,border:"1px solid #30485d",borderRadius:"4px",padding:"14px 21px",fontWeight:700,fontSize:"15px",lineHeight:"20px",color:"#fffaf0",textDecoration:"none"}}>{t.cta}</Button>
          <Section style={{backgroundColor:"#f3efe5",borderLeft:"3px solid #a6844e",marginTop:"24px",padding:"12px 15px"}}>
            <Text style={{fontSize:"13px",lineHeight:"20px",margin:0,color:c.ink,overflowWrap:"anywhere",wordBreak:"break-word"}}><strong>{t.recipient}:</strong> {recipient}<br/><strong>{t.expires}:</strong> {expires}</Text>
          </Section>
          <Text style={{...detail,marginTop:"19px"}}>{t.private}</Text>
          <Text style={detail}>{t.session}</Text>
          <Text style={detail}>{t.sandbox}</Text>
          <Text style={{...detail,fontFamily:title,fontStyle:"italic",fontSize:"17px",color:c.ink,margin:"18px 0 0"}}>{t.sign}</Text>
        </Section>
        <Section className="letter-padding" data-skip-in-text="true" style={{borderTop:"1px solid "+c.line,padding:"16px 34px",backgroundColor:"#f6f3eb"}}>
          <Text style={{...detail,fontSize:"12px",lineHeight:"18px",margin:"0 0 5px"}}>{t.alt}</Text>
          <Text style={{fontFamily:sans,color:c.muted,fontSize:"12px",lineHeight:"17px",margin:0,overflowWrap:"anywhere",wordBreak:"break-all"}}>{link}</Text>
        </Section>
      </Container>
    </Section>
  </Body></Html>;
}
