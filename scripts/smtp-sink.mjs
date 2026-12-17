// Local mail catcher for development: accepts any SMTP on :2525 and appends
// messages to .mail-log. Point .env at SMTP_HOST=127.0.0.1 / SMTP_PORT=2525 to
// test the verification email flow without a real mail server.
//   node scripts/smtp-sink.mjs
import net from 'node:net'
import { appendFileSync } from 'node:fs'

const server = net.createServer((sock) => {
  let inData = false
  let body = ''
  const reply = (s) => {
    if (!sock.destroyed) sock.write(s)
  }
  sock.on('error', () => {})
  reply('220 localhost ESMTP\r\n')
  sock.on('data', (chunk) => {
    const text = chunk.toString()
    if (inData) {
      body += text
      if (body.includes('\r\n.\r\n')) {
        appendFileSync('.mail-log', body + '\n=====\n')
        body = ''
        inData = false
        reply('250 OK\r\n')
      }
      return
    }
    for (const line of text.split('\r\n')) {
      const cmd = line.toUpperCase()
      if (cmd.startsWith('EHLO') || cmd.startsWith('HELO')) reply('250-localhost\r\n250 AUTH PLAIN LOGIN\r\n')
      else if (cmd.startsWith('AUTH')) reply('235 ok\r\n')
      else if (cmd.startsWith('MAIL') || cmd.startsWith('RCPT') || cmd.startsWith('NOOP')) reply('250 OK\r\n')
      else if (cmd.startsWith('DATA')) {
        inData = true
        reply('354 end with .\r\n')
      } else if (cmd.startsWith('QUIT')) {
        reply('221 bye\r\n')
        sock.end()
      } else if (line.trim() === '') continue
      else reply('250 OK\r\n')
    }
  })
})

server.listen(2525, '0.0.0.0', () => console.log('SMTP sink listening on :2525'))
