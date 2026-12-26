import { name } from "nodemailer/lib/package-info.js";

function escaparHtml(texto){
    return String(texto || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

export async function enviarCodigoRecuperacao({email, nome, codigo}) {
    const apiKey = process.env.BREVO_API_KEY?.trim();
    const remetenteEmail = process.env.EMAIL_REMETENTE?.trim();
    const remetenteNome = process.env.EMAIL_NOME?.trim() || 'Minha Estante';

    if(!apiKey || !remetenteEmail){
        console.log('==============================================');
        console.log(`[MODO TESTE] Código de recuperação para ${email}: ${codigo}`);
        console.log('Válido por 15 minutos.');
        console.log('==============================================');
        return;
    }

    const resposta = await fetch('https://api.brevo.com/v3/smtp/email',{
        method: 'POST',
        headers: {
            accept: 'application/json',
            'api-key': apiKey,
            'content-type': 'application/json',
        },
        body: JSON.stringify({
            sender: {name: remetenteNome, email: remetenteEmail},
            to:[{email, name:nome}],
            subject: 'Código de recuperação - Minha Estante',
            textContent: `Olá, ${nome}!\n\nSeu código para redefinir a senha é: ${codigo}\n\nEste código expira em 15  inutos. Se você não solicitou isso, ignore este e-mail.`,
            htmlContent:`
                <div style="font-family: sans-serif; color: #222; max-width: 480px;">
                    <h2>Recuperação de senha</h2>
                    <p>Olá, <strong>${escaparHtml(nome)}</strong>!</p>
                    <p>Use o código abaixo para redefinir a sua senha na Minha Estante:</p>
                    <p style="font-size: 28px; font-weight: bold; letter-spacing: 6px; background: #f4f4f4; padding: 12px 16px; border-radius: 6px; text-align: center;">
                        ${codigo}
                    </p>
                    <p style="font-size: 13px; color: #555;">
                        Este código expira em 15 minutos. Se você não solicitou esta alteração, pode ignorar este e-mail.
                    </p>
                </div>
            `,
        }),
    });

    if(!resposta.ok){
        const detalhe = await resposta.text().catch(() => '');
        throw new Error(`Erro ao enviar e-mail pelo Brevo (${resposta.status}): ${detalhe}`);
    }
}