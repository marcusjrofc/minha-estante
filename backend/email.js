import nodemailer from 'nodemailer';

let transporter = null;

function obterTransporter() {
    if (transporter) return transporter;

    const remetente = process.env.EMAIL_REMETENTE;
    const senhaApp = process.env.EMAIL_SENHA_APP;

    if (!remetente || !senhaApp) {
        return null;
    }

    transporter = nodemailer.createTransport({
        service: 'gmail',
        auth: {
            user: remetente,
            pass: senhaApp,
        },
    });

    return transporter;
}

function escaparHtml(texto = '') {
    return String(texto)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

export async function enviarCodigoRecuperacao({ email, nome = '', codigo }) {
    const mailTransporter = obterTransporter();
    const remetente = process.env.EMAIL_REMETENTE;
    const nomeRemetente = process.env.EMAIL_NOME || 'Minha Estante';

    if (!mailTransporter) {
        console.log(`[MODO TESTE] Código de recuperação para ${email}: ${codigo}`);
        return;
    }

    const saudacao = nome ? `Olá, ${escaparHtml(nome)}!` : 'Olá!';
    const saudacaoTexto = nome ? `Olá, ${nome}!` : 'Olá!';

    await mailTransporter.sendMail({
        from: {
            name: nomeRemetente,
            address: remetente,
        },
        to: email,
        subject: 'Código de recuperação — Minha Estante',
        text: `${saudacaoTexto}\n\nSeu código de recuperação de senha é: ${codigo}\n\nEle expira em 15 minutos. Se você não solicitou isso, ignore este e-mail.`,
        html: `
            <div style="font-family: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif; color: #1f2937; max-width: 480px; margin: 0 auto; padding: 24px; border: 1px solid #d6d3cd; border-radius: 12px;">
                <h2 style="margin: 0 0 12px; color: #2f5d50;">Minha Estante</h2>
                <p style="margin: 0 0 16px;">${saudacao}</p>
                <p style="margin: 0 0 16px;">Use o código abaixo para redefinir a sua senha:</p>
                <div style="font-size: 28px; font-weight: 700; letter-spacing: 6px; text-align: center; padding: 14px; background: #f4f1ea; border-radius: 8px; margin: 0 0 16px;">
                    ${escaparHtml(codigo)}
                </div>
                <p style="margin: 0; font-size: 13px; color: #6b7280;">
                    Este código expira em 15 minutos. Se você não solicitou a recuperação de senha, pode ignorar este e-mail.
                </p>
            </div>
        `,
    });
}