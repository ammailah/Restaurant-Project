import nodemailer from 'nodemailer'
import { env } from '../env'
import { RESTAURANT_NAME } from '@saltline/shared'

const transport = nodemailer.createTransport({
  host: env.SMTP_HOST,
  port: env.SMTP_PORT,
  secure: env.SMTP_PORT === 465,
  auth: { user: env.SMTP_USER, pass: env.SMTP_PASS },
})

/**
 * The ONLY email this system sends. No status emails, no marketing.
 * The code is short-lived and useless on its own after 10 minutes.
 */
export async function sendOtpEmail(email: string, code: string) {
  await transport.sendMail({
    from: env.MAIL_FROM,
    to: email,
    subject: `Your ${RESTAURANT_NAME} verification code`,
    text: `Your verification code is ${code}. It expires in 10 minutes. If you didn't request this, you can ignore this email.`,
    html: `<p>Your verification code is</p><p style="font-size:28px;letter-spacing:6px;font-weight:700">${code}</p><p>It expires in 10 minutes. If you didn't request this, you can ignore this email.</p>`,
  })
}
