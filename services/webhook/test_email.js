const nodemailer = require('nodemailer');

const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: 'arkooprebuildai@gmail.com',
    pass: 'tqphvevoalzsdbvb'
  }
});

async function runTest() {
  try {
    const info = await transporter.sendMail({
      from: '"ARKOO Pre-Build AI" <arkooprebuildai@gmail.com>',
      to: 'newleadnotification001@gmail.com',
      subject: '[TEST] Truly Sent from arkooprebuildai to newleadnotification001',
      html: '<h1>Success</h1><p>The automated script is able to send emails successfully!</p>'
    });
    console.log("Email sent successfully: " + info.messageId);
  } catch (err) {
    console.error("Failed to send email:", err.message);
  }
}

runTest();
