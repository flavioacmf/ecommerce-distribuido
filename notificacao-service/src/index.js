const amqp = require('amqplib');

const RABBITMQ_URL = process.env.RABBITMQ_URL || 'amqp://localhost';
const FILA_PRINCIPAL = 'pedido_criado';
const FILA_DLQ = 'pedido_criado_dlq';
const EXCHANGE_DLQ = 'dlq_exchange';

async function iniciarNotificacao() {
    try {
        const conexao = await amqp.connect(RABBITMQ_URL);
        const canal = await conexao.createChannel();

        // 1. Configurar a DLQ
        await canal.assertExchange(EXCHANGE_DLQ, 'direct', { durable: true });
        await canal.assertQueue(FILA_DLQ, { durable: true });
        await canal.bindQueue(FILA_DLQ, EXCHANGE_DLQ, 'dlq_key');

        // 2. Configurar a Fila Principal apontando para a DLQ em caso de falha
        await canal.assertQueue(FILA_PRINCIPAL, {
            durable: true,
            arguments: {
                'x-dead-letter-exchange': EXCHANGE_DLQ,
                'x-dead-letter-routing-key': 'dlq_key'
            }
        });

        console.log(`[*] Aguardando eventos para Notificação...`);

        canal.consume(FILA_PRINCIPAL, (msg) => {
            if (msg !== null) {
                const pedido = JSON.parse(msg.content.toString());
                
                try {
                    // Simulação de erro: se o ID do pedido for par, vamos simular uma falha
                    if (pedido.id % 2 === 0) {
                        throw new Error("Erro ao enviar e-mail de notificação");
                    }

                    console.log(`[NOTIFICAÇÃO] E-mail enviado para o cliente ${pedido.cliente} (Pedido: ${pedido.id})`);
                    canal.ack(msg); // Sucesso: remove da fila

                } catch (erro) {
                    console.error(`[ERRO] Falha na notificação do pedido ${pedido.id}. Enviando para DLQ...`);
                    // Rejeita a mensagem SEM reenviar para a fila principal (requeue: false)
                    // Isso faz com que ela caia automaticamente na DLQ
                    canal.nack(msg, false, false);
                }
            }
        });

    } catch (erro) {
        console.error("[NOTIFICAÇÃO] Erro:", erro);
        setTimeout(iniciarNotificacao, 5000);
    }
}

iniciarNotificacao();