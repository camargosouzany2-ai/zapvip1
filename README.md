# ZapVIP

App de mensagens e ligações (voz e vídeo) que roda no navegador e instala no celular como app (PWA).

## Rodar no seu computador
    npm install
    npm start
Abra http://localhost:3000

## Colocar na internet (para amigos de qualquer lugar)
O servidor precisa de HTTPS, senão o celular não libera microfone, câmera nem modo offline.
- Render, Railway ou Fly.io: envie esta pasta, comando de build `npm install`, comando de início `npm start`.
  Já vem com HTTPS. Crie um disco persistente e defina a variável DATA_FILE com um caminho dentro dele
  (ex.: /data/data.json), senão as conversas somem quando o servidor reinicia.
- VPS própria: instale Node 18+, rode `npm start` e coloque o Caddy na frente para ter HTTPS.

## Instalar no celular
Abra o endereço no Chrome, menu ⋮ e "Instalar app" (no iPhone: Compartilhar e "Adicionar à Tela de Início").

## Limites
- Não há confirmação por SMS (precisa de um serviço pago como Twilio). A conta é número + senha.
- Ligações usam WebRTC com STUN gratuito. Em algumas redes de operadora pode ser preciso um servidor TURN.
- Ligações só tocam com o app aberto (não há notificação push).
- Os dados ficam num arquivo JSON, bom para algumas centenas de pessoas.
