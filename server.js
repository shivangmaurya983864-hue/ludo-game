// Install Node.js, run 'npm init -y' in a new folder, then 'npm install socket.io express'
// Store this file in the 'server' folder. Run with 'node server.js'
const express = require('express');
const app = express();
const http = require('http');
const server = http.createServer(app);
const { Server } = require("socket.io");
const io = new Server(server, {
    cors: { origin: "*"} // Required for remote clients (pro feature)
});

app.use(express.static('../')); // Serve the client folder (index.html etc.)

// Game Room Management (Pro feature for 2-player matchmaking)
let activeRooms = {
    // room_id: { players: ['id1', 'id2'], gameState: {...} }
};

io.on('connection', (socket) => {
    console.log('A user connected: ' + socket.id);

    socket.on('joinRoom', (roomId) => {
        // Room logic
        let room = activeRooms[roomId];
        if(!room) {
            // First player connects
            activeRooms[roomId] = { players: [socket.id], currentTurn: 'red' };
            socket.join(roomId);
            socket.emit('playerAssignment', { player: 'red' });
            console.log(`P1 joined room: ${roomId}`);
        } else if (room.players.length === 1) {
            // Second player connects
            room.players.push(socket.id);
            socket.join(roomId);
            socket.emit('playerAssignment', { player: 'green' });
            // Start game signal
            io.to(roomId).emit('chatMessage', { user: 'SERVER', text: 'P2 joined! Red goes first.' });
            console.log(`P2 joined room: ${roomId}`);
        } else {
            // Room is full
            socket.emit('roomFull');
        }
    });

    // Zero-lag real-time syncing
    socket.on('diceRollResult', (data) => {
        // Relay result to other player instantly
        io.to(data.room).emit('onDiceRoll', { player: data.player, value: data.value });
    });

    // Sync movements (needs security check in full production)
    socket.on('syncPawnMove', (data) => {
        socket.to(data.room).emit('pawnMoveRelay', data);
    });

    socket.on('disconnect', () => {
        console.log('User disconnected: ' + socket.id);
        // Clean up rooms, notify other player of disconnect
    });
});

// Port can be configured for production hosting (e.g., Render, Railway)
const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
    console.log(`LUDO SERVER listening on *:${PORT}`);
});