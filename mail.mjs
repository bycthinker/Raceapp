export const mailReady=()=>Boolean(process.env.RESEND_API_KEY&&process.env.MAIL_FROM&&process.env.APP_ORIGIN&&process.env.PRIVACY_CONTACT&&process.env.PRIVACY_CONTROLLER);
export async function sendSecurityEmail(email,kind,token,locale='fr'){
 if(!mailReady())throw Error('Service email non configuré');
 const url=new URL('/compte.html',process.env.APP_ORIGIN);url.hash=kind+'='+token;
 const [reset,verify,notice]={
   fr:['Réinitialiser le mot de passe','Vérifier ton adresse e-mail','Lien valable 30 minutes. Si tu n’es pas à l’origine de cette demande, ignore ce message.'],
   en:['Reset your password','Verify your email address','This link expires in 30 minutes. If you did not request it, ignore this email.'],
   'pt-BR':['Redefina sua senha','Confirme seu e-mail','Este link expira em 30 minutos. Se você não fez essa solicitação, ignore este e-mail.']
 }[locale];
 url.searchParams.set('lang',locale);
 const subject='TacticLap — '+(kind==='reset'?reset:verify);
 const r=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:'Bearer '+process.env.RESEND_API_KEY,'Content-Type':'application/json'},body:JSON.stringify({from:process.env.MAIL_FROM,to:[email],subject,text:subject+'\n\n'+url.href+'\n\n'+notice}),signal:AbortSignal.timeout(10000)});
 if(!r.ok)throw Error('Envoi email impossible');
}