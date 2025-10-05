const amqplib = require('amqplib');
let channel;
let connection;

async function connect(retries = 0) {
  const url = process.env.RABBITMQ_URL || 'amqp://localhost';
  try {
    connection = await amqplib.connect(url);
    channel = await connection.createChannel();
  await channel.assertExchange('payments', 'topic', { durable: true });
    const q = await channel.assertQueue('', { exclusive: true });
    await channel.bindQueue(q.queue, 'payments', 'payment.requested');
    await channel.bindQueue(q.queue, 'payments', 'payment.confirmed');
    console.log('Notification service connected to RabbitMQ');
    return q.queue;
  } catch (err) {
    const delay = Math.min(10000, 1000 * Math.pow(2, retries));
    console.error(`AMQP connect failed, retrying in ${delay}ms`, err.message || err);
    await new Promise(r => setTimeout(r, delay));
    return connect(retries + 1);
  }
}

async function consume(onMessage) {
  if (!channel) await connect();
  const q = await channel.assertQueue('', { exclusive: true });
  await channel.bindQueue(q.queue, 'payments', 'payment.requested');
  await channel.bindQueue(q.queue, 'payments', 'payment.confirmed');
  channel.consume(q.queue, onMessage, { noAck: false });
}

function ack(msg) { channel.ack(msg); }
function nack(msg) { channel.nack(msg); }

module.exports = { connect, consume, ack, nack };
