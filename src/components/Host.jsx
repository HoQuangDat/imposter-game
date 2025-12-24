import * as React from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Container,
  Box,
  Typography,
  TextField,
  Button,
  Paper,
  CircularProgress,
  Avatar,
  List,
  ListItem,
  ListItemAvatar,
  ListItemText
} from '@mui/material';
import { QrCode2, Login, People, AccessTime } from '@mui/icons-material';
import { QRCodeSVG } from 'qrcode.react';
import io from 'socket.io-client';

// Get socket URL - use network IP if accessing via network, otherwise localhost
const getSocketURL = () => {
  const hostname = window.location.hostname;
  // If accessing via IP address, use that IP for socket too
  if (hostname !== 'localhost' && hostname !== '127.0.0.1') {
    return `http://${hostname}:3001`;
  }
  return import.meta.env.VITE_SOCKET_URL || 'http://localhost:3001';
};
const SOCKET_URL = getSocketURL();
const socket = io(SOCKET_URL);

function Host() {
  const { roomId } = useParams();
  const navigate = useNavigate();
  const [playerName, setPlayerName] = React.useState('');
  const [joined, setJoined] = React.useState(false);
  const [room, setRoom] = React.useState(null);
  const [loading, setLoading] = React.useState(false);

  React.useEffect(() => {
    console.log('🔌 Host.jsx mounted, roomId:', roomId);
    console.log('Socket connected:', socket.connected);

    // Check if already joined
    const storedName = localStorage.getItem(`playerName_${roomId}`);
    if (storedName) {
      setPlayerName(storedName);
      console.log('Found stored name:', storedName);
    }

    socket.on('connect', () => {
      console.log('✅ Socket connected in Host');
    });

    socket.on('joinedRoom', ({ room: roomData, player }) => {
      console.log('✅ Joined room:', roomData.id);
      setRoom(roomData);
      setJoined(true);
      setLoading(false);
      localStorage.setItem(`playerName_${roomId}`, player.name);
    });

    socket.on('playerJoined', ({ room: updatedRoom }) => {
      console.log('👥 Player joined, room updated');
      setRoom(updatedRoom);
    });

    socket.on('gameStarted', ({ room: updatedRoom }) => {
      console.log('🎮 GAME STARTED! Navigating to game page...');
      console.log('Room:', updatedRoom);
      navigate(`/game/${updatedRoom.id}`);
    });

    socket.on('error', (error) => {
      console.error('❌ Socket error:', error);
      alert(error);
      setLoading(false);
    });

    return () => {
      socket.off('connect');
      socket.off('joinedRoom');
      socket.off('playerJoined');
      socket.off('gameStarted');
      socket.off('error');
    };
  }, [navigate, roomId]);

  const handleJoin = () => {
    if (!playerName.trim()) {
      alert('Vui lòng nhập tên của bạn');
      return;
    }
    setLoading(true);
    socket.emit('joinRoom', { roomId, playerName: playerName.trim() });
  };

  const qrValue = `${window.location.origin}/host/${roomId}`;

  if (joined) {
    return (
      <Container maxWidth="sm" sx={{ py: { xs: 2, sm: 4 } }} className="px-2 sm:px-4">
        <Paper sx={{ p: { xs: 3, sm: 4 }, textAlign: 'center' }}>
          <Box sx={{ mb: 3 }}>
            <AccessTime sx={{ fontSize: { xs: 48, sm: 64 }, color: '#667eea', mb: 2 }} />
            <Typography 
              variant="h4" 
              component="h1" 
              gutterBottom
              className="text-xl sm:text-3xl"
            >
              🎉 Đang chờ...
            </Typography>
          </Box>

          <Box sx={{ mb: 3 }}>
            <Avatar 
              sx={{ 
                width: { xs: 60, sm: 80 }, 
                height: { xs: 60, sm: 80 }, 
                bgcolor: '#667eea',
                fontSize: { xs: '1.5rem', sm: '2rem' },
                margin: '0 auto',
                mb: 2
              }}
            >
              {playerName.charAt(0).toUpperCase()}
            </Avatar>
            <Typography 
              variant="h6" 
              sx={{ mb: 1 }}
              className="text-base sm:text-xl"
            >
              Chào mừng <strong>{playerName}</strong>! 👋
            </Typography>
            <Typography 
              variant="body1" 
              color="text.secondary"
              className="text-sm sm:text-base"
            >
              Đang chờ admin bắt đầu game...
            </Typography>
          </Box>

          {room && (
            <Paper 
              elevation={0}
              sx={{ 
                p: 2, 
                bgcolor: 'rgba(102, 126, 234, 0.1)',
                border: '2px solid #667eea',
                borderRadius: 2
              }}
            >
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 1, mb: 2 }}>
                <People sx={{ color: '#667eea' }} />
                <Typography variant="h6" color="#667eea" className="text-base sm:text-lg">
                  Người chơi trong phòng
                </Typography>
              </Box>

              <Typography variant="h3" color="#667eea" sx={{ mb: 2 }} className="text-2xl sm:text-4xl">
                {room.players.length}
              </Typography>

              {/* Players List */}
              <Box sx={{ maxHeight: 200, overflow: 'auto', mt: 2 }}>
                <List dense>
                  {room.players.map((player, index) => (
                    <ListItem 
                      key={player.id}
                      sx={{
                        bgcolor: player.name === playerName ? 'rgba(102, 126, 234, 0.2)' : 'transparent',
                        borderRadius: 1,
                        mb: 0.5
                      }}
                    >
                      <ListItemAvatar>
                        <Avatar 
                          sx={{ 
                            bgcolor: '#667eea',
                            width: 32,
                            height: 32,
                            fontSize: '0.875rem'
                          }}
                        >
                          {index + 1}
                        </Avatar>
                      </ListItemAvatar>
                      <ListItemText
                        primary={
                          <Typography className="text-sm sm:text-base">
                            {player.name}
                            {player.name === playerName && ' (Bạn)'}
                          </Typography>
                        }
                      />
                    </ListItem>
                  ))}
                </List>
              </Box>
            </Paper>
          )}

          <Box sx={{ mt: 3 }}>
            <CircularProgress sx={{ color: '#667eea' }} />
            <Typography 
              variant="body2" 
              color="text.secondary" 
              sx={{ mt: 2 }}
              className="text-xs sm:text-sm"
            >
              Game sẽ bắt đầu khi admin sẵn sàng...
            </Typography>
          </Box>
        </Paper>
      </Container>
    );
  }

  return (
    <Container maxWidth="sm" sx={{ py: { xs: 2, sm: 4 } }} className="px-2 sm:px-4">
      <Paper sx={{ p: { xs: 3, sm: 4 }, textAlign: 'center' }}>
        <Box sx={{ mb: 3 }}>
          <QrCode2 sx={{ fontSize: { xs: 40, sm: 48 }, color: '#667eea', mb: 2 }} />
          <Typography 
            variant="h4" 
            component="h1" 
            gutterBottom
            className="text-lg sm:text-3xl"
          >
            Tham gia phòng chơi
          </Typography>
          <Typography 
            variant="body2" 
            color="text.secondary"
            className="text-sm sm:text-base"
          >
            Quét mã QR hoặc nhập tên để vào phòng
          </Typography>
        </Box>

        <Box sx={{ display: 'flex', justifyContent: 'center', mb: 3 }}>
          <QRCodeSVG
            value={qrValue}
            size={Math.min(window.innerWidth - 100, 256)}
            level="H"
            includeMargin={true}
          />
        </Box>

        <Box sx={{ mt: 3 }}>
          <TextField
            fullWidth
            label="Tên của bạn"
            variant="outlined"
            value={playerName}
            onChange={(e) => setPlayerName(e.target.value)}
            onKeyPress={(e) => {
              if (e.key === 'Enter') {
                handleJoin();
              }
            }}
            sx={{ mb: 2 }}
            autoFocus
            inputProps={{
              maxLength: 20,
              style: { fontSize: window.innerWidth < 600 ? '16px' : 'inherit' }
            }}
          />
          <Button
            fullWidth
            variant="contained"
            size="large"
            startIcon={loading ? null : <Login />}
            onClick={handleJoin}
            disabled={loading || !playerName.trim()}
            sx={{ 
              py: { xs: 1.5, sm: 2 },
              fontSize: { xs: '0.9rem', sm: '1rem' }
            }}
          >
            {loading ? (
              <>
                <CircularProgress size={24} sx={{ mr: 1 }} />
                <span>Đang tham gia...</span>
              </>
            ) : (
              '🎮 Tham gia ngay'
            )}
          </Button>
        </Box>

        <Typography 
          variant="body2" 
          color="text.secondary" 
          sx={{ 
            mt: 3,
            p: 2,
            bgcolor: 'rgba(0,0,0,0.02)',
            borderRadius: 1,
            wordBreak: 'break-all'
          }}
          className="text-xs sm:text-sm"
        >
          🔗 Chia sẻ link: <strong>{qrValue}</strong>
        </Typography>

        <Typography 
          variant="caption" 
          color="text.secondary" 
          sx={{ mt: 2, display: 'block' }}
          className="text-xs"
        >
          💡 Mẹo: Tất cả người chơi phải cùng WiFi
        </Typography>
      </Paper>
    </Container>
  );
}

export default Host;
