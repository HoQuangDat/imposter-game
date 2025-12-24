import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import { fileURLToPath } from 'url';
import { dirname } from 'path';
import os from 'os';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const app = express();
app.use(cors());
app.use(express.json());

const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

// Get local IP address
function getLocalIP() {
  const interfaces = os.networkInterfaces();
  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name]) {
      // Skip internal and non-IPv4 addresses
      if (iface.family === 'IPv4' && !iface.internal) {
        return iface.address;
      }
    }
  }
  return 'localhost';
}

const localIP = getLocalIP();
const PORT = 3001;

// Game definitions
const games = [
  {
    id: 'spy',
    name: 'Gián Điệp',
    minPlayers: 2, // Changed to 2 for testing (recommended: 4+ for real game)
    maxPlayers: 20,
    description: 'Tìm ra ai là gián điệp trong nhóm'
  }
];

// Import keyword pairs
import { getRandomKeywordPair } from './keywords.js';

// Store rooms in memory
const rooms = new Map();

io.on('connection', (socket) => {
  console.log('Client connected:', socket.id);

  socket.on('getGames', () => {
    socket.emit('gamesList', games);
  });

  socket.on('createRoom', (gameId) => {
    const game = games.find(g => g.id === gameId);
    if (!game) {
      socket.emit('error', 'Game không tồn tại');
      return;
    }

    const roomId = Math.random().toString(36).substring(7);
    const adminToken = Math.random().toString(36).substring(2); // Generate admin token
    
    const room = {
      id: roomId,
      gameId: game.id,
      game: game,
      players: [],
      status: 'waiting', // waiting, setup, discussion, voting, result, finished
      createdAt: Date.now(),
      admin: socket.id,
      adminToken: adminToken, // Store admin token
      adminName: 'Admin',
      gameData: null,
      playerMap: {}, // Map socketId to playerName
      currentRound: 0,
      eliminatedPlayers: []
    };

    rooms.set(roomId, room);
    socket.join(roomId);

    console.log(`Room created: ${roomId} for game: ${game.name} by admin ${socket.id}`);
    console.log(`Admin token: ${adminToken}`);
    
    socket.emit('roomCreated', { roomId, game, adminToken });
  });

  socket.on('joinRoom', ({ roomId, playerName }) => {
    const room = rooms.get(roomId);
    
    if (!room) {
      socket.emit('error', 'Phòng không tồn tại');
      return;
    }

    // Check if player already in room by name (important for reconnects)
    const existingPlayer = room.players.find(p => p.name === playerName);
    
    if (existingPlayer) {
      // Update socket ID (player reconnected)
      existingPlayer.socketId = socket.id;
      existingPlayer.id = socket.id;
      room.playerMap[socket.id] = playerName;
      socket.join(roomId);
      
      console.log(`Player ${playerName} reconnected to room ${roomId} with new socket ${socket.id}`);
      socket.emit('joinedRoom', { room, player: existingPlayer });
      
      // If game already started, resend role
      if (room.status === 'playing' && room.gameData) {
        const isSpy = room.gameData.spyNames.includes(playerName);
        const keyword = isSpy ? room.gameData.spyKeyword : room.gameData.citizenKeyword;
        
        console.log(`  🔄 Resending role to ${playerName}:`);
        console.log(`     isSpy = ${isSpy} (spyNames: ${room.gameData.spyNames.join(', ')})`);
        console.log(`     keyword = ${keyword}`);
        
        socket.emit('roleAssigned', {
          role: isSpy ? 'spy' : 'citizen',
          keyword: keyword,
          roundNumber: room.gameData.roundNumber
        });
        console.log(`  ✅ Role resent to ${playerName}: ${isSpy ? 'SPY 🕵️' : 'CITIZEN 👤'} - Keyword: ${keyword}`);
      }
      
      return;
    }

    // New player joining
    if (room.status !== 'waiting') {
      socket.emit('error', 'Game đã bắt đầu, không thể tham gia');
      return;
    }

    if (room.players.length >= room.game.maxPlayers) {
      socket.emit('error', 'Phòng đã đầy');
      return;
    }

    const player = {
      id: socket.id,
      socketId: socket.id,
      name: playerName,
      joinedAt: Date.now()
    };

    room.players.push(player);
    room.playerMap[socket.id] = playerName;
    socket.join(roomId);

    console.log(`Player ${playerName} joined room ${roomId} with socket ${socket.id}`);
    
    socket.emit('joinedRoom', { room, player });
    io.to(roomId).emit('playerJoined', { room });
  });

  // Admin moves to setup phase (choose spies)
  socket.on('startGame', ({ roomId, adminToken }) => {
    const room = rooms.get(roomId);
    
    if (!room) {
      socket.emit('error', 'Phòng không tồn tại');
      return;
    }

    if (adminToken !== room.adminToken && socket.id !== room.admin) {
      socket.emit('error', 'Chỉ admin mới có thể bắt đầu game');
      return;
    }
    
    // Update admin socket ID
    room.admin = socket.id;

    if (room.players.length < room.game.minPlayers) {
      socket.emit('error', `Cần ít nhất ${room.game.minPlayers} người chơi`);
      return;
    }

    room.status = 'setup';
    room.currentRound = 1;

    console.log(`\n🎮 Game entering setup phase in room ${roomId}`);
    console.log(`   Players: ${room.players.length}`);
    
    // Emit to admin only - show spy selection screen
    socket.emit('enterSetup', { room });
  });

  // Admin assigns spies and keywords (manual or auto)
  socket.on('assignSpies', ({ roomId, spyIds, auto, citizenKeyword, spyKeyword, adminToken }) => {
    console.log('\n🎯 assignSpies event received:');
    console.log('  - Room ID:', roomId);
    console.log('  - Socket ID:', socket.id);
    console.log('  - Auto:', auto);
    console.log('  - Citizen Keyword:', citizenKeyword);
    console.log('  - Spy Keyword:', spyKeyword);
    console.log('  - Spy IDs:', spyIds);
    console.log('  - Admin Token:', adminToken);

    const room = rooms.get(roomId);
    
    if (!room) {
      console.error('  ❌ Room not found!');
      socket.emit('error', 'Phòng không tồn tại');
      return;
    }

    // Verify admin by token OR socket ID
    if (adminToken !== room.adminToken && socket.id !== room.admin) {
      console.error('  ❌ Not admin!');
      console.error('    Socket:', socket.id);
      console.error('    Room admin:', room.admin);
      console.error('    Token provided:', adminToken);
      console.error('    Token required:', room.adminToken);
      socket.emit('error', 'Không có quyền');
      return;
    }

    // Update admin socket ID if token is valid
    if (adminToken === room.adminToken) {
      room.admin = socket.id;
      console.log('  ✅ Admin verified by token, socket ID updated');
    }

    console.log('  ✅ Validation passed');

    let selectedSpies = spyIds || [];

    // Auto assign if requested
    if (auto) {
      const numPlayers = room.players.length;
      let numSpies = 1;
      
      // Determine number of spies based on player count
      if (numPlayers === 2) {
        numSpies = 1; // 2 người: 1 spy (50%)
      } else if (numPlayers <= 5) {
        numSpies = Math.random() < 0.5 ? 1 : 2; // 3-5 người: 1 hoặc 2 spy random
      } else {
        numSpies = 2; // 6-8+ người: 2 spy
      }

      console.log(`  Auto-assigning ${numSpies} spy/spies for ${numPlayers} players`);

      // Randomly select spies
      const shuffled = [...room.players].sort(() => Math.random() - 0.5);
      selectedSpies = shuffled.slice(0, numSpies).map(p => p.id);
    }

    // Use admin's keyword selection or get random pair
    let finalCitizenKeyword, finalSpyKeyword;
    if (citizenKeyword && spyKeyword) {
      finalCitizenKeyword = citizenKeyword;
      finalSpyKeyword = spyKeyword;
    } else {
      const keywordPair = getRandomKeywordPair();
      finalCitizenKeyword = keywordPair.citizen;
      finalSpyKeyword = keywordPair.spy;
    }

    room.gameData = {
      citizenKeyword: finalCitizenKeyword,
      spyKeyword: finalSpyKeyword,
      spyIds: selectedSpies,
      spyNames: selectedSpies.map(id => room.players.find(p => p.id === id)?.name),
      startedAt: Date.now(),
      phase: 'waiting', // waiting for admin to start discussion
      discussionEndsAt: null,
      votes: {},
      roundNumber: room.currentRound,
      votingStartedAt: null
    };

    room.status = 'playing';

    console.log(`\n🎮 Roles assigned in room ${roomId}:
      - Keyword (Citizen): ${finalCitizenKeyword}
      - Keyword (Spy): ${finalSpyKeyword}
      - Spies: ${room.gameData.spyNames.join(', ')}
      - Citizens: ${room.players.filter(p => !selectedSpies.includes(p.id)).map(p => p.name).join(', ')}
    `);

    // Send roles to each player
    console.log(`\n🎭 Sending roles to players:`);
    console.log(`   Selected spy IDs: ${selectedSpies.join(', ')}`);
    
    room.players.forEach((player) => {
      const playerSocket = io.sockets.sockets.get(player.socketId);
      if (playerSocket) {
        const isSpy = selectedSpies.includes(player.id);
        
        console.log(`   Player ${player.name} (${player.id}): isSpy = ${isSpy}`);
        
        playerSocket.emit('roleAssigned', {
          role: isSpy ? 'spy' : 'citizen',
          keyword: isSpy ? finalSpyKeyword : finalCitizenKeyword,
          roundNumber: room.currentRound
        });
        console.log(`  ✅ Role sent to ${player.name}: ${isSpy ? 'SPY 🕵️' : 'CITIZEN 👤'} - Keyword: ${isSpy ? finalSpyKeyword : finalCitizenKeyword}`);
      } else {
        console.log(`  ❌ Socket not found for ${player.name} (${player.socketId})`);
      }
    });

    // Notify ALL players (including those in waiting room) that game started
    // So they navigate from /host/:roomId to /game/:roomId
    io.to(roomId).emit('gameStarted', { room });
    console.log(`  📢 gameStarted event sent to all players in room`);

    // Notify admin roles are assigned (NOT starting discussion yet)
    socket.emit('rolesAssigned', { room });

    console.log(`\n✅ Roles assigned, waiting for admin to start discussion`);
  });

  // Admin manually starts discussion phase
  socket.on('startDiscussion', ({ roomId, adminToken }) => {
    const room = rooms.get(roomId);
    
    if (!room) {
      socket.emit('error', 'Phòng không tồn tại');
      return;
    }

    if (adminToken !== room.adminToken && socket.id !== room.admin) {
      socket.emit('error', 'Không có quyền');
      return;
    }
    
    // Update admin socket ID
    if (adminToken === room.adminToken) {
      room.admin = socket.id;
    }

    room.gameData.phase = 'discussion';
    room.gameData.discussionEndsAt = Date.now() + (2 * 60 * 1000); // 2 minutes

    console.log(`\n💬 Discussion started in room ${roomId}`);

    // Notify everyone discussion started (with timer)
    io.to(roomId).emit('discussionStarted', {
      room,
      discussionEndsAt: room.gameData.discussionEndsAt
    });
  });

  socket.on('sendMessage', ({ roomId, message, playerName }) => {
    const room = rooms.get(roomId);
    
    if (!room) {
      socket.emit('error', 'Phòng không tồn tại');
      return;
    }

    const messageData = {
      playerName,
      message,
      timestamp: Date.now()
    };

    io.to(roomId).emit('newMessage', messageData);
  });

  // Admin or timer starts voting phase
  socket.on('startVoting', ({ roomId, adminToken }) => {
    const room = rooms.get(roomId);
    
    if (!room) {
      socket.emit('error', 'Phòng không tồn tại');
      return;
    }

    // Verify admin if token provided
    if (adminToken && adminToken !== room.adminToken && socket.id !== room.admin) {
      socket.emit('error', 'Không có quyền');
      return;
    }

    room.gameData.phase = 'voting';
    room.gameData.votingStartedAt = Date.now();
    room.gameData.votes = {};

    console.log(`\n🗳️ Voting started in room ${roomId}`);

    io.to(roomId).emit('votingStarted', {
      room,
      votingDuration: 10 // 10 seconds per person
    });
  });

  socket.on('vote', ({ roomId, targetPlayerId }) => {
    const room = rooms.get(roomId);
    
    if (!room || room.gameData?.phase !== 'voting') {
      socket.emit('error', 'Không thể vote lúc này');
      return;
    }

    // Only active (non-eliminated) players can vote
    const voter = room.players.find(p => p.socketId === socket.id);
    if (!voter || room.eliminatedPlayers.includes(voter.id)) {
      socket.emit('error', 'Bạn đã bị loại, không thể vote');
      return;
    }

    // Cannot vote for eliminated players
    const target = room.players.find(p => p.id === targetPlayerId);
    if (!target || room.eliminatedPlayers.includes(targetPlayerId)) {
      socket.emit('error', 'Không thể vote người đã bị loại');
      return;
    }

    room.gameData.votes[socket.id] = targetPlayerId;
    
    console.log(`Vote received: ${voter.name} voted for ${target.name}`);
    
    const activePlayers = room.players.filter(p => !room.eliminatedPlayers.includes(p.id));
    console.log(`Total votes: ${Object.keys(room.gameData.votes).length}/${activePlayers.length}`);

    io.to(roomId).emit('voteUpdate', {
      votes: room.gameData.votes,
      totalPlayers: activePlayers.length,
      votedPlayers: Object.keys(room.gameData.votes).length
    });

    // Check if all active players voted
    if (Object.keys(room.gameData.votes).length === activePlayers.length) {
      console.log('All players voted, calculating results...');
      calculateVoteResult(room, io, rooms);
    }
  });

  socket.on('requestGameState', ({ roomId }) => {
    const room = rooms.get(roomId);
    if (room) {
      socket.emit('gameStateUpdate', { room });
    }
  });

  socket.on('disconnect', () => {
    console.log('Client disconnected:', socket.id);

    // Remove player from all rooms
    rooms.forEach((room, roomId) => {
      const playerIndex = room.players.findIndex(p => p.socketId === socket.id);
      
      if (playerIndex !== -1) {
        room.players.splice(playerIndex, 1);
        console.log(`Player left room ${roomId}`);
        
        io.to(roomId).emit('playerLeft', { room });

        // Delete room if empty or admin left
        if (room.players.length === 0 || socket.id === room.admin) {
          rooms.delete(roomId);
          console.log(`Room ${roomId} deleted`);
        }
      }
    });
  });
});

