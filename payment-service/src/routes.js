const express = require('express');
const router = express.Router();
const amqp = require('./amqp');
const db = require('./db');

// Cria transação com status pending e publica evento para notificação
router.post('/payments', async (req, res) => {
  const { amount, userId } = req.body;
  if (!amount || !userId) return res.status(400).json({ error: 'amount and userId required' });

  try {
    const result = await db.query(
      'INSERT INTO transactions (user_id, amount, status) VALUES ($1, $2, $3) RETURNING *',
      [userId, amount, 'pending']
    );
    const transaction = result.rows[0];

    const event = { action: 'payment.requested', transaction };
    await amqp.publish('payments', 'payment.requested', JSON.stringify(event));

    res.status(201).json({ status: 'pending', transaction });

    // Agendar confirmação automática (simula processamento)
    const autoSeconds = parseInt(process.env.AUTO_CONFIRM_SECONDS || '0', 10);
    if (autoSeconds > 0) {
      setTimeout(async () => {
        try {
          // idempotência: só confirmar se ainda estiver pendente
          const sel = await db.query('SELECT * FROM transactions WHERE id = $1', [transaction.id]);
          if (sel.rowCount === 0) return console.warn('Auto-confirm: transaction not found', transaction.id);
          if (sel.rows[0].status === 'success') return console.log('Auto-confirm: already confirmed', transaction.id);

          const update = await db.query('UPDATE transactions SET status = $1 WHERE id = $2 RETURNING *', ['success', transaction.id]);
          const confirmed = update.rows[0];
          const evt = { action: 'payment.confirmed', transaction: confirmed };
          await amqp.publish('payments', 'payment.confirmed', JSON.stringify(evt));
          console.log(`Auto-confirmed transaction ${transaction.id}`);
        } catch (e) {
          console.error('Auto-confirm failed', e);
        }
      }, autoSeconds * 1000);
    }
  } catch (err) {
    console.error('Create transaction failed', err);
    res.status(500).json({ error: 'create transaction failed' });
  }
});

// Confirma transação (simples endpoint para simular confirmação)
router.post('/payments/:id/confirm', async (req, res) => {
  const { id } = req.params;
  try {
    // Garantir idempotência: verificar status atual
    const sel = await db.query('SELECT * FROM transactions WHERE id = $1', [id]);
    if (sel.rowCount === 0) return res.status(404).json({ error: 'transaction not found' });
    const current = sel.rows[0];
    if (current.status === 'success') return res.json({ status: 'already_confirmed', transaction: current });

    const update = await db.query('UPDATE transactions SET status = $1 WHERE id = $2 RETURNING *', ['success', id]);
    const transaction = update.rows[0];

    const event = { action: 'payment.confirmed', transaction };
    await amqp.publish('payments', 'payment.confirmed', JSON.stringify(event));

    res.json({ status: 'confirmed', transaction });
  } catch (err) {
    console.error('Confirm transaction failed', err);
    res.status(500).json({ error: 'confirm failed' });
  }
});

module.exports = router;
