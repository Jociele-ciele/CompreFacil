require('dotenv').config();
const amqp = require('./amqp');

async function start() {
  await amqp.connect();
  await amqp.consume((msg) => {
    try {
      const content = JSON.parse(msg.content.toString());
      console.log('Received event:', content);
      if (content && content.action === 'payment.requested') {
        // Notificar usuário sobre recebimento da solicitação
        console.log(`Notify user ${content.transaction.user_id}: payment requested (id=${content.transaction.id})`);
      } else if (content && content.action === 'payment.confirmed') {
        // Notificar usuário sobre confirmação
        console.log(`Notify user ${content.transaction.user_id}: payment confirmed (id=${content.transaction.id})`);
      } else {
        console.log('Unknown event action');
      }
      // Em produção: enviar email/Push/SMS
      amqp.ack(msg);
    } catch (err) {
      console.error('Invalid message', err);
      amqp.nack(msg);
    }
  });
}

start().catch(err => {
  console.error('Notification service failed', err);
  process.exit(1);
});
