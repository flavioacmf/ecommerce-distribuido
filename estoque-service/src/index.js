const express = require('express');
const app = express();
app.use(express.json());

// Simulação de banco de dados em memória [cite: 36, 57]
const estoque = {
  "1": { nome: "Teclado Mechanical", quantidade: 10 },
  "2": { nome: "Mouse Gamer", quantidade: 5 }
};

// Endpoint para verificar disponibilidade [cite: 57]
app.post('/estoque/verificar', (req, res) => {
  const { produtoId, quantidade } = req.body;
  const produto = estoque[produtoId];

  if (!produto) {
    return res.status(404).json({ erro: "Produto não encontrado" }); // [cite: 58]
  }

  if (produto.quantidade >= quantidade) {
    console.log(`Estoque confirmado para o produto ${produtoId}`);
    return res.status(200).json({ disponivel: true }); // [cite: 58]
  }

  return res.status(400).json({ disponivel: false, motivo: "Quantidade insuficiente" }); // [cite: 58]
});

const PORT = 3001;
app.listen(PORT, () => console.log(`Serviço de Estoque rodando na porta ${PORT}`));