function calculateVoteResult(room, io, rooms) {
  const voteCounts = {};
  
  Object.values(room.gameData.votes).forEach(targetId => {
    voteCounts[targetId] = (voteCounts[targetId] || 0) + 1;
  });

  let maxVotes = 0;
  let votedOutPlayerId = null;

  Object.entries(voteCounts).forEach(([playerId, count]) => {
    if (count > maxVotes) {
      maxVotes = count;
      votedOutPlayerId = playerId;
    }
  });

  const votedOutPlayer = room.players.find(p => p.id === votedOutPlayerId);
  const isSpy = room.gameData.spyIds.includes(votedOutPlayerId);

  // Add to eliminated players
  room.eliminatedPlayers.push(votedOutPlayerId);
  room.gameData.phase = 'result';

  console.log(`\n🎯 Round ${room.currentRound} result:
    - Voted out: ${votedOutPlayer?.name || 'Unknown'}
    - Was spy: ${isSpy ? 'YES ️' : 'NO'}
    - Vote counts: ${JSON.stringify(Object.fromEntries(Object.entries(voteCounts).map(([id, count]) => [room.players.find(p => p.id === id)?.name, count])))}
  `);

  // Calculate remaining players
  const activePlayers = room.players.filter(p => !room.eliminatedPlayers.includes(p.id));
  const activeSpies = activePlayers.filter(p => room.gameData.spyIds.includes(p.id));
  const activeCitizens = activePlayers.filter(p => !room.gameData.spyIds.includes(p.id));

  console.log(`   Active: ${activePlayers.length} (Spies: ${activeSpies.length}, Citizens: ${activeCitizens.length})`);

  // Check winning conditions
  let winner = null;
  let winReason = '';

  const eliminatedSpies = room.gameData.spyIds.filter(id => room.eliminatedPlayers.includes(id));
  const eliminatedCitizens = room.players.filter(p => !room.gameData.spyIds.includes(p.id) && room.eliminatedPlayers.includes(p.id));

  // Citizens win: All spies eliminated
  if (activeSpies.length === 0) {
    winner = 'citizens';
    winReason = 'Tất cả gián điệp đã bị loại!';
  }
  // Spies win: Number of spies >= citizens (for 8 players)
  else if (room.players.length >= 6 && activeSpies.length >= activeCitizens.length) {
    winner = 'spies';
    winReason = 'Số gián điệp bằng hoặc nhiều hơn dân làng!';
  }
  // Spies win: 3 citizens eliminated (for 5 players)
  else if (room.players.length <= 5 && eliminatedCitizens.length >= 3) {
    winner = 'spies';
    winReason = '3 dân làng đã bị loại!';
  }

  const result = {
    votedOutPlayer: votedOutPlayer,
    isSpy: isSpy,
    spyIds: room.gameData.spyIds,
    voteCounts: voteCounts,
    eliminatedPlayers: room.eliminatedPlayers,
    activePlayers: activePlayers.length,
    activeSpies: activeSpies.length,
    activeCitizens: activeCitizens.length,
    winner: winner,
    winReason: winReason,
    keywordPair: room.gameData.keywordPair,
    roundNumber: room.currentRound
  };

  if (winner) {
    // Game ends
    room.status = 'finished';
    console.log(`\n🏆 Game ended! Winner: ${winner.toUpperCase()}`);
    console.log(`   Reason: ${winReason}`);
    
    io.to(room.id).emit('gameEnded', result);
  } else {
    // Continue to next round
    console.log(`\n♻️ Starting next round...`);
    
    // Emit round result first
    io.to(room.id).emit('roundResult', result);

    // Start next round after 10 seconds
    setTimeout(() => {
      if (room.status !== 'finished') {
        startNextRound(room, io, rooms);
      }
    }, 10000); // 10 seconds to see result
  }
}

