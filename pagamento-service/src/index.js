const amqp = require('amqplib');

const RABBITMQ_URL = process.env.RABBITMQ_URL || 'amqp://localhost';
const FILA = 'pedido_criado';

async function processarPagamento() {
    try {
        const conexao = await amqp.connect(RABBITMQ_URL);
        const canal = await conexao.createChannel();

        // Garante que a fila existe [cite: 71]
        await canal.assertQueue(FILA, { durable: true });
        
        console.log(`[*] Aguardando eventos de 'pedido_criado' no Serviço de Pagamento...`);

        // Define que o serviço processa uma mensagem por vez
        canal.prefetch(1);

        canal.consume(FILA, (msg) => {
            if (msg !== null) {
                const pedido = JSON.parse(msg.content.toString());
                
                console.log(`[PAGAMENTO] Processando pedido ID: ${pedido.id} para o cliente: ${pedido.cliente}...`);

                // Simulação de processamento (sucesso ou falha aleatória) 
                const sucesso = Math.random() > 0.2; // 80% de chance de sucesso

                setTimeout(() => {
                    if (sucesso) {
                        console.log(`[SUCESSO] Pagamento do pedido ${pedido.id} aprovado!`);
                    } else {
                        console.log(`[FALHA] Pagamento do pedido ${pedido.id} recusado.`);
                    }
                    
                    // Confirma que a mensagem foi processada e pode sair da fila
                    canal.ack(msg);
                }, 2000);
            }
        });

    } catch (erro) {
        console.error("[PAGAMENTO] Erro de conexão:", erro);
        // Tenta reconectar após 5 segundos se falhar
        setTimeout(processarPagamento, 5000);
    }
}

processarPagamento();