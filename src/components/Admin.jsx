import * as React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Container,
  Box,
  Typography,
  Grid,
  Card,
  CardContent,
  CardActionArea,
  Button,
  List,
  ListItem,
  ListItemText,
  Paper,
  Chip,
  CircularProgress,
  Alert,
  Collapse
} from '@mui/material';
import { 
  PlayArrow, 
  People, 
  ContentCopy, 
  CheckCircle,
  QrCode2
} from '@mui/icons-material';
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

function Admin() {
  const navigate = useNavigate();
  const [games, setGames] = React.useState([]);
  const [selectedGame, setSelectedGame] = React.useState(null);
  const [room, setRoom] = React.useState(null);
  const [loading, setLoading] = React.useState(false);
  const [view, setView] = React.useState('modeSelect'); // 'modeSelect', 'games', 'members', 'ingame'
  const [mode, setMode] = React.useState(null); // 'offline', 'online'
  const [socketConnected, setSocketConnected] = React.useState(false);
  const [copied, setCopied] = React.useState(false);

  React.useEffect(() => {
    // Check socket connection
    if (socket.connected) {
      setSocketConnected(true);
      socket.emit('getGames');
    } else {
      socket.on('connect', () => {
        setSocketConnected(true);
        socket.emit('getGames');
      });
    }

    socket.on('connect', () => {
      setSocketConnected(true);
      socket.emit('getGames');
    });

    socket.on('disconnect', () => {
      setSocketConnected(false);
    });
    
    socket.on('gamesList', (gamesList) => {
      setGames(gamesList);
    });

    socket.on('roomCreated', ({ roomId, game, adminToken }) => {
      console.log('✅ Room created, admin token:', adminToken);
      setSelectedGame(game);
      setRoom({ id: roomId, gameId: game.id, players: [], status: 'waiting' });
      setView('members');
      setLoading(false);
      
      // Store admin token in localStorage
      localStorage.setItem(`adminToken_${roomId}`, adminToken);
    });

    socket.on('joinedRoom', ({ room: updatedRoom }) => {
      console.log('Admin joined room:', updatedRoom);
      setRoom(updatedRoom);
    });

    socket.on('playerJoined', ({ room: updatedRoom }) => {
      console.log('Player joined, updating room:', updatedRoom);
      setRoom(updatedRoom);
    });

    socket.on('playerLeft', ({ room: updatedRoom }) => {
      setRoom(updatedRoom);
    });

    socket.on('enterSetup', ({ room: updatedRoom }) => {
      console.log('🎮 Entering setup phase, navigating to admin control');
      setRoom(updatedRoom);
      setView('ingame');
      navigate(`/admin/${updatedRoom.id}`);
    });

    socket.on('error', (error) => {
      console.error('Socket error:', error);
      alert(error);
      setLoading(false);
    });

    return () => {
      socket.off('connect');
      socket.off('disconnect');
      socket.off('gamesList');
      socket.off('roomCreated');
      socket.off('joinedRoom');
      socket.off('playerJoined');
      socket.off('playerLeft');
      socket.off('gameStarted');
      socket.off('error');
    };
  }, [navigate]);

  const handleSelectGame = (game) => {
    setLoading(true);
    socket.emit('createRoom', game.id);
  };

  const handleStartGame = () => {
    if (!room || room.players.length < selectedGame.minPlayers) {
      alert(`Cần ít nhất ${selectedGame.minPlayers} người chơi`);
      return;
    }
    
    const adminToken = localStorage.getItem(`adminToken_${room.id}`);
    console.log('Starting game with admin token:', adminToken);
    
    socket.emit('startGame', { roomId: room.id, adminToken });
  };

  const handleCopyLink = () => {
    const hostUrl = `${window.location.origin}/host/${room.id}`;
    
    // Try modern clipboard API first
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(hostUrl).then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }).catch(err => {
        console.error('Failed to copy:', err);
        fallbackCopyText(hostUrl);
      });
    } else {
      // Fallback for non-HTTPS or older browsers
      fallbackCopyText(hostUrl);
    }
  };

  const fallbackCopyText = (text) => {
    const textArea = document.createElement('textarea');
    textArea.value = text;
    textArea.style.position = 'fixed';
    textArea.style.left = '-999999px';
    textArea.style.top = '-999999px';
    document.body.appendChild(textArea);
    textArea.focus();
    textArea.select();
    
    try {
      const successful = document.execCommand('copy');
      if (successful) {
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      } else {
        alert('Không thể copy. Vui lòng copy thủ công:\n' + text);
      }
    } catch (err) {
      console.error('Fallback copy failed:', err);
      alert('Không thể copy. Vui lòng copy thủ công:\n' + text);
    }
    
    document.body.removeChild(textArea);
  };

  // Mode Selection View
  if (view === 'modeSelect') {
    return (
      <Container maxWidth="md" sx={{ py: { xs: 2, sm: 4 } }} className="px-2 sm:px-4">
        <Box sx={{ textAlign: 'center', mb: 4 }}>
          <Typography 
            variant="h3" 
            component="h1" 
            gutterBottom 
            color="white" 
            fontWeight="bold"
            className="text-2xl sm:text-4xl"
          >
            🎮 Chọn chế độ chơi
          </Typography>
          <Typography 
            variant="body1" 
            color="white" 
            sx={{ mt: 2, opacity: 0.9 }}
            className="text-sm sm:text-base"
          >
            Chọn Offline (có quản trò) hoặc Online (tự động)
          </Typography>
        </Box>

        <Grid container spacing={{ xs: 2, sm: 4 }}>
          <Grid item xs={12} md={6}>
            <Card 
              sx={{ 
                height: '100%',
                transition: 'transform 0.2s, box-shadow 0.2s',
                '&:hover': {
                  transform: 'translateY(-8px)',
                  boxShadow: 8
                },
                border: '3px solid #667eea',
                cursor: 'pointer'
              }}
              onClick={() => {
                setMode('offline');
                setView('games');
              }}
            >
              <CardContent sx={{ p: 4, textAlign: 'center' }}>
                <Box sx={{ fontSize: '4rem', mb: 2 }}>👨‍⚖️</Box>
                <Typography variant="h4" component="h2" gutterBottom color="primary">
                  Offline
                </Typography>
                <Typography variant="body1" color="text.secondary" paragraph>
                  Có quản trò điều khiển
                </Typography>
                <Box sx={{ textAlign: 'left', mt: 3 }}>
                  <Typography variant="body2" paragraph>
                    ✅ Quản trò cho từng người mô tả
                  </Typography>
                  <Typography variant="body2" paragraph>
                    ✅ Admin điều khiển thời gian
                  </Typography>
                  <Typography variant="body2" paragraph>
                    ✅ Phù hợp chơi cùng phòng
                  </Typography>
                </Box>
              </CardContent>
            </Card>
          </Grid>

          <Grid item xs={12} md={6}>
            <Card 
              sx={{ 
                height: '100%',
                opacity: 0.6,
                position: 'relative'
              }}
            >
              <CardContent sx={{ p: 4, textAlign: 'center' }}>
                <Box sx={{ fontSize: '4rem', mb: 2 }}>🌐</Box>
                <Typography variant="h4" component="h2" gutterBottom>
                  Online
                </Typography>
                <Typography variant="body1" color="text.secondary" paragraph>
                  Tự động hoàn toàn
                </Typography>
                <Box sx={{ textAlign: 'left', mt: 3 }}>
                  <Typography variant="body2" paragraph>
                    ⏰ Timer tự động
                  </Typography>
                  <Typography variant="body2" paragraph>
                    🤖 Không cần quản trò
                  </Typography>
                  <Typography variant="body2" paragraph>
                    🌍 Chơi từ xa được
                  </Typography>
                </Box>
                
                <Chip 
                  label="🚧 COMING SOON" 
                  color="warning" 
                  sx={{ 
                    position: 'absolute', 
                    top: 20, 
                    right: 20,
                    fontWeight: 'bold'
                  }} 
                />
              </CardContent>
            </Card>
          </Grid>
        </Grid>
      </Container>
    );
  }

  if (view === 'games') {
    return (
      <Container maxWidth="md" sx={{ py: { xs: 2, sm: 4 } }} className="px-2 sm:px-4">
        <Box sx={{ textAlign: 'center', mb: 4 }}>
          <Chip 
            label={`Chế độ: ${mode === 'offline' ? '👨‍⚖️ Offline' : '🌐 Online'}`}
            color="primary"
            sx={{ mb: 2, fontWeight: 'bold' }}
            onClick={() => setView('modeSelect')}
          />
          <Typography 
            variant="h3" 
            component="h1" 
            gutterBottom 
            color="white" 
            fontWeight="bold"
            className="text-2xl sm:text-4xl"
          >
            🎮 Admin - Danh sách Game
          </Typography>
          <Typography 
            variant="body1" 
            color="white" 
            sx={{ mt: 2, opacity: 0.9 }}
            className="text-sm sm:text-base"
          >
            Chọn game để bắt đầu phiên chơi mới
          </Typography>

          <Collapse in={!socketConnected}>
            <Alert 
              severity="error" 
              sx={{ mt: 2, maxWidth: 600, mx: 'auto' }}
              className="text-left"
            >
              <Typography variant="body1" sx={{ fontWeight: 'bold', mb: 1 }}>
                ⚠️ Không kết nối được với server!
              </Typography>
              <Typography variant="body2" sx={{ mb: 1 }}>
                Vui lòng đảm bảo server đang chạy trên port 3001
              </Typography>
              <Typography variant="body2" component="div" sx={{ bgcolor: 'rgba(0,0,0,0.1)', p: 1, borderRadius: 1, fontFamily: 'monospace' }}>
                npm run dev
              </Typography>
            </Alert>
          </Collapse>
        </Box>

        {games.length === 0 && socketConnected && (
          <Box sx={{ textAlign: 'center', py: 4 }}>
            <CircularProgress sx={{ color: 'white' }} />
            <Typography variant="body1" color="white" sx={{ mt: 2 }}>
              Đang tải danh sách game...
            </Typography>
          </Box>
        )}

        <Grid container spacing={{ xs: 2, sm: 3 }}>
          {games.map((game) => (
            <Grid item xs={12} sm={6} md={4} key={game.id}>
              <Card 
                sx={{ 
                  height: '100%',
                  transition: 'transform 0.2s, box-shadow 0.2s',
                  '&:hover': {
                    transform: 'translateY(-4px)',
                    boxShadow: 6
                  }
                }}
              >
                <CardActionArea
                  onClick={() => handleSelectGame(game)}
                  disabled={loading}
                  sx={{ height: '100%', p: { xs: 2, sm: 3 } }}
                >
                  <CardContent>
                    <Typography 
                      variant="h5" 
                      component="h2" 
                      gutterBottom
                      className="text-lg sm:text-xl"
                    >
                      {game.name}
                    </Typography>
                    <Typography 
                      variant="body2" 
                      color="text.secondary"
                      sx={{ mb: 2 }}
                      className="text-sm"
                    >
                      {game.description || 'Trò chơi nhiều người chơi'}
                    </Typography>
                    <Chip
                      icon={<People />}
                      label={`${game.minPlayers} - ${game.maxPlayers} người`}
                      size="small"
                      color="primary"
                      variant="outlined"
                    />
                    {loading && (
                      <Box sx={{ display: 'flex', justifyContent: 'center', mt: 2 }}>
                        <CircularProgress size={24} />
                      </Box>
                    )}
                  </CardContent>
                </CardActionArea>
              </Card>
            </Grid>
          ))}
        </Grid>
      </Container>
    );
  }

  if (view === 'members') {
    const hostUrl = `${window.location.origin}/host/${room.id}`;
    
    return (
      <Container maxWidth="md" sx={{ py: { xs: 2, sm: 4 } }} className="px-2 sm:px-4">
        <Box sx={{ textAlign: 'center', mb: 3 }}>
          <Typography 
            variant="h3" 
            component="h1" 
            gutterBottom 
            color="white" 
            fontWeight="bold"
            className="text-xl sm:text-3xl"
          >
            👥 Danh sách thành viên
          </Typography>
          <Typography 
            variant="body2" 
            color="white" 
            sx={{ opacity: 0.9 }}
            className="text-sm"
          >
            Game: <strong>{selectedGame?.name}</strong>
          </Typography>
        </Box>

        <Grid container spacing={{ xs: 2, sm: 3 }} sx={{ mb: 3 }}>
          {/* QR Code */}
          <Grid item xs={12} md={5}>
            <Paper sx={{ p: { xs: 2, sm: 3 }, textAlign: 'center' }}>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 1, mb: 2 }}>
                <QrCode2 />
                <Typography variant="h6" className="text-base sm:text-lg">
                  Mã QR tham gia
                </Typography>
              </Box>
              <Box sx={{ display: 'flex', justifyContent: 'center', mt: 2 }}>
                <QRCodeSVG
                  value={hostUrl}
                  size={Math.min(window.innerWidth - 100, 200)}
                  level="H"
                  includeMargin={true}
                />
              </Box>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }} className="text-xs sm:text-sm">
                📱 Quét mã bằng camera điện thoại
              </Typography>
              <Button
                fullWidth
                variant="outlined"
                startIcon={copied ? <CheckCircle /> : <ContentCopy />}
                onClick={handleCopyLink}
                sx={{ mt: 2 }}
                size="small"
                color={copied ? 'success' : 'primary'}
              >
                {copied ? 'Đã copy!' : 'Copy link'}
              </Button>
            </Paper>
          </Grid>
          
          {/* Players List */}
          <Grid item xs={12} md={7}>
            <Paper sx={{ p: { xs: 2, sm: 3 }, height: '100%' }}>
              <Box sx={{ display: 'flex', alignItems: 'center', mb: 2, gap: 1 }}>
                <People />
                <Typography variant="h6" className="text-base sm:text-lg">
                  Người chơi: {room?.players.length || 0} / {selectedGame?.maxPlayers || 20}
                </Typography>
              </Box>
              
              <Box sx={{ maxHeight: { xs: 250, sm: 300 }, overflow: 'auto' }}>
                <List dense>
                  {room?.players.map((player, index) => (
                    <ListItem 
                      key={player.id}
                      sx={{
                        bgcolor: index % 2 === 0 ? 'rgba(0,0,0,0.02)' : 'transparent',
                        borderRadius: 1,
                        mb: 0.5
                      }}
                    >
                      <ListItemText
                        primary={
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                            <Chip 
                              label={`#${index + 1}`} 
                              size="small" 
                              color="primary"
                              sx={{ minWidth: 40 }}
                            />
                            <Typography className="text-sm sm:text-base">
                              {player.name}
                            </Typography>
                          </Box>
                        }
                        secondary={
                          <Typography variant="caption" className="text-xs">
                            {new Date(player.joinedAt).toLocaleTimeString()}
                          </Typography>
                        }
                      />
                    </ListItem>
                  ))}
                  {(!room?.players || room.players.length === 0) && (
                    <ListItem>
                      <ListItemText 
                        primary="Chưa có người chơi nào tham gia" 
                        primaryTypographyProps={{ align: 'center', color: 'text.secondary' }}
                      />
                    </ListItem>
                  )}
                </List>
              </Box>

              {room?.players.length < selectedGame?.minPlayers && (
                <Alert severity="warning" sx={{ mt: 2 }} className="text-xs sm:text-sm">
                  Cần thêm {selectedGame.minPlayers - room.players.length} người để bắt đầu
                </Alert>
              )}
            </Paper>
          </Grid>
        </Grid>

        {/* Share Link */}
        <Paper 
          sx={{ 
            p: 2, 
            mb: 3, 
            bgcolor: 'rgba(255, 255, 255, 0.95)',
            wordBreak: 'break-all'
          }}
        >
          <Typography 
            variant="body2" 
            sx={{ textAlign: 'center' }}
            className="text-xs sm:text-sm"
          >
            🔗 Link tham gia: <strong>{hostUrl}</strong>
          </Typography>
        </Paper>

        {/* Action Buttons */}
        <Box sx={{ display: 'flex', gap: 2, justifyContent: 'center', flexWrap: 'wrap' }}>
          <Button
            variant="outlined"
            onClick={() => {
              setView('games');
              setRoom(null);
              setSelectedGame(null);
            }}
            sx={{ 
              color: 'white', 
              borderColor: 'white',
              '&:hover': { borderColor: 'white', bgcolor: 'rgba(255,255,255,0.1)' }
            }}
            className="flex-1 sm:flex-none"
          >
            ← Quay lại
          </Button>
          <Button
            variant="contained"
            size="large"
            startIcon={<PlayArrow />}
            onClick={handleStartGame}
            disabled={!room || room.players.length < selectedGame.minPlayers}
            sx={{ 
              bgcolor: 'white', 
              color: '#667eea', 
              '&:hover': { bgcolor: '#f5f5f5' },
              '&:disabled': { bgcolor: 'rgba(255,255,255,0.3)' }
            }}
            className="flex-1 sm:flex-none"
          >
            🎮 Bắt đầu game
          </Button>
        </Box>
      </Container>
    );
  }

  return null;
}

export default Admin;
