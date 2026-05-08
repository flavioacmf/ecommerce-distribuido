const express = require('express');
const axios = require('axios');
const CircuitBreaker = require('opossum'); // Importa o Circuit Breaker
const { enviarParaFila } = require('./queue');

const app = express();
app.use(express.json());

const ESTOQUE_SERVICE_URL = process.env.ESTOQUE_URL || 'http://localhost:3001';

// --- CONFIGURAÇÃO DO CIRCUIT BREAKER ---
const opcoes = {
  timeout: 3000, // Se a requisição demorar mais de 3s, falha
  errorThresholdPercentage: 50, // Abre o circuito se 50% das chamadas falharem
  resetTimeout: 10000 // Tenta fechar o circuito novamente após 10 segundos
};

// Função que faz a chamada real ao estoque
const verificarEstoque = async (dados) => {
  const response = await axios.post(`${ESTOQUE_SERVICE_URL}/estoque/verificar`, dados);
  return response.data;
};

// Instância do disjuntor (Circuit Breaker)
const breaker = new CircuitBreaker(verificarEstoque, opcoes);

// Feedback do status do circuito no console
breaker.on('open', () => console.log('--- CIRCUIT BREAKER ABERTO (Estoque fora do ar) ---'));
breaker.on('halfOpen', () => console.log('--- CIRCUIT BREAKER MEIO-ABERTO (Testando estoque) ---'));
breaker.on('close', () => console.log('--- CIRCUIT BREAKER FECHADO (Sistema operando normalmente) ---'));

breaker.fallback(() => ({ disponivel: false, erro: "Serviço de estoque temporariamente indisponível (Circuit Breaker)" }));
// ----------------------------------------

app.post('/pedidos', async (req, res) => {
  const { produtoId, quantidade, cliente } = req.body;

  try {
    // Agora chamamos através do BREAKER, não mais direto pelo axios
    const resultadoEstoque = await breaker.fire({ produtoId, quantidade });

    if (resultadoEstoque.disponivel) {
      const pedido = {
        id: Math.floor(Math.random() * 10000),
        cliente,
        produtoId,
        quantidade,
        data: new Date()
      };

      // Comunicação Assíncrona (RabbitMQ)
      await enviarParaFila('pedido_criado', pedido);

      console.log(`[EVENTO] Pedido ${pedido.id} enviado para o RabbitMQ.`);
      
      return res.status(201).json({ 
        mensagem: "Pedido em processamento!",
        pedidoId: pedido.id 
      });
    } else {
        return res.status(400).json({ erro: resultadoEstoque.erro || "Estoque insuficiente" });
    }

  } catch (error) {
    console.error(`Erro: ${error.message}`);
    return res.status(500).json({ erro: "Erro ao processar pedido" });
  }
});

const PORT = 3000;
app.listen(PORT, () => console.log(`Checkout API rodando na porta ${PORT}`));