function startNextRound(room, io, rooms) {
  room.currentRound++;
  
  // Keep same spies and keywords
  room.gameData.phase = 'discussion';
  room.gameData.discussionEndsAt = Date.now() + (2 * 60 * 1000); // 2 minutes
  room.gameData.votes = {};
  room.gameData.roundNumber = room.currentRound;

  console.log(`\n🔄 Round ${room.currentRound} started`);
  console.log(`   Active players: ${room.players.filter(p => !room.eliminatedPlayers.includes(p.id)).map(p => p.name).join(', ')}`);

  io.to(room.id).emit('nextRoundStarted', {
    room,
    discussionEndsAt: room.gameData.discussionEndsAt,
    roundNumber: room.currentRound
  });
}

app.get('/', (req, res) => {
  res.json({ 
    status: 'Server is running',
    localIP: localIP,
    port: PORT,
    rooms: rooms.size 
  });
});

app.get('/api/rooms', (req, res) => {
  const roomsList = Array.from(rooms.values()).map(room => ({
    id: room.id,
    gameId: room.gameId,
    players: room.players.length,
    status: room.status
  }));
  res.json(roomsList);
});

httpServer.listen(PORT, '0.0.0.0', () => {
  console.log('\n===========================================');
  console.log('🚀 Server is running!');
  console.log('===========================================');
  console.log(`📍 Local:    http://localhost:${PORT}`);
  console.log(`📱 Network:  http://${localIP}:${PORT}`);
  console.log('===========================================\n');
  console.log('👥 Use the Network address for devices on same WiFi');
  console.log('🎮 Available games:', games.map(g => g.name).join(', '));
  console.log('\n');
});


