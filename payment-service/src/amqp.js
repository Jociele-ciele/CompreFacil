const amqplib = require('amqplib');
let channel;
let connection;

async function connect(retries = 0) {
  const url = process.env.RABBITMQ_URL || 'amqp://localhost';
  try {
    connection = await amqplib.connect(url);
    channel = await connection.createChannel();
    await channel.assertExchange('payments', 'topic', { durable: true });
    console.log('Connected to RabbitMQ');
  } catch (err) {
    const delay = Math.min(10000, 1000 * Math.pow(2, retries));
    console.error(`AMQP connect failed, retrying in ${delay}ms`, err.message || err);
    await new Promise(r => setTimeout(r, delay));
    return connect(retries + 1);
  }
}

async function publish(exchange, routingKey, message) {
  if (!channel) throw new Error('AMQP channel not initialized');
  // marcar mensagem como persistente para maior durabilidade
  channel.publish(exchange, routingKey, Buffer.from(message), { persistent: true });
}

async function close() {
  try { await channel.close(); } catch (e) {}
  try { await connection.close(); } catch (e) {}
}

module.exports = { connect, publish, close };
