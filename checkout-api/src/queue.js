const amqp = require('amqplib');

async function enviarParaFila(nomeFila, mensagem) {
    try {
        // Conecta ao RabbitMQ usando a variável de ambiente que definimos no docker-compose
        const conexao = await amqp.connect(process.env.RABBITMQ_URL || 'amqp://localhost');
        const canal = await conexao.createChannel();

        // Garante que a fila existe
        await canal.assertQueue(nomeFila, { durable: true });

        // Envia a mensagem (precisa ser um Buffer)
        canal.sendToQueue(nomeFila, Buffer.from(JSON.stringify(mensagem)), {
            persistent: true
        });

        console.log(`[Queue] Mensagem enviada para a fila ${nomeFila}`);

        // Fecha a conexão após um curto período
        setTimeout(() => {
            conexao.close();
        }, 500);
    } catch (erro) {
        console.error("[Queue] Erro ao enviar mensagem:", erro);
    }
}

module.exports = { enviarParaFila };