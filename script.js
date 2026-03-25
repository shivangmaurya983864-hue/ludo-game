const socket = io();

const overlay = document.getElementById('overlay');
const joinBtn = document.getElementById('join-btn');
const gameIdInput = document.getElementById('game-id-input');
const roomStatusText = document.getElementById('room-status');
const playerIndicator = document.getElementById('player-indicator');
const diceP1 = document.getElementById('dice-p1');
const diceP2 = document.getElementById('dice-p2');

// Game State
let gameState = {
    myPlayer: null,
    currentTurn: 'red',
    redPositions: [-1, -1],
    greenPositions: [-1, -1],
    diceValue: 1
};

// ================= JOIN ROOM =================
joinBtn.addEventListener('click', () => {
    const gameId = gameIdInput.value.trim();
    if (gameId) {
        socket.emit('joinRoom', gameId);
        roomStatusText.innerText = "Connecting...";
    }
});

socket.on('playerAssignment', (data) => {
    overlay.style.display = 'none';
    gameState.myPlayer = data.player;

    playerIndicator.innerText =
        data.player === 'red' ? 'You are P1 (Red)' : 'You are P2 (Green)';

    playerIndicator.className =
        'status-badge ' + (data.player === 'red' ? 'red-turn-active' : 'green-turn-active');
});

socket.on('roomFull', () => {
    roomStatusText.innerText = "Room Full!";
});

// ================= DICE =================
const diceIcons = ["⚀", "⚁", "⚂", "⚃", "⚄", "⚅"];

function handleDiceClick(diceElement) {
    if (gameState.myPlayer !== gameState.currentTurn) return;

    diceElement.classList.add('rolling-active');

    setTimeout(() => {
        const roll = Math.floor(Math.random() * 6) + 1;

        socket.emit('diceRollResult', {
            room: gameIdInput.value.trim(),
            value: roll,
            player: gameState.myPlayer
        });
    }, 500);
}

diceP1.addEventListener('click', () => handleDiceClick(diceP1));
diceP2.addEventListener('click', () => handleDiceClick(diceP2));

socket.on('onDiceRoll', (data) => {
    const diceElement = data.player === 'red' ? diceP1 : diceP2;

    diceElement.innerText = diceIcons[data.value - 1];
    diceElement.classList.remove('rolling-active');

    gameState.diceValue = data.value;

    // TURN SWITCH (if not 6)
    if (data.value !== 6) {
        gameState.currentTurn = data.player === 'red' ? 'green' : 'red';
    }
});

// ================= PAWNS =================
const pawns = {
    'red-1': document.getElementById('pawn-red-1'),
    'red-2': document.getElementById('pawn-red-2'),
    'green-1': document.getElementById('pawn-green-1'),
    'green-2': document.getElementById('pawn-green-2'),
};

// Pawn click
Object.keys(pawns).forEach(pawnId => {
    pawns[pawnId].addEventListener('click', () => {
        if (gameState.myPlayer !== gameState.currentTurn) return;
        movePawn(pawnId);
    });
});

// ================= MOVE LOGIC =================
function movePawn(pawnId) {
    const player = pawnId.startsWith('red') ? 'red' : 'green';

    let positions = player === 'red'
        ? gameState.redPositions
        : gameState.greenPositions;

    let index = pawnId.endsWith('1') ? 0 : 1;
    let currentPos = positions[index];

    // Rule: 6 pe hi entry
    if (currentPos === -1 && gameState.diceValue === 6) {
        positions[index] = 0;
    }
    else if (currentPos >= 0) {
        positions[index] += gameState.diceValue;

        // limit (simple finish)
        if (positions[index] > 20) positions[index] = 20;
    }
    else {
        return; // invalid move
    }

    movePawnToPosition(pawnId, positions[index]);

    // sync to other player
    socket.emit('syncPawnMove', {
        room: gameIdInput.value.trim(),
        pawnId,
        pos: positions[index]
    });
}

// ================= SYNC =================
socket.on('pawnMoveRelay', (data) => {
    movePawnToPosition(data.pawnId, data.pos);
});

// ================= PATH =================
function getPathCoordinates(player, pos) {
    const baseY = player === 'red' ? 450 : 550;

    return {
        cx: 100 + pos * 30,
        cy: baseY
    };
}

// ================= RENDER =================
function movePawnToPosition(pawnId, pos) {
    const pawn = pawns[pawnId];
    const player = pawnId.startsWith('red') ? 'red' : 'green';

    const coords = getPathCoordinates(player, pos);

    pawn.setAttribute('cx', coords.cx);
    pawn.setAttribute('cy', coords.cy);
}