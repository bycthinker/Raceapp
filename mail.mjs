export const mailReady=()=>Boolean(process.env.RESEND_API_KEY&&process.env.MAIL_FROM&&process.env.APP_ORIGIN&&process.env.PRIVACY_CONTACT&&process.env.PRIVACY_CONTROLLER);
export async function sendSecurityEmail(email,kind,token){
 if(!mailReady())throw Error('Service email non configuré');
 const url=new URL('/compte.html',process.env.APP_ORIGIN);url.hash=kind+'='+token;
 const subject=kind==='reset'?'Raceapp — Réinitialiser le mot de passe':'Raceapp — Vérifier ton adresse e-mail';
 const r=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:'Bearer '+process.env.RESEND_API_KEY,'Content-Type':'application/json'},body:JSON.stringify({from:process.env.MAIL_FROM,to:[email],subject,text:subject+'\n\n'+url.href+'\n\nLien valable 30 minutes. Si tu n’es pas à l’origine de cette demande, ignore ce message.'}),signal:AbortSignal.timeout(10000)});
 if(!r.ok)throw Error('Envoi email impossible');